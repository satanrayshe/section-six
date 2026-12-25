// Shared setup for the page tests: pins today's date, gives the page a DOM stand-in built
// from index.html, loads the real page script, actions module and site.js, and builds the
// runtime objects the browser would build. Each test file runs in its own process, so
// each file gets its own page.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork } from "../runtime/kernel.js";
import { buildToolTable } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { RtiRules } from "../js/rti-rules.js";
import { StubDocument } from "./stub_document.mjs";
import { StubElement } from "./stub_element.mjs";

export const NETWORK_NAME = "section_six";
export const BASE = "http://localhost:8080";
// Most characters one model call may send: the system prompt and every tool definition.
export const CALL_BUDGET = 16000;
// Thursday 19 Nov 2026, 12:00 IST. Every date in the tests is relative to this.
export const NOW = new Date("2026-11-19T06:30:00Z");
export const TODAY = "2026-11-19";

// Pin the clock before the page loads: the page reads today's date when it draws.
RtiRules.clock = () => new Date(NOW.getTime());
globalThis.document = StubDocument.fromHtml(await readFile(new URL("../index.html", import.meta.url), "utf8"), `${BASE}/`);
const pageModule = await import("../js/desk-page.js");
const actionsModule = await import("../site-actions.js");
const siteModule = await import("../site.js");

export const DeskPage = pageModule.DeskPage;
export const registerActions = actionsModule.registerActions;
export const AssistantMount = siteModule.AssistantMount;

/**
 * Helpers for driving the page and its actions the way the runtime does.
 */
export class Harness {
  /**
   * The files the page "saved", newest last. Replaces the browser download in tests.
   */
  static saved = [];

  /**
   * Record a saved file instead of downloading it.
   *
   * :param fileName: The file name.
   * :param text: The text.
   */
  static recordSave(fileName, text) {
    Harness.saved.push({fileName: fileName, text: text});
  }

  /**
   * Read the published network and manifest.
   *
   * :return: An object with config, manifest and network.
   */
  static async load() {
    const config = JSON.parse(await readFile(new URL(`../${NETWORK_NAME}.network.json`, import.meta.url), "utf8"));
    const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
    return {
      config: config,
      manifest: manifest,
      network: new AgentNetwork(config, NETWORK_NAME),
    };
  }

  /**
   * The scope the site's actions are registered under.
   *
   * :return: The base and network name.
   */
  static scope() {
    return {base: BASE, network: NETWORK_NAME};
  }

  /**
   * Create a registry with the site's actions registered.
   *
   * :return: The action registry.
   */
  static async registry() {
    const registry = new ActionRegistry();
    await registerActions({
      register: registry.register.bind(registry, Harness.scope()),
    });
    return registry;
  }

  /**
   * Build the runner context the engine would pass to runAgent.
   *
   * :param loaded: The result of load().
   * :param registry: The action registry.
   * :param model: The scripted model.
   * :param confirm: The confirmation callback, or undefined to leave it out.
   * :return: The runner context.
   */
  static context(loaded, registry, model, confirm) {
    return {
      network: loaded.network,
      manifest: loaded.manifest,
      actions: registry,
      baseOrigin: BASE,
      displayOrigin: new URL(BASE).host,
      trace: new TraceBus(),
      isTop: true,
      frontMan: loaded.network.findFrontMan(),
      history: [],
      llm: model,
      confirmWebsiteActions: confirm,
    };
  }

  /**
   * Find the front agent's tool entry by its model-visible name.
   *
   * :param loaded: The result of load().
   * :param ctx: The runner context.
   * :param name: The tool name, such as "website_get_draft" or "question_framer".
   * :return: The tool entry, or undefined.
   */
  static async toolNamed(loaded, ctx, name) {
    const spec = loaded.network.getAgentSpec(loaded.network.findFrontMan());
    const table = await buildToolTable(ctx, spec, [], null);
    return table.toolByName.get(name);
  }

  /**
   * Find the front agent's tool for a website action.
   *
   * :param loaded: The result of load().
   * :param ctx: The runner context.
   * :param name: The action name, without "website_".
   * :return: The tool entry, or undefined.
   */
  static async tool(loaded, ctx, name) {
    return Harness.toolNamed(loaded, ctx, `website_${name}`);
  }

  /**
   * Find an action's reference by name.
   *
   * :param registry: The action registry.
   * :param name: The action name.
   * :return: The action reference.
   */
  static ref(registry, name) {
    for (const entry of registry.catalog(Harness.scope())) {
      if (entry.name === name) {
        return entry.ref;
      }
    }
    throw new Error(`Action ${name} is not registered.`);
  }

  /**
   * Run one action straight through the registry, approving any dialog.
   *
   * :param registry: The action registry.
   * :param name: The action name.
   * :param args: Its arguments.
   * :return: The receipt.
   */
  static async run(registry, name, args) {
    const plan = registry.prepare({kind: "action", action: Harness.ref(registry, name), arguments: args});
    const receipts = await registry.execute(plan, Harness.approve, `test-${name}`);
    return receipts[0];
  }

  /**
   * Read the page state through the read action.
   *
   * :param registry: The action registry.
   * :return: The page state.
   */
  static async readState(registry) {
    return (await Harness.run(registry, "get_draft", {})).result;
  }

  /**
   * Approve every confirmation.
   *
   * :return: True.
   */
  static async approve() {
    return true;
  }

  /**
   * Decline every confirmation.
   *
   * :return: False.
   */
  static async decline() {
    return false;
  }

  /**
   * Put the page back to an empty draft through the page's own operations, so each test
   * starts from a known state. The version keeps counting, as in a real tab.
   */
  static reset() {
    const page = DeskPage.page;
    page.fillForm({
      authorityLevel: "central", authorityName: "", authorityAddress: "", applicantName: "",
      applicantAddress: "", email: "", phone: "", language: "en", bpl: false, lifeOrLiberty: false,
      replyStatus: "none", appealDecisionOn: "", appealFiledOn: "", replyReceivedOn: "",
      receivedOn: "", viaApio: false, registrationNo: "", faaAddress: "",
    });
    page.setQuestions({questions: [""]}, {fromPage: true});
    page.setAppealGrounds({grounds: ""});
    page.setAppealGrounds({appeal: "second", grounds: ""});
    page.setComplaint("");
    page.setReplyText("");
    page.lastExport = null;
    page.el["export-status"].textContent = "";
    Harness.saved = [];
  }

  /**
   * Fill the page so an application can be saved: an authority, a name, an address and
   * two questions without hints.
   *
   * :param registry: The action registry.
   */
  static async arrangeApplication(registry) {
    const filled = await Harness.run(registry, "fill_form", {
      authorityLevel: "central",
      authorityName: "Ministry of Railways",
      applicantName: "Sample Applicant",
      applicantAddress: "12 Sample Street, Sample Town 000000",
    });
    assert.notEqual(filled.result.ok, false, filled.result.reason);
    const asked = await Harness.run(registry, "set_questions", {questions: Harness.QUESTIONS});
    assert.notEqual(asked.result.ok, false, asked.result.reason);
  }

  /**
   * Two questions that ask for records with a period, so they draw no hints.
   */
  static QUESTIONS = [
    "A copy of the work order for the repair of the foot overbridge at the station, with the completion date written in it, as it stood on 1 June 2026.",
    "Copies of the inspection reports on the foot overbridge from 1 June 2026 to the date of this application.",
  ];

  /**
   * Forget which page elements were focused.
   */
  static clearFocus() {
    for (const element of document.elements.values()) {
      element.focused = false;
    }
  }

  /**
   * List the page elements focused since clearFocus().
   *
   * :return: Their ids.
   */
  static focusedIds() {
    const ids = [];
    for (const [id, element] of document.elements) {
      if (element.focused) {
        ids.push(id);
      }
    }
    return ids;
  }

  /**
   * Give review() a stand-in chat input to return focus to.
   *
   * :return: The stand-in.
   */
  static chatInput() {
    const input = new StubElement("textarea");
    document.provide("#ns-input", [input]);
    return input;
  }
}
