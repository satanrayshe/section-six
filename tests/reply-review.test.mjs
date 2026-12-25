// Edge cases of the reply review and the "what is due now" line.
// Today is pinned to Thu 19 Nov 2026 by the harness.
import assert from "node:assert/strict";
import test from "node:test";
import { RtiRules } from "../js/rti-rules.js";
import { DeskPage, Harness } from "./site_harness.mjs";

const codes = (result) => result.findings.map((finding) => finding.code);

test("a late reply that waives the fee is not reported as asking for money", () => {
  const result = RtiRules.reviewReply({
    replyText: "The information is enclosed free of charge. No fee is payable.",
    receivedOn: "2026-10-01",
    replyReceivedOn: "2026-11-10",
  });
  assert.deepEqual(codes(result), ["late"]);
});

test("a late reply that demands a deposit is reported as asking for money", () => {
  const result = RtiRules.reviewReply({
    replyText: "You are requested to deposit Rs 240 towards photocopying charges.",
    receivedOn: "2026-10-01",
    replyReceivedOn: "2026-11-10",
  });
  assert.deepEqual(codes(result), ["late", "fee_after_time_limit"]);
});

test("plain refusals are recognised", () => {
  for (const text of ["We refuse to share these records.", "The request is being rejected.", "The information can not be provided."]) {
    const result = RtiRules.reviewReply({replyText: text});
    assert.deepEqual(codes(result), ["no_reasons_given", "no_appeal_details"], text);
  }
});

test("a reply that only names a clause is asked how the clause applies", () => {
  const result = RtiRules.reviewReply({replyText: "Information denied under Section 8(1)(j)."});
  assert.deepEqual(codes(result), ["exemption_cited", "no_reasons_given", "no_appeal_details"]);
  assert.match(result.findings[1].message, /names a clause but does not seem to say how it applies/);
});

test("without both dates the review says lateness was not checked", () => {
  const result = RtiRules.reviewReply({replyText: "The records are enclosed.", replyReceivedOn: "2026-11-10"});
  assert.equal(result.ok, true);
  assert.equal(result.daysLate, null);
  assert.equal(result.lateChecked, false);
  const both = RtiRules.reviewReply({replyText: "The records are enclosed.", receivedOn: "2026-11-01", replyReceivedOn: "2026-11-10"});
  assert.equal(both.daysLate, 0);
  assert.equal(both.lateChecked, true);
});

test("a reply marked received with no date asks for the date", () => {
  Harness.reset();
  const page = DeskPage.page;
  page.draft.filing.receivedOn = "2026-10-01";
  page.draft.reply.status = "received";
  page.draft.reply.receivedOn = "";
  const next = RtiRules.nextStep(page.draft);
  assert.equal(next.key, "enter_reply_date");
  assert.match(next.message, /date the reply reached you/);
});

test("a long question's hint follows the word count as the visitor types", () => {
  Harness.reset();
  const page = DeskPage.page;
  const long = (count) => `Please provide certified copies of ${"records ".repeat(count)}for 2025.`;
  page.setQuestions({questions: [long(100)]});
  const row = page.questionRows[0];
  const first = row.hints.children[0].textContent;
  // Typing keeps the row, so the hint already shown has to take the new count.
  row.input.value = long(110);
  page.questionsFromPage();
  const second = page.questionRows[0].hints.children[0].textContent;
  assert.notEqual(first, second);
  assert.match(second, /has 1\d\d words/);
});

test("a question an agent sends with its own number is stored without it", () => {
  Harness.reset();
  const page = DeskPage.page;
  page.setQuestions({questions: ["1. Provide certified copies of the work order for 2025.", "2) Provide the inspection reports for 2025."]});
  assert.deepEqual(page.draft.application.questions, ["Provide certified copies of the work order for 2025.", "Provide the inspection reports for 2025."]);
});
