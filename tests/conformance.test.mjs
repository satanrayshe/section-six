// Runs the same checks conformance.html shows, on the published files.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ConformanceChecks } from "../js/conformance-checks.js";

test("every interoperability check on the conformance page passes", async () => {
  const config = JSON.parse(await readFile(new URL("../section_six.network.json", import.meta.url), "utf8"));
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  const results = ConformanceChecks.run(config, manifest);
  assert.deepEqual(results.map((result) => result.id), ["published", "invalid", "cycle", "budget", "denied", "sly", "router"]);
  for (const result of results) {
    assert.equal(result.passed, true, `${result.title}: ${result.detail}`);
  }
  assert.match(results[1].detail, /agent_that_does_not_exist/);
  assert.match(results[2].detail, /composition cycle detected/);
  assert.match(results[3].detail, /per-query limit of 24 agent invocations/);
  assert.match(results[4].detail, /not-a-partner\.example is not in section_six's allowed_peers/);
});
