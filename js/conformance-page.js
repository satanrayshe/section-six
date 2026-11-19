// Fills conformance.html: loads this site's published network and manifest the way any
// caller would, runs the runtime's guards on them and shows each result.
import { ConformanceChecks } from "./conformance-checks.js";

/**
 * Draws the checks table on the conformance page.
 */
class ConformancePage {
  /**
   * Fetch the public files, run the checks and draw one row per check.
   */
  static async start() {
    const body = document.getElementById("checks-body");
    const status = document.getElementById("checks-status");
    try {
      const [config, manifest] = await Promise.all([
        fetch("section_six.network.json", {cache: "no-store"}).then(ConformancePage.json),
        fetch("agent-manifest.json", {cache: "no-store"}).then(ConformancePage.json),
      ]);
      const results = ConformanceChecks.run(config, manifest);
      body.replaceChildren();
      let passed = 0;
      for (const result of results) {
        const row = document.createElement("tr");
        const verdict = document.createElement("td");
        verdict.textContent = result.passed ? "Pass" : "Fail";
        verdict.className = result.passed ? "pass" : "fail";
        const title = document.createElement("th");
        title.scope = "row";
        title.textContent = result.title;
        const detail = document.createElement("td");
        detail.textContent = result.detail;
        row.append(verdict, title, detail);
        body.append(row);
        passed += result.passed ? 1 : 0;
      }
      status.textContent = `${passed} of ${results.length} checks passed, run just now in this browser with the runtime this site ships.`;
    } catch (error) {
      status.textContent = `The checks could not run: ${error.message}`;
    }
  }

  /**
   * Read a fetch response as JSON, or throw with its status.
   *
   * :param response: The fetch response.
   * :return: The parsed body.
   */
  static json(response) {
    if (!response.ok) {
      throw new Error(`${response.url} answered ${response.status}`);
    }
    return response.json();
  }
}

await ConformancePage.start();
