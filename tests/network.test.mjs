// Checks the network as the runtime runs it: the front agent delegates to its specialists,
// a specialist uses a grounded site action, and the partner site is contacted only after
// the visitor agrees, without private context. No model, partner or network request is
// real: the model is scripted and the partner session is a stand-in.
import assert from "node:assert/strict";
import test from "node:test";
import { dispatchToolCall, runAgent } from "../runtime/runner.js";
import { ScriptedModel } from "./scripted_model.mjs";
import { ActionRegistry } from "../runtime/actions.js";
import { registerActions as registerBridgeActions } from "../bridge/bridge-actions.js";
import { BASE, Harness, NETWORK_NAME } from "./site_harness.mjs";

const PARTNER_URL = "https://sainath998.github.io/plainly-agent/plainly_document_helper";
const PARTNER_TOOL = "plainly_agent_plainly_document_helper";

// Any real network request in these tests is a bug.
globalThis.fetch = async (url) => {
  throw new Error(`Unexpected fetch of ${url}`);
};

/**
 * A composition budget like the one the engine makes for each visitor message.
 *
 * :return: The budget.
 */
function composition() {
  return {
    remoteCalls: 0,
    maxRemoteCalls: 4,
    peerCalls: new Map(),
    maxCallsPerPeer: 1,
    agentCalls: 0,
    maxAgentCalls: 24,
    deadline: Date.now() + 90000,
  };
}

test("the front agent offers its specialists, the partner and the site's actions", async () => {
  const loaded = await Harness.load();
  const registry = await Harness.registry();
  const model = new ScriptedModel([{text: "Hello."}]);
  const ctx = Harness.context(loaded, registry, model, Harness.approve);
  await runAgent(ctx, ctx.frontMan, "Hi", null, []);
  const names = model.toolNames(0);
  for (const name of ["question_framer", "appeal_writer", PARTNER_TOOL, "website_get_draft", "website_export_draft", "render_cruse"]) {
    assert.ok(names.includes(name), `The front agent is not offered ${name}.`);
  }
  const partner = model.calls[0].tools.find((tool) => tool.function.name === PARTNER_TOOL);
  assert.equal(partner.function.description, "Hand off to the Plainly network. Provide a natural-language request.");
});

test("question_framer is called with the request text and checks questions with a site action", async () => {
  Harness.reset();
  const loaded = await Harness.load();
  const registry = await Harness.registry();
  const request = "Complaint: the foot overbridge at my station has been shut since June 2026. Authority: Ministry of Railways.";
  const model = new ScriptedModel([
    // Front agent delegates.
    {tool: "question_framer", arguments: {request: request}},
    // The specialist checks its draft questions on the site.
    {tool: "website_check_questions", arguments: {questions: ["Why is the bridge shut?", "Copies of the inspection reports on the bridge from 1 June 2026 to the date of this application."]}},
    {text: "1. Copies of the file notings on the delay in repairing the bridge from 1 June 2026 to the date of this application.\n2. Copies of the inspection reports on the bridge from 1 June 2026 to the date of this application."},
    // Front agent answers the visitor.
    {text: "Here are two questions that ask for records."},
  ]);
  const ctx = Harness.context(loaded, registry, model, Harness.approve);
  ctx.composition = composition();
  const result = await runAgent(ctx, ctx.frontMan, "Turn my complaint into RTI questions.", null, []);
  assert.match(result.text, /ask for records/);
  // The specialist got only the request text, as its first user message.
  const specialistCall = model.calls[1];
  const user = specialistCall.messages.find((message) => message.role === "user");
  assert.equal(user.content, request);
  assert.match(specialistCall.messages[0].content, /You help the Section Six assistant frame RTI questions/);
  // Its site action ran and returned the hints.
  const checked = model.toolResults(2)[0];
  assert.equal(checked.status, "succeeded");
  assert.deepEqual(checked.result.questions[0].hints.map((hint) => hint.code), ["why", "no_period"]);
  assert.deepEqual(checked.result.questions[1].hints, []);
  assert.equal(ctx.composition.agentCalls >= 1, true);
  // Nothing on the page changed: the specialist only read.
  assert.deepEqual((await Harness.readState(registry)).application.questions, [""]);
});

test("called by another site, the network answers with only the reads its bridge shares", async () => {
  Harness.reset();
  const loaded = await Harness.load();
  // What a calling site's browser has: this network, and the bridge's actions in place of
  // the page's. There is no form to read or fill.
  const registry = new ActionRegistry();
  await registerBridgeActions({register: registry.register.bind(registry, {base: BASE, network: NETWORK_NAME})});
  const request = "A reader says the foot overbridge at Sample Town station has been shut since June 2026. The authority is the Ministry of Railways. Frame RTI questions, and give the last day for a first appeal if the office received the application on 1 October 2026.";
  const questions = "1. Copies of the inspection reports on the foot overbridge at Sample Town station from 1 June 2026 to the date of this application.";
  const model = new ScriptedModel([
    {tool: "question_framer", arguments: {request: request}},
    {tool: "website_check_questions", arguments: {questions: ["Why is the bridge shut?"]}},
    {text: questions},
    {tool: "website_compute_dates", arguments: {receivedOn: "2026-10-01"}},
    {text: `${questions}\nLast day for a first appeal: Mon, 30 Nov 2026.`},
  ]);
  const ctx = Harness.context(loaded, registry, model, undefined);
  ctx.isTop = false;
  ctx.composition = composition();
  const result = await runAgent(ctx, ctx.frontMan, request, null, []);
  assert.match(result.text, /30 Nov 2026/);
  // The front agent keeps its specialists and the two law reads, and loses every action
  // that reads or changes this site's form or saves a file.
  const offered = model.toolNames(0);
  for (const name of ["question_framer", "appeal_writer", "website_lookup_section", "website_compute_dates"]) {
    assert.ok(offered.includes(name), `As a partner, the front agent is not offered ${name}.`);
  }
  for (const name of ["website_get_draft", "website_fill_form", "website_set_questions", "website_set_appeal_grounds", "website_export_draft"]) {
    assert.ok(!offered.includes(name), `As a partner, the front agent is offered ${name}.`);
  }
  assert.match(model.calls[0].messages[0].content, /With no website_get_draft tool, another site is calling/);
  // The specialists' checks run from the bridge, on the caller's own input.
  assert.deepEqual(model.toolNames(1).filter((name) => name.startsWith("website_")).sort(), ["website_check_questions", "website_lookup_section"]);
  const checked = model.toolResults(2)[0];
  assert.equal(checked.status, "succeeded");
  assert.deepEqual(checked.result.questions[0].hints.map((hint) => hint.code), ["why", "no_period"]);
  const dates = model.toolResults(4).at(-1);
  assert.equal(dates.status, "succeeded");
  assert.equal(dates.result.steps.find((step) => step.key === "first_appeal_last_day").dateLabel, "Mon, 30 Nov 2026");
  // Nothing on this site's page changed.
  assert.deepEqual((await Harness.readState(await Harness.registry())).application.questions, [""]);
});

test("declining the consent card means the partner is never contacted", async () => {
  const loaded = await Harness.load();
  const registry = await Harness.registry();
  const ctx = Harness.context(loaded, registry, new ScriptedModel([]), Harness.approve);
  const asked = [];
  ctx.requestConsent = async (info) => {
    asked.push(info);
    return "decline";
  };
  ctx.resolveRemote = async () => {
    throw new Error("The partner was contacted after a decline.");
  };
  ctx.composition = composition();
  const entry = await Harness.toolNamed(loaded, ctx, PARTNER_TOOL);
  const result = await dispatchToolCall(ctx, entry, {request: "Where can a person complain about a frozen bank account in India?"}, null, []);
  assert.match(result, /^The user declined to contact sainath998\.github\.io\./);
  assert.equal(asked.length, 1);
  assert.equal(asked[0].peerLabel, "Plainly");
  assert.equal(asked[0].peerOrigin, "sainath998.github.io");
  assert.equal(asked[0].requestText, "Where can a person complain about a frozen bank account in India?");
  assert.equal(ctx.composition.remoteCalls, 0);
});

test("an allowed partner call carries the request and no private context", async () => {
  const loaded = await Harness.load();
  const registry = await Harness.registry();
  const ctx = Harness.context(loaded, registry, new ScriptedModel([]), Harness.approve);
  ctx.slyData = {applicant_name: "Sample Applicant", applicant_address: "12 Sample Street"};
  ctx.requestConsent = async () => "allow";
  const sent = [];
  ctx.resolveRemote = async (url, chain) => {
    assert.equal(url, PARTNER_URL);
    return {
      invoke: async (request) => {
        sent.push(request);
        // The runtime reads the partner session's answer from result.
        return {result: {cruse: 1, text: "Sample partner answer."}, slyData: {}};
      },
    };
  };
  ctx.composition = composition();
  const entry = await Harness.toolNamed(loaded, ctx, PARTNER_TOOL);
  const result = await dispatchToolCall(ctx, entry, {request: "Where can a person complain about a wrong electricity bill in India?"}, null, []);
  assert.deepEqual(result, {cruse: 1, text: "Sample partner answer."});
  assert.equal(sent.length, 1);
  assert.equal(sent[0].user_message.text, "Where can a person complain about a wrong electricity bill in India?");
  assert.deepEqual(sent[0].sly_data, {}, "Private context reached the partner.");
  assert.equal(ctx.composition.remoteCalls, 1);
  // A second call to the same partner in the same message is skipped, not sent.
  const again = await dispatchToolCall(ctx, entry, {request: "And for a bank?"}, null, []);
  assert.match(again, /^Skipped Plainly: that network was already consulted for this query/);
  assert.equal(sent.length, 1);
});
