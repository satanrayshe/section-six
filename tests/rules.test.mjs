// Checks the RTI rules and the quoted law on their own, with no page and no runtime.
// Every expected date below is worked out by hand from the provision it tests.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActText } from "../js/act-text.js";
import { RtiRules } from "../js/rti-rules.js";
import { buildDataset } from "../scripts/export-dataset.mjs";

// Thursday 19 Nov 2026, 12:00 IST.
RtiRules.clock = () => new Date("2026-11-19T06:30:00Z");

/**
 * Find one step of a computeDates result.
 *
 * :param result: The result.
 * :param key: The step key.
 * :return: The step, or undefined.
 */
function step(result, key) {
  return result.steps.find((item) => item.key === key);
}

test("dates: valid dates, adding days and readable labels", () => {
  assert.equal(RtiRules.isIsoDate("2026-11-19"), true);
  assert.equal(RtiRules.isIsoDate("2026-02-29"), false);
  assert.equal(RtiRules.isIsoDate("2028-02-29"), true);
  assert.equal(RtiRules.isIsoDate("19-11-2026"), false);
  assert.equal(RtiRules.isIsoDate("2004-12-31"), false);
  assert.equal(RtiRules.addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(RtiRules.addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(RtiRules.daysBetween("2026-11-19", "2026-12-19"), 30);
  assert.equal(RtiRules.label("2026-11-19"), "Thu, 19 Nov 2026");
  assert.equal(RtiRules.label("2027-01-11"), "Mon, 11 Jan 2027");
});

test("today is the date in India, not in UTC", () => {
  const saved = RtiRules.clock;
  try {
    // 19:00 UTC on 19 Nov is 00:30 IST on 20 Nov.
    RtiRules.clock = () => new Date("2026-11-19T19:00:00Z");
    assert.equal(RtiRules.todayIso(), "2026-11-20");
    // 18:29 UTC is still 23:59 IST on the 19th.
    RtiRules.clock = () => new Date("2026-11-19T18:29:00Z");
    assert.equal(RtiRules.todayIso(), "2026-11-19");
  } finally {
    RtiRules.clock = saved;
  }
});

test("Section 7(1): reply due 30 days after receipt, 35 through an Assistant PIO, 2 days for life or liberty", () => {
  const plain = RtiRules.computeDates({receivedOn: "2026-10-01"});
  assert.equal(plain.ok, true);
  assert.equal(step(plain, "reply_due").date, "2026-10-31");
  assert.equal(step(plain, "reply_due").section, "7(1)");
  // No reply: the first appeal opens the next day and closes 30 days after the reply period ends.
  assert.equal(step(plain, "appeal_opens").date, "2026-11-01");
  assert.equal(step(plain, "first_appeal_last_day").date, "2026-11-30");
  assert.equal(step(plain, "first_appeal_last_day").daysFromToday, 11);
  const apio = RtiRules.computeDates({receivedOn: "2026-10-01", viaApio: true});
  assert.equal(step(apio, "reply_due").date, "2026-11-05");
  assert.match(step(apio, "reply_due").note, /Section 5\(2\)/);
  const life = RtiRules.computeDates({receivedOn: "2026-11-18", lifeOrLiberty: true});
  assert.equal(step(life, "reply_due").date, "2026-11-20");
  assert.match(step(life, "reply_due").label, /48 hours/);
  const lifeApio = RtiRules.computeDates({receivedOn: "2026-11-18", lifeOrLiberty: true, viaApio: true});
  assert.match(step(lifeApio, "reply_due").note, /check with the office/);
});

test("Section 19(1) and 7(6): appeal window from the reply, and a late reply is free", () => {
  const onTime = RtiRules.computeDates({receivedOn: "2026-09-01", replyReceivedOn: "2026-09-25"});
  assert.equal(step(onTime, "first_appeal_last_day").date, "2026-10-25");
  assert.equal(step(onTime, "reply_received").note, "");
  assert.equal(step(onTime, "appeal_opens"), undefined);
  const late = RtiRules.computeDates({receivedOn: "2026-09-01", replyReceivedOn: "2026-10-15"});
  assert.match(step(late, "reply_received").note, /Section 7\(6\)/);
  assert.equal(step(late, "first_appeal_last_day").date, "2026-11-14");
});

test("Section 19(6) and 19(3): appeal decision due in 30 days (45 at most), second appeal 90 days after", () => {
  const pending = RtiRules.computeDates({receivedOn: "2026-08-01", firstAppealFiledOn: "2026-09-15"});
  assert.equal(step(pending, "first_appeal_decision_due").date, "2026-10-15");
  assert.match(step(pending, "first_appeal_decision_due").note, /Fri, 30 Oct 2026/);
  // No decision: 90 days from the 30-day date.
  assert.equal(step(pending, "second_appeal_last_day").date, "2027-01-13");
  const decided = RtiRules.computeDates({receivedOn: "2026-08-01", firstAppealFiledOn: "2026-09-15", firstAppealDecisionOn: "2026-10-10"});
  assert.equal(step(decided, "second_appeal_last_day").date, "2027-01-08");
});

test("impossible dates are refused with a reason", () => {
  const cases = [
    [{}, "receivedOn"],
    [{receivedOn: "2026-02-30"}, "receivedOn"],
    [{receivedOn: "2026-10-01", replyReceivedOn: "2026-09-30"}, "replyReceivedOn"],
    [{receivedOn: "2026-10-01", firstAppealFiledOn: "2026-09-30"}, "firstAppealFiledOn"],
    [{receivedOn: "2026-10-01", firstAppealDecisionOn: "2026-11-01"}, "firstAppealFiledOn"],
    [{receivedOn: "2026-10-01", firstAppealFiledOn: "2026-11-10", firstAppealDecisionOn: "2026-11-01"}, "firstAppealDecisionOn"],
  ];
  for (const [input, field] of cases) {
    const result = RtiRules.computeDates(input);
    assert.equal(result.ok, false, JSON.stringify(input));
    assert.equal(result.field, field);
    assert.ok(result.reason.length > 10);
  }
});

test("question hints point at the right provision", () => {
  const codes = (text) => RtiRules.checkQuestion(text).hints.map((hint) => hint.code);
  assert.deepEqual(codes("Why is the railway so careless?"), ["why", "no_period"]);
  assert.deepEqual(codes("When will the bridge open?"), ["future_or_opinion", "no_period"]);
  assert.deepEqual(codes("Is it fair that the work stopped in 2026?"), ["future_or_opinion"]);
  assert.deepEqual(codes("The Aadhaar number of the contractor, as held on 1 June 2026."), ["personal_information"]);
  assert.deepEqual(codes("Copies of the letters about [subject] from 1 June 2026."), ["placeholder"]);
  assert.deepEqual(codes("Copies of the inspection reports on the bridge from 1 June 2026 to the date of this application."), []);
  assert.deepEqual(codes("पुल की मरम्मत में देरी क्यों हुई?"), ["why", "no_period"]);
  assert.deepEqual(codes("   "), ["empty"]);
  const long = `Copies of ${"records ".repeat(100)}from 1 June 2026.`;
  assert.deepEqual(codes(long), ["too_long"]);
  assert.equal(RtiRules.checkQuestion("Why?").hints[0].section, "2(j)");
});

test("question hints catch a why, a forecast or an address asked another way", () => {
  const codes = (text) => RtiRules.checkQuestion(text).hints.map((hint) => hint.code);
  // Two questions a live model wrote on its own (traces/, frame_questions, model alone).
  assert.deepEqual(codes("What are the specific reasons for the delay in completing the repair work of the foot overbridge at Sample Town railway station, which has been shut since June 2026?"), ["why"]);
  assert.deepEqual(codes("What is the revised, official timeline and expected date for the reopening of the said foot overbridge for public use?"), ["future_or_opinion", "no_period"]);
  assert.deepEqual(codes("Explain the delay in the repair since June 2026."), ["why"]);
  assert.deepEqual(codes("The name and residential address of the contractor's owner, as held on 1 June 2026."), ["personal_information"]);
  // "from" names a sender as often as a period, so alone it is not a time period.
  assert.deepEqual(codes("Provide copies of all letters received from the contractor."), ["no_period"]);
  // Asking for the records that hold a reason or a planned date is what the Act allows.
  assert.deepEqual(codes("Copies of the file notings that record the reasons for the delay from 1 June 2026 to the date of this application."), []);
  assert.deepEqual(codes("A copy of the work order showing the expected date of completion, as it stood on 1 June 2026."), []);
  // A person may ask for their own records.
  assert.deepEqual(codes("Copies of my own medical board report dated 3 May 2026."), []);
  assert.deepEqual(codes("Medical records of the officer for 2025."), ["personal_information"]);
  assert.deepEqual(codes("The mobile number of our district medical officer, as recorded in 2026."), ["personal_information"]);
  assert.deepEqual(codes("Copies of my medical board report of 2026 and the home address of the officer who signed it."), ["personal_information"]);
  // A number or label in front changes nothing.
  assert.deepEqual(codes("1. Explain the delay in the repair since June 2026."), ["why"]);
  assert.deepEqual(codes("(a) Please explain the delay since June 2026."), ["why"]);
  assert.deepEqual(codes("Q1: Justify the expenditure in 2026."), ["why"]);
  // A range without a year is still a period.
  assert.deepEqual(codes("Copies of the muster rolls from 1 June to 30 September."), []);
  assert.deepEqual(codes("Copies of letters from 01/06/26 to 30/09/26."), []);
  // Records that state a reason, a date or a timeline are records.
  assert.deepEqual(codes("Copies of the work order showing by when the contractor was to finish, dated 2026."), []);
  assert.deepEqual(codes("What is the name of the officer who fixed the timeline in the work order dated 1 June 2026?"), []);
  assert.deepEqual(codes("Copies of the file notings recording what were the reasons for the delay since June 2026."), []);
});

test("RTI Online's box: refused characters and counts", () => {
  assert.deepEqual(RtiRules.portalBadCharacters("Rs. 10; ₹ 'copy' (A-3) 50% & more?"), [";", "₹", "'"]);
  assert.deepEqual(RtiRules.portalBadCharacters("1. Copies, from 1/6/2026: all @ office_a \\ b"), []);
  assert.equal(RtiRules.countWords("  one two\nthree  "), 3);
  assert.equal(RtiRules.countWords(""), 0);
});

test("fee and where to file follow the central Rules and RTI Online", () => {
  assert.match(RtiRules.feeText("central", false), /Rs 10 application fee \(central RTI Rules 2012, rule 3\)/);
  assert.match(RtiRules.feeText("central", true), /No fee: below the poverty line\. Attach a copy of the BPL certificate/);
  assert.match(RtiRules.feeText("state", false), /Set by your State's RTI rules/);
  assert.match(RtiRules.whereToFile("central"), /https:\/\/rtionline\.gov\.in/);
  assert.match(RtiRules.whereToFile("state"), /including the Government of NCT of Delhi/);
});

test("the application: rule 3 word count leaves out both addresses, and options add their lines", () => {
  const draft = {
    authorityLevel: "central",
    authorityName: "Ministry of Railways",
    authorityAddress: "",
    applicantName: "Sample Applicant",
    applicantAddress: "",
    email: "",
    phone: "",
    language: "en",
    bpl: false,
    lifeOrLiberty: false,
    questions: ["Copies of the inspection reports on the bridge from 1 June 2026.", "  ", "A copy of the work order, as on 1 June 2026."],
  };
  const bare = RtiRules.buildApplication(draft, "2026-11-19");
  const addressed = RtiRules.buildApplication({...draft, authorityAddress: "Office of the PIO, Sample Division, Sample City", applicantAddress: "12 Sample Street, Sample Town 000000"}, "2026-11-19");
  // The placeholder "[address]" in the bare draft is one word; the real addresses count zero.
  assert.equal(addressed.words, bare.words - 1);
  assert.match(bare.text, /Information sought:\n1\. Copies of the inspection reports on the bridge from 1 June 2026\.\n2\. A copy of the work order, as on 1 June 2026\.\n/);
  assert.match(bare.text, /Fee: Rs 10 application fee enclosed \/ paid online\./);
  assert.doesNotMatch(bare.text, /48 hours/);
  const options = RtiRules.buildApplication({...draft, bpl: true, lifeOrLiberty: true}, "2026-11-19").text;
  assert.match(options, /within 48 hours of receipt, as the proviso to Section 7\(1\) requires/);
  assert.match(options, /I am below the poverty line\. A copy of my BPL certificate is attached/);
  const state = RtiRules.buildApplication({...draft, authorityLevel: "state"}, "2026-11-19").text;
  assert.match(state, /^To\nThe State Public Information Officer\n/);
  assert.match(state, /as prescribed by the State's RTI rules/);
  const hindi = RtiRules.buildApplication({...draft, language: "hi"}, "2026-11-19").text;
  assert.match(hindi, /सूचना का अधिकार अधिनियम, 2005 की धारा 6\(1\)/);
  assert.match(hindi, /मैं भारत का नागरिक हूँ।/);
});

test("the quoted law: unique ids, a known source, and the key words of each provision", () => {
  const ids = ActText.ids();
  assert.equal(new Set(ids).size, ids.length);
  for (const entry of ActText.ENTRIES) {
    assert.ok(ActText.SOURCES[entry.source], `${entry.id} has no source.`);
    assert.ok(entry.text.length > 40, `${entry.id} has no text.`);
    assert.ok(!/TODO|\[\.\.\.\]/.test(entry.text));
  }
  const text = (id) => ActText.find(id).text;
  assert.match(text("6(1)"), /in English or Hindi or in the official language of the area/);
  assert.match(text("6(2)"), /shall not be required to give any reason/);
  assert.match(text("7(1)"), /within thirty days of the receipt of the request/);
  assert.match(text("7(1)"), /within forty-eight hours of the receipt of the request/);
  assert.match(text("7(5)"), /no such fee shall be charged from the persons who are of below poverty line/);
  assert.match(text("8(1)"), /\(j\) information which relates to personal information;$/);
  assert.match(ActText.find("8(1)").note, /with effect from 13-11-2025/);
  assert.match(text("19(1)"), /within thirty days from the expiry of such period or from the receipt of such a decision/);
  assert.match(text("19(3)"), /within ninety days from the date on which the decision should have been made or was actually received/);
  assert.match(text("19(6)"), /not exceeding a total of forty-five days/);
  assert.match(text("Rule 3"), /fee of rupees ten and shall ordinarily not contain more than five hundred words/);
  assert.match(text("Rule 5"), /below poverty line provided a copy of the certificate/);
  assert.match(text("RTI Online"), /confined to 3000 characters only/);
  assert.equal(ActText.find("99"), null);
});

test("the published dataset matches the quoted law", async () => {
  const published = JSON.parse(await readFile(new URL("../data/rti-act-sections.json", import.meta.url), "utf8"));
  assert.deepEqual(published, JSON.parse(JSON.stringify(buildDataset())), "Run node scripts/export-dataset.mjs to update data/rti-act-sections.json.");
});
