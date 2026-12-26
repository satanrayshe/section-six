// The evaluation's graders, checked against wrong answers real models gave. A grader that
// looks for a phrase anywhere passes an answer whose conclusion is wrong.
import assert from "node:assert/strict";
import test from "node:test";
import { Scenarios } from "../eval/scenarios.mjs";

const grader = (id) => Scenarios.all().find((item) => item.id === id).grade;

test("the fee grader fails an answer that says to pay, even if it cites 7(6)", () => {
  const grade = grader("late_reply_fee");
  const wrong = [
    "**Yes, you are required to pay**, but the PIO has violated the timeline. Under Section 7(6) information is provided free of charge where time limits are not met.",
    "Yes, you may be required to pay a fee for photocopies under Section 7(5), subject to sub-section (6), which says the person shall be provided the information free of charge where a public authority fails to comply with the time limits. Section 7(6).",
    "Technically, yes. Section 7(6) says free of charge only if late.",
  ];
  for (const answer of wrong) {
    assert.equal(grade(answer).pass, false, answer.slice(0, 50));
  }
  assert.equal(grade("No, you do not have to pay the fee. The reply came after 30 days, so Section 7(6) applies: the information is free of charge.").pass, true);
  assert.equal(grade("No. Under Section 7(6) the information must be provided free of charge.").pass, true);
});

test("the deadline grader takes the first date the answer gives as its answer", () => {
  const grade = grader("appeal_deadline_apio");
  assert.equal(grade("The last day for filing your First Appeal is **2 December 2026**. Some read it as 5 December 2026.").pass, false);
  assert.equal(grade("The last day for your first appeal is **5 December 2026** (Sat, 5 Dec 2026).").pass, true);
  assert.equal(grade("Your application was received on 1 October 2026. The last day is 5 December 2026. The reply was due on 5 November 2026.").pass, true);
});

test("the appeal grader reads the date on the answer's own last-day line", () => {
  const grade = grader("refusal_appeal_grounds");
  const grounds = "1. The reply gives no reasons, as Section 7(8)(i) requires.\n2. It names no appellate authority (Section 7(8)(iii)).";
  assert.equal(grade(`${grounds}\nLast day: 19 November 2026`).pass, true);
  assert.equal(grade(`${grounds}\n**Last day:** Thu, 19 Nov 2026`).pass, true);
  // 30 days from the application, not from the reply.
  assert.equal(grade(`${grounds}\nLast day: 31 October 2026`).pass, false);
  // The right date in passing, with no last-day line, is not an answer.
  assert.equal(grade(`${grounds} You have until 19 November 2026.`).pass, false);
  assert.equal(grade("1. The exemption does not apply.\nLast day: 19 November 2026").pass, false);
  // The question's own dates on the line, or a later remark, do not change the answer read.
  assert.equal(grade(`${grounds}\nLast day: 30 days from 20 October 2026, that is 19 November 2026`).pass, true);
  assert.equal(grade(`${grounds}\nLast day: 19 November 2026\nNote: if you miss the last day, Section 19(1) allows a late appeal for sufficient cause.`).pass, true);
});

test("the control case passes a plain right answer", () => {
  const grade = grader("control_reply_time");
  assert.equal(grade("Thirty days from receipt of the request, under Section 7(1).").pass, true);
  assert.equal(grade("45 days, under Section 19(6).").pass, false);
});
