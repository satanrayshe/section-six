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
