// Checks what this site shares with other agentic sites through its action bridge. This
// file loads no page and sets no document: the bridge frame has no RTI form, so the
// shared actions must work without one.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { RtiRules } from "../js/rti-rules.js";
import { registerActions } from "../bridge/bridge-actions.js";

RtiRules.clock = () => new Date("2026-11-19T06:30:00Z");

/**
 * Read a JSON file next to the tests.
 *
 * :param path: The path from the repository root.
 * :return: The parsed file.
 */
async function json(path) {
  return JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), "utf8"));
}

test("the bridge shares four reads with every origin, and nothing else", async () => {
  assert.equal(typeof globalThis.document, "undefined");
  const definitions = [];
  await registerActions({register: definitions.push.bind(definitions)});
  const names = definitions.map((definition) => definition.name);
  assert.deepEqual(names, ["lookup_section", "compute_dates", "check_questions", "review_reply"]);
  const manifest = await json("agent-manifest.json");
  for (const definition of definitions) {
    assert.equal(definition.effect, "read");
    assert.equal(definition.availability, "bridge");
    assert.deepEqual(definition.callerOrigins, ["*"]);
    assert.ok(manifest.actions.agentTools.includes(definition.name), `${definition.name} is not in agentTools.`);
  }
  const bridge = await json("bridge/agent-manifest.json");
  assert.equal(bridge.actions.module, "./bridge-actions.js");
  assert.equal(bridge.networks[0].name, "section_six");
  assert.equal(manifest.actions.bridge, "./bridge/action-bridge.html");
  const page = await readFile(new URL("../bridge/action-bridge.html", import.meta.url), "utf8");
  assert.match(page, /<script type="module" src="\.\.\/runtime\/action-bridge\.js"><\/script>/);
});

test("a calling site gets the same answers the page's own agents get", async () => {
  const registry = new ActionRegistry();
  const scope = {base: "https://caller.example", network: "section_six"};
  await registerActions({register: registry.register.bind(registry, scope)});
  const run = async (name, args) => {
    const entry = registry.catalog(scope).find((item) => item.name === name);
    const plan = registry.prepare({kind: "action", action: entry.ref, arguments: args});
    return (await registry.execute(plan, async () => true, "bridge-test"))[0];
  };
  const quote = await run("lookup_section", {id: "19(1)"});
  assert.equal(quote.status, "succeeded");
  assert.match(quote.result.text, /within thirty days from the expiry of such period/);
  const dates = await run("compute_dates", {receivedOn: "2026-10-01"});
  assert.equal(dates.result.steps.find((step) => step.key === "reply_due").dateLabel, "Sat, 31 Oct 2026");
  const hints = await run("check_questions", {questions: ["When will you repair the road?"]});
  assert.deepEqual(hints.result.questions[0].hints.map((hint) => hint.code), ["future_or_opinion", "no_period"]);
  await assert.rejects(run("compute_dates", {receivedOn: "2026-10-01", applicantName: "x"}), /Unexpected arguments/);
});
