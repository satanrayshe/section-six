// Checks what the page draws around a case: the rail of steps, the days-left count, the
// deadlines chart and the hints that stay put while the visitor types.
// Today is pinned to Thu 19 Nov 2026 by the harness.
import assert from "node:assert/strict";
import test from "node:test";
import { DeskPage } from "./site_harness.mjs";

/**
 * Read the rail's states in step order.
 *
 * :param page: The page object.
 * :return: Such as "done,now,todo,todo,todo".
 */
function rail(page) {
  return DeskPage.RAIL.map((id) => page.el[id].dataset.state).join(",");
}

test("an empty case starts at the complaint, with no count and no chart", () => {
  const page = DeskPage.page;
  assert.equal(rail(page), "now,todo,todo,todo,todo");
  assert.equal(page.el["rail-fill"].style.transform, "scaleX(0)");
  assert.equal(page.el["next-count"].hidden, true);
  assert.equal(page.el["timeline-chart"].hidden, true);
});

test("the rail moves on as the application is written and filed", () => {
  const page = DeskPage.page;
  page.setQuestions({questions: ["Why is the bridge still closed?"]});
  assert.equal(rail(page), "done,now,todo,todo,todo");
  page.fillForm({authorityName: "Ministry of Railways", applicantName: "A. Citizen", applicantAddress: "12 Station Road"});
  assert.equal(rail(page), "done,done,now,todo,todo");
  page.fillForm({receivedOn: "2026-11-01"});
  assert.equal(rail(page), "done,done,now,todo,todo");
  assert.equal(page.el["rail-dates"].getAttribute("aria-current"), "step");
  assert.equal(page.el["next-count"].hidden, false);
  assert.equal(page.el["next-days"].textContent, "12");
  assert.equal(page.el["next-days-label"].textContent, "days left");
  page.fillForm({receivedOn: "2026-10-01"});
  assert.equal(rail(page), "done,done,done,now,todo");
  assert.equal(page.el["rail-fill"].style.transform, "scaleX(0.75)");
});

test("the chart draws one bar per window the case has, and marks today", () => {
  const page = DeskPage.page;
  const rows = page.el["timeline-bands"].children;
  assert.equal(page.el["timeline-chart"].hidden, false);
  assert.deepEqual(rows.map((row) => row.dataset.state), ["closed", "open"]);
  assert.match(rows[0].children[0].textContent, /^Reply window: closed 19 days ago$/);
  assert.match(rows[1].children[0].textContent, /^First appeal window: 11 days left$/);
  // 1 Oct to 30 Nov is 60 days, and today is day 49.
  assert.match(page.el["timeline-today"].style.transform, /^translateX\(81\.6/);
  const next = page.el["timeline-list"].children.filter((item) => item.dataset.next === "true");
  assert.deepEqual(next.map((item) => item.dataset.key), ["first_appeal_last_day"]);
});

test("hints stay in place while the question keeps the same hints", () => {
  const page = DeskPage.page;
  const row = page.questionRows[0];
  const before = [...row.hints.children];
  assert.equal(before.length, 2);
  assert.equal(row.state.textContent, "2 hints");
  page.renderHints();
  assert.deepEqual([...row.hints.children], before);
  page.setQuestions({questions: ["Copies of the inspection reports of the bridge from 1 June 2026 to 30 November 2026."]});
  assert.equal(page.questionRows[0].hints.children.length, 0);
  assert.equal(page.questionRows[0].state.textContent, "No hints");
});
