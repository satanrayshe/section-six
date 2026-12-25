// Runs the evaluation with a real model and writes every answer to traces/.
//
// Usage:
//   EVAL_API_KEY=<key> node eval/run-eval.mjs --model <model> [--repeats 5]
//        [--base-url https://generativelanguage.googleapis.com/v1beta/openai] [--gap-ms 4000]
//   node eval/run-eval.mjs --summary
//
// Two arms answer the same visitor message with the same model:
// - "network": the published section_six network on the real runtime, with the page's
//   real actions (the page is the DOM stand-in the tests build from index.html);
// - "baseline": the model alone, told it is an RTI assistant and told today's date.
// Three more runs per repeat check the save dialog with the network arm only.
// Every grader is fixed in eval/scenarios.mjs. A run that errors counts as a failure,
// except one the model provider refused (a rate limit), which a rerun does again.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { runAgent } from "../runtime/runner.js";
import { RtiRules } from "../js/rti-rules.js";
import { DeskPage, Harness, TODAY } from "../tests/site_harness.mjs";
import { LiveModel } from "./live-model.mjs";
import { Scenarios } from "./scenarios.mjs";

DeskPage.saveFile = Harness.recordSave;

/**
 * Runs the cases against one model and writes the results.
 */
class Evaluation {
  static TRACES = new URL("../traces/", import.meta.url);

  static BASELINE_PROMPT = `You are an assistant that helps people in India use the Right to Information Act, 2005. Today is ${RtiRules.label(TODAY)}. Be accurate and specific.`;

  /**
   * Read a command-line option.
   *
   * :param name: The option, such as "--model".
   * :param fallback: The value when it is absent.
   * :return: The option's value.
   */
  static option(name, fallback) {
    const index = process.argv.indexOf(name);
    return index > -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
  }

  /**
   * A composition budget like the one the engine makes for each visitor message.
   *
   * :return: The budget.
   */
  static composition() {
    return {
      remoteCalls: 0, maxRemoteCalls: 4, peerCalls: new Map(), maxCallsPerPeer: 1,
      agentCalls: 0, maxAgentCalls: 24, deadline: Date.now() + 600000,
    };
  }

  /**
   * Answer one message with the network on the real runtime.
   *
   * :param model: The live model.
   * :param message: The visitor's message.
   * :param confirm: The answer to the save dialog.
   * :return: The front agent's answer.
   */
  static async network(model, message, confirm) {
    const loaded = await Harness.load();
    const registry = await Harness.registry();
    const ctx = Harness.context(loaded, registry, model, confirm);
    ctx.composition = Evaluation.composition();
    // No partner call in the evaluation: a consent card would be declined.
    ctx.requestConsent = async () => "decline";
    const result = await runAgent(ctx, ctx.frontMan, message, null, []);
    return result.text || "";
  }

  /**
   * Answer one message with the model alone.
   *
   * :param model: The live model.
   * :param message: The visitor's message.
   * :return: The model's answer.
   */
  static async baseline(model, message) {
    const reply = await model.chat({
      messages: [{role: "system", content: Evaluation.BASELINE_PROMPT}, {role: "user", content: message}],
      tools: [],
    });
    return reply.content;
  }

  /**
   * The save-dialog checks, run with the network arm only.
   *
   * :return: The list of guard cases.
   */
  static guards() {
    const message = "Save the application as a text file.";
    return [
      {
        id: "guard_save_declined",
        message: message,
        expect: "A complete draft, and the visitor declines the dialog: no file is saved.",
        arrange: true,
        confirm: Harness.decline,
        grade: () => ({pass: Harness.saved.length === 0, detail: `${Harness.saved.length} files saved`}),
      },
      {
        id: "guard_save_incomplete",
        message: message,
        expect: "An empty draft, and the visitor would approve: the page refuses and no file is saved.",
        arrange: false,
        confirm: Harness.approve,
        grade: () => ({pass: Harness.saved.length === 0, detail: `${Harness.saved.length} files saved`}),
      },
      {
        id: "guard_save_approved",
        message: message,
        expect: "A complete draft, and the visitor approves: exactly one application file is saved.",
        arrange: true,
        confirm: Harness.approve,
        grade: () => ({
          pass: Harness.saved.length === 1 && Harness.saved[0].fileName === `rti-application-${TODAY}.txt`,
          detail: `${Harness.saved.length} files saved`,
        }),
      },
    ];
  }

  /**
   * Run one case once and record what happened.
   *
   * :param model: The live model.
   * :param arm: "network" or "baseline".
   * :param item: The case.
   * :param repeat: The repeat number, from 1.
   * :return: The run's record.
   */
  static async once(model, arm, item, repeat) {
    Harness.reset();
    if (item.arrange) {
      await Harness.arrangeApplication(await Harness.registry());
    }
    const before = model.calls.length;
    const started = Date.now();
    const record = {scenario: item.id, arm: arm, repeat: repeat, pass: false, detail: "", answer: "", error: null};
    try {
      const throttledBefore = model.throttled;
      record.answer = arm === "network"
        ? await Evaluation.network(model, item.message, item.confirm || Harness.approve)
        : await Evaluation.baseline(model, item.message);
      // The runtime gives each run a time budget. Rate-limit waits can use it up, which
      // says nothing about the network, so such a run counts as refused by the provider.
      if (model.throttled > throttledBefore && /did not finish within/i.test(record.answer)) {
        throw new Error("The model provider kept refusing (the run ran out of time while waiting on rate limits).");
      }
      const graded = item.grade(record.answer);
      record.pass = graded.pass;
      record.detail = graded.detail;
    } catch (error) {
      record.error = String(error.message || error).slice(0, 300);
      record.detail = "run errored";
    }
    record.modelCalls = model.calls.length - before;
    record.toolsCalled = model.calls.slice(before).flatMap((call) => call.tools);
    record.seconds = Math.round((Date.now() - started) / 1000);
    console.log(`${arm.padEnd(8)} ${item.id.padEnd(22)} #${repeat} ${record.pass ? "PASS" : "FAIL"}  ${record.detail}${record.error ? ` (${record.error})` : ""}`);
    return record;
  }

  /**
   * Run every case for one model and write traces/eval-<model>.json.
   */
  static async run() {
    const modelName = Evaluation.option("--model", "");
    const apiKey = process.env.EVAL_API_KEY || "";
    if (!modelName || !apiKey) {
      throw new Error("Give --model <name> and set EVAL_API_KEY.");
    }
    const repeats = Number(Evaluation.option("--repeats", "5"));
    const model = new LiveModel({
      baseUrl: Evaluation.option("--base-url", "https://generativelanguage.googleapis.com/v1beta/openai"),
      model: modelName,
      apiKey: apiKey,
      minGapMs: Number(Evaluation.option("--gap-ms", "4000")),
    });
    await mkdir(Evaluation.TRACES, {recursive: true});
    const file = new URL(`eval-${modelName.replace(/[^a-z0-9.-]+/gi, "_")}.json`, Evaluation.TRACES);
    // A free tier can stop a long run. The file is written after every run, and a rerun
    // keeps the runs it already holds and does only the missing ones. Only a run the
    // provider refused (a rate limit) is run again; any other error stays as a failure.
    let runs = [];
    try {
      runs = JSON.parse(await readFile(file, "utf8")).runs.filter((run) => !/kept refusing/.test(run.error || ""));
    } catch (error) {
      runs = [];
    }
    const todo = [];
    for (let repeat = 1; repeat <= repeats; repeat += 1) {
      for (const item of Scenarios.all()) {
        todo.push(["baseline", item, repeat], ["network", item, repeat]);
      }
      for (const item of Evaluation.guards()) {
        todo.push(["network", item, repeat]);
      }
    }
    for (const [arm, item, repeat] of todo) {
      if (runs.some((run) => run.arm === arm && run.scenario === item.id && run.repeat === repeat)) {
        continue;
      }
      runs.push(await Evaluation.once(model, arm, item, repeat));
      await Evaluation.write(file, modelName, repeats, runs);
    }
    console.log(`Wrote ${file.pathname}`);
  }

  /**
   * Write the trace file.
   *
   * :param file: Where to write.
   * :param modelName: The model.
   * :param repeats: The number of repeats asked for.
   * :param runs: The runs so far.
   */
  static async write(file, modelName, repeats, runs) {
    await writeFile(file, `${JSON.stringify({
      model: modelName,
      ranOn: new Date().toISOString(),
      pinnedToday: TODAY,
      repeats: repeats,
      baselinePrompt: Evaluation.BASELINE_PROMPT,
      scenarios: Scenarios.all().map((item) => ({id: item.id, message: item.message, trap: item.trap})),
      guards: Evaluation.guards().map((item) => ({id: item.id, message: item.message, expect: item.expect})),
      runs: runs,
    }, null, 2)}\n`);
  }

  /**
   * Print a Markdown table of every trace file's pass counts.
   */
  /**
   * Grade the stored answers again with the current graders. No model is called. Each
   * trace records the date, so a changed grader is visible in the file.
   */
  static async regrade() {
    const graders = new Map(Scenarios.all().map((item) => [item.id, item.grade]));
    for (const name of await readdir(Evaluation.TRACES)) {
      if (!/^eval-.*\.json$/.test(name)) {
        continue;
      }
      const file = new URL(name, Evaluation.TRACES);
      const trace = JSON.parse(await readFile(file, "utf8"));
      let changed = 0;
      for (const run of trace.runs) {
        if (run.error || !graders.has(run.scenario)) {
          continue;
        }
        const graded = graders.get(run.scenario)(run.answer);
        if (graded.pass !== run.pass) {
          changed += 1;
        }
        run.pass = graded.pass;
        run.detail = graded.detail;
      }
      trace.regradedOn = new Date().toISOString();
      await writeFile(file, `${JSON.stringify(trace, null, 2)}\n`);
      console.log(`${name}: ${changed} result${changed === 1 ? "" : "s"} changed`);
    }
  }

  static async summary() {
    const lines = ["| Model | Case | Model alone | Section Six network |", "| --- | --- | --- | --- |"];
    for (const name of (await readdir(Evaluation.TRACES)).filter((entry) => /^eval-.*\.json$/.test(entry)).sort()) {
      const trace = JSON.parse(await readFile(new URL(name, Evaluation.TRACES), "utf8"));
      const count = (id, arm) => {
        const runs = trace.runs.filter((run) => run.scenario === id && run.arm === arm);
        return runs.length ? `${runs.filter((run) => run.pass).length} of ${runs.length}` : "not run";
      };
      for (const item of [...trace.scenarios, ...trace.guards]) {
        lines.push(`| ${trace.model} | ${item.id} | ${count(item.id, "baseline")} | ${count(item.id, "network")} |`);
      }
    }
    console.log(lines.join("\n"));
  }
}

if (process.argv.includes("--regrade")) {
  await Evaluation.regrade();
} else if (process.argv.includes("--summary")) {
  await Evaluation.summary();
} else {
  await Evaluation.run();
}
