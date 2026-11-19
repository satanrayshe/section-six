// Writes data/rti-act-sections.json from js/act-text.js, so the quoted text is also
// published as open data that other sites and tools can use without running this page.
// Run from the repository root: node scripts/export-dataset.mjs
import { writeFile } from "node:fs/promises";
import { ActText } from "../js/act-text.js";

/**
 * Build the dataset document.
 *
 * :return: The dataset as plain data.
 */
export function buildDataset() {
  const entries = [];
  for (const id of ActText.ids()) {
    entries.push(ActText.find(id));
  }
  return {
    name: "Right to Information Act, 2005: quoted provisions",
    description: "Word-for-word text of the RTI Act provisions, central RTI Rules 2012 and RTI Online portal rules that Section Six uses, each with its source. Not legal advice.",
    retrieved: "2026-11-19",
    sources: ActText.SOURCES,
    entries: entries,
  };
}

if (process.argv[1] && process.argv[1].endsWith("export-dataset.mjs")) {
  const target = new URL("../data/rti-act-sections.json", import.meta.url);
  await writeFile(target, `${JSON.stringify(buildDataset(), null, 2)}\n`);
  console.log(`Wrote ${target.pathname}`);
}
