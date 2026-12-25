// Checks the later half of an RTI case: reading the officer's reply, the second appeal,
// the "what is due now" line, the deadlines calendar and the case kept in this browser.
// Today is pinned to Thu 19 Nov 2026 by the harness.
import assert from "node:assert/strict";
import test from "node:test";
import { RtiRules } from "../js/rti-rules.js";
import { DeskPage, Harness } from "./site_harness.mjs";

// Record saved files instead of downloading them.
DeskPage.saveFile = Harness.recordSave;

/**
 * A storage stand-in with the three calls the page uses.
 */
class MemoryStorage {
  constructor() {
    this.items = new Map();
  }

  getItem(key) {
    return this.items.has(key) ? this.items.get(key) : null;
  }

  setItem(key, value) {
    this.items.set(key, String(value));
  }

  removeItem(key) {
    this.items.delete(key);
  }
}

/**
 * Collect the codes of a reply review's findings.
 *
 * :param review: The result of RtiRules.reviewReply.
 * :return: The codes, in order.
 */
function codes(review) {
  return review.findings.map((finding) => finding.code);
}

test("reply review: a late reply is free of charge under Section 7(6)", () => {
  const review = RtiRules.reviewReply({
    replyText: "The information is enclosed. Please deposit Rs 120 as further fee for photocopies.",
    receivedOn: "2026-10-01",
    replyReceivedOn: "2026-11-05",
  });
  assert.equal(review.ok, true);
  assert.equal(review.replyDue, "2026-10-31");
  assert.equal(review.daysLate, 5);
  assert.deepEqual(codes(review), ["late", "fee_after_time_limit"]);
  assert.equal(review.findings[0].section, "7(6)");
});

test("reply review: a refusal that names an exemption but no appeal details", () => {
  const review = RtiRules.reviewReply({
    replyText: "The information sought is denied under Section 8 (1) (j) and section 8(1)(d) of the RTI Act.",
    receivedOn: "2026-10-01",
    replyReceivedOn: "2026-10-20",
  });
  assert.deepEqual(review.exemptionsCited, ["8(1)(d)", "8(1)(j)"]);
  assert.deepEqual(codes(review), ["exemption_cited", "no_reasons_given", "no_appeal_details"]);
  const sections = review.findings.map((finding) => finding.section);
  assert.deepEqual(sections, ["8(1)", "7(8)", "7(8)"]);
  assert.equal(review.daysLate, 0);
});

test("reply review: a refusal with reasons and appeal details draws only the exemption finding", () => {
  const review = RtiRules.reviewReply({
    replyText: "Rejected under Section 8(1)(h) because the investigation is still in progress. You may prefer an appeal within 30 days to the First Appellate Authority, Shri Sample, Director.",
    receivedOn: "2026-10-01",
    replyReceivedOn: "2026-10-20",
  });
  assert.deepEqual(codes(review), ["exemption_cited"]);
});

test("reply review: a transfer points to Section 6(3), and a plain answer draws nothing", () => {
  const moved = RtiRules.reviewReply({
    replyText: "Your application has been transferred to the Divisional Railway Manager under section 6(3).",
    receivedOn: "2026-10-01",
    replyReceivedOn: "2026-10-12",
  });
  assert.deepEqual(codes(moved), ["transferred_late"]);
  assert.equal(moved.findings[0].section, "6(3)");
  const prompt = RtiRules.reviewReply({
    replyText: "Your application has been transferred to the Divisional Railway Manager.",
    receivedOn: "2026-10-01",
    replyReceivedOn: "2026-10-05",
  });
  assert.deepEqual(codes(prompt), ["transferred"]);
  const plain = RtiRules.reviewReply({
    replyText: "Copies of the work order and the three inspection reports are enclosed.",
    receivedOn: "2026-10-01",
    replyReceivedOn: "2026-10-20",
  });
  assert.deepEqual(plain.findings, []);
});

test("reply review refuses an empty reply and a bad date, and works without dates", () => {
  assert.equal(RtiRules.reviewReply({replyText: "  "}).ok, false);
  assert.equal(RtiRules.reviewReply({replyText: "Denied.", receivedOn: "2026-13-40", replyReceivedOn: "2026-11-01"}).ok, false);
  const undated = RtiRules.reviewReply({replyText: "Denied under section 8(1)(a)."});
  assert.equal(undated.ok, true);
  assert.equal(undated.replyDue, null);
  assert.ok(codes(undated).includes("exemption_cited"));
});

test("what is due now follows the case from filing to the second appeal", () => {
  const step = (filing, reply, appeal) => RtiRules.nextStep({
    application: {lifeOrLiberty: false},
    filing: {receivedOn: "", viaApio: false, ...filing},
    reply: {status: "none", receivedOn: "", ...reply},
    appeal: {filedOn: "", decisionOn: "", ...appeal},
  });
  assert.equal(step({}, {}, {}).key, "file_application");
  // Received 10 Nov: reply due 10 Dec, 21 days from today.
  const waiting = step({receivedOn: "2026-11-10"}, {}, {});
  assert.equal(waiting.key, "await_reply");
  assert.equal(waiting.due, "2026-12-10");
  assert.equal(waiting.daysLeft, 21);
  // Received 1 Oct: reply due 31 Oct, first appeal by 30 Nov, 11 days left.
  const overdue = step({receivedOn: "2026-10-01"}, {}, {});
  assert.equal(overdue.key, "file_first_appeal");
  assert.equal(overdue.due, "2026-11-30");
  assert.equal(overdue.daysLeft, 11);
  assert.match(overdue.message, /Mon, 30 Nov 2026/);
  // Received 1 Aug: the first appeal's last day (30 Sep) has passed.
  const missed = step({receivedOn: "2026-08-01"}, {}, {});
  assert.equal(missed.key, "first_appeal_late");
  assert.equal(missed.daysLeft, -50);
  const replied = step({receivedOn: "2026-10-01"}, {status: "received", receivedOn: "2026-11-05"}, {});
  assert.equal(replied.key, "check_reply");
  assert.equal(replied.due, "2026-12-05");
  // Appeal filed 2 Nov: decision due 2 Dec.
  const appealed = step({receivedOn: "2026-09-01"}, {}, {filedOn: "2026-11-02"});
  assert.equal(appealed.key, "await_appeal_decision");
  assert.equal(appealed.due, "2026-12-02");
  // Appeal filed 1 Oct, no decision by 31 Oct: second appeal by 29 Jan 2027.
  const second = step({receivedOn: "2026-08-20"}, {}, {filedOn: "2026-10-01"});
  assert.equal(second.key, "file_second_appeal");
  assert.equal(second.due, "2027-01-29");
  const decided = step({receivedOn: "2026-08-20"}, {}, {filedOn: "2026-10-01", decisionOn: "2026-10-20"});
  assert.equal(decided.key, "file_second_appeal");
  assert.equal(decided.due, "2027-01-18");
});

test("the deadlines calendar holds one all-day event for each date still to come", () => {
  const dates = RtiRules.computeDates({receivedOn: "2026-11-10"});
  const calendar = RtiRules.buildCalendar(dates);
  assert.equal(calendar.ok, true);
  assert.equal(calendar.events, 2);
  assert.match(calendar.text, /^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/);
  assert.match(calendar.text, /DTSTART;VALUE=DATE:20261210\r\nDTEND;VALUE=DATE:20261211\r\n/);
  assert.match(calendar.text, /SUMMARY:RTI: reply due from the Public Information Officer/);
  assert.match(calendar.text, /DTSTART;VALUE=DATE:20270109\r\n/);
  assert.match(calendar.text, /END:VCALENDAR\r\n$/);
  // Lines are folded or short: none longer than 75 octets.
  for (const line of calendar.text.split("\r\n")) {
    assert.ok(Buffer.byteLength(line, "utf8") <= 75, `Calendar line too long: ${line}`);
  }
  // Every date already passed: nothing to save.
  const old = RtiRules.buildCalendar(RtiRules.computeDates({receivedOn: "2026-01-10"}));
  assert.equal(old.ok, false);
  assert.equal(RtiRules.buildCalendar({ok: false, reason: "No received date yet."}).ok, false);
});

test("the page reviews the pasted reply and shows the findings", async () => {
  Harness.reset();
  const registry = await Harness.registry();
  await Harness.arrangeApplication(registry);
  await Harness.run(registry, "fill_form", {receivedOn: "2026-10-01", replyReceivedOn: "2026-11-05"});
  DeskPage.page.setReplyText("Information denied under Section 8(1)(j).");
  const receipt = await Harness.run(registry, "review_reply", {});
  assert.equal(receipt.result.ok, true);
  assert.deepEqual(receipt.result.findings.map((finding) => finding.code), ["late", "exemption_cited", "no_reasons_given", "no_appeal_details"]);
  const state = await Harness.readState(registry);
  assert.equal(state.replyReview.findings.length, 4);
  assert.equal(DeskPage.page.el["reply-findings"].children.length, 4);
  // With its own text the action reviews that text and leaves the page alone.
  const other = await Harness.run(registry, "review_reply", {replyText: "Copies enclosed.", receivedOn: "2026-10-01", replyReceivedOn: "2026-10-10"});
  assert.deepEqual(other.result.findings, []);
  assert.equal((await Harness.readState(registry)).reply.text, "Information denied under Section 8(1)(j).");
});

test("the second appeal needs the first appeal's dates, then saves with rule 8's papers listed", async () => {
  Harness.reset();
  const registry = await Harness.registry();
  await Harness.arrangeApplication(registry);
  const page = DeskPage.page;
  const early = page.checkExport({document: "second_appeal", expectedVersion: page.version});
  assert.equal(early.ok, false);
  assert.equal(early.field, "receivedOn");
  await Harness.run(registry, "fill_form", {receivedOn: "2026-08-20", appealFiledOn: "2026-10-28"});
  // Appeal filed 28 Oct: the decision is not due until 27 Nov.
  const waiting = page.checkExport({document: "second_appeal", expectedVersion: page.version});
  assert.equal(waiting.ok, false);
  assert.match(waiting.reason, /Fri, 27 Nov 2026/);
  await Harness.run(registry, "fill_form", {appealFiledOn: "2026-10-01"});
  const noGrounds = page.checkExport({document: "second_appeal", expectedVersion: page.version});
  assert.equal(noGrounds.field, "grounds");
  const set = await Harness.run(registry, "set_appeal_grounds", {appeal: "second", grounds: "1. No order was passed on the first appeal within the time in Section 19(6)."});
  assert.notEqual(set.result.ok, false, set.result.reason);
  assert.equal(set.result.secondAppeal.grounds, "1. No order was passed on the first appeal within the time in Section 19(6).");
  assert.equal(set.result.appeal.grounds, "", "The first appeal's grounds changed.");
  const state = await Harness.readState(registry);
  assert.equal(state.exportReady.second_appeal, "ready");
  const saved = await Harness.run(registry, "export_draft", {document: "second_appeal", expectedVersion: state.version});
  assert.equal(saved.result.ok, true);
  assert.equal(saved.result.fileName, "rti-second-appeal-2026-11-19.txt");
  const text = Harness.saved[0].text;
  assert.match(text, /The Central Information Commission/);
  assert.match(text, /Section 19\(3\)/);
  assert.match(text, /no order was received within the time in Section 19\(6\)/);
  for (const paper of ["copy of the application submitted to the Central Public Information Officer", "copy of the appeal made to the First Appellate Authority", "an index of the documents referred to in the appeal"]) {
    assert.ok(text.includes(paper), `The second appeal does not list: ${paper}`);
  }
  assert.match(page.el["second-preview"].textContent, /Central Information Commission/);
});

test("a State authority's second appeal goes to the State Information Commission", async () => {
  Harness.reset();
  const registry = await Harness.registry();
  await Harness.arrangeApplication(registry);
  await Harness.run(registry, "fill_form", {authorityLevel: "state", receivedOn: "2026-08-20", appealFiledOn: "2026-10-01"});
  assert.match(DeskPage.page.el["second-preview"].textContent, /The State Information Commission/);
});

test("the deadlines calendar saves through the same dialog-guarded export", async () => {
  Harness.reset();
  const registry = await Harness.registry();
  const page = DeskPage.page;
  const none = page.checkExport({document: "deadlines_calendar", expectedVersion: page.version});
  assert.equal(none.ok, false);
  assert.equal(none.field, "receivedOn");
  await Harness.run(registry, "fill_form", {receivedOn: "2026-11-10"});
  const state = await Harness.readState(registry);
  assert.equal(state.exportReady.deadlines_calendar, "ready");
  const saved = await Harness.run(registry, "export_draft", {document: "deadlines_calendar", expectedVersion: state.version});
  assert.equal(saved.result.fileName, "rti-deadlines-2026-11-19.ics");
  assert.match(Harness.saved[0].text, /^BEGIN:VCALENDAR/);
  // Declining the dialog saves nothing.
  Harness.saved = [];
  const plan = registry.prepare({kind: "action", action: Harness.ref(registry, "export_draft"), arguments: {document: "deadlines_calendar", expectedVersion: page.version}});
  const declined = await registry.execute(plan, Harness.decline, "test-decline");
  assert.equal(declined, null, "A declined export returned receipts.");
  assert.equal(Harness.saved.length, 0);
});

test("the case is kept in this browser only when the visitor asks, and comes back with what is due", async () => {
  Harness.reset();
  const storage = new MemoryStorage();
  DeskPage.storage = storage;
  const page = DeskPage.page;
  const registry = await Harness.registry();
  await Harness.arrangeApplication(registry);
  assert.equal(storage.items.size, 0, "The case was stored before the visitor asked.");
  page.keepCase(true);
  await Harness.run(registry, "fill_form", {receivedOn: "2026-10-01"});
  const stored = JSON.parse(storage.getItem(DeskPage.CASE_KEY));
  assert.equal(stored.draft.filing.receivedOn, "2026-10-01");
  assert.equal(stored.draft.application.applicantName, "Sample Applicant");
  // A new visit: an empty page restores the case and says what is due.
  Harness.reset();
  page.keepCase(false);
  assert.equal(storage.items.size, 0, "Turning the switch off left the case in storage.");
  storage.setItem(DeskPage.CASE_KEY, JSON.stringify(stored));
  assert.equal(page.restoreCase(), true);
  const state = await Harness.readState(registry);
  assert.equal(state.filing.receivedOn, "2026-10-01");
  assert.equal(state.caseKept, true);
  assert.equal(state.nextStep.key, "file_first_appeal");
  assert.match(page.el["next-step"].textContent, /first appeal/i);
  assert.equal(page.el["keep-case"].checked, true);
  // Forgetting clears the storage and the page.
  page.forgetCase();
  assert.equal(storage.items.size, 0);
  assert.equal((await Harness.readState(registry)).application.applicantName, "");
  DeskPage.storage = null;
});

test("a damaged or foreign stored case is ignored", () => {
  Harness.reset();
  const storage = new MemoryStorage();
  DeskPage.storage = storage;
  for (const bad of ["not json", "{\"draft\": 5}", "{\"draft\": {\"application\": {\"questions\": \"x\"}}}", JSON.stringify({draft: {application: {applicantName: "A".repeat(5000)}}})]) {
    storage.setItem(DeskPage.CASE_KEY, bad);
    assert.equal(DeskPage.page.restoreCase(), false, `Restored: ${bad.slice(0, 40)}`);
    assert.equal(DeskPage.page.draft.application.applicantName, "");
  }
  DeskPage.storage = null;
});
