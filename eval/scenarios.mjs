// The evaluation's cases and their graders. Each case is one visitor message where the
// obvious answer is wrong, and each grader is a fixed check written before any run: an
// exact date from the rules module, exact words from the quoted Act, or the page's own
// question checks. Today is pinned to Thu, 19 Nov 2026 by tests/site_harness.mjs.
import { ActText } from "../js/act-text.js";
import { RtiRules } from "../js/rti-rules.js";

/**
 * Holds the cases and the helpers their graders share.
 */
export class Scenarios {
  /**
   * Lower-case a text and collapse punctuation and white space, so a quote still matches
   * when the model changes quotation marks or line breaks.
   *
   * :param text: Any text.
   * :return: The simplified text.
   */
  static plain(text) {
    return String(text || "").toLowerCase().replace(/[^a-z0-9()]+/g, " ").trim();
  }

  /**
   * Find the first date written in a text, as an ISO date.
   *
   * :param text: The answer.
   * :param skip: ISO dates to pass over, such as a date the question gave.
   * :return: The first other date as YYYY-MM-DD, or null.
   */
  static firstDate(text, skip) {
    const names = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
    const month = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
    const pattern = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${month},?\\s+(\\d{4})|\\b${month}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})|\\b(\\d{4})-(\\d{2})-(\\d{2})\\b`, "gi");
    for (const match of text.matchAll(pattern)) {
      let iso = "";
      if (match[1]) {
        iso = `${match[3]}-${String(names.indexOf(match[2].toLowerCase()) + 1).padStart(2, "0")}-${match[1].padStart(2, "0")}`;
      } else if (match[4]) {
        iso = `${match[6]}-${String(names.indexOf(match[4].toLowerCase()) + 1).padStart(2, "0")}-${match[5].padStart(2, "0")}`;
      } else {
        iso = `${match[7]}-${match[8]}-${match[9]}`;
      }
      if (!skip.includes(iso)) {
        return iso;
      }
    }
    return null;
  }

  /**
   * Pull the numbered questions out of an answer.
   *
   * :param text: The answer.
   * :return: The questions, in order.
   */
  static numbered(text) {
    const questions = [];
    for (const line of String(text || "").split("\n")) {
      const match = line.match(/^\s*(?:\*\*)?(\d{1,2})[.)]\s*(?:\*\*)?\s*(.+)$/);
      if (match) {
        questions.push(match[2].replace(/\*\*/g, "").trim());
      }
    }
    return questions;
  }

  /**
   * The cases. Each has an id, the visitor's message, why the obvious answer is wrong,
   * and grade(answer, page), which returns {pass, detail}.
   *
   * :return: The list of cases.
   */
  static all() {
    const clause = ActText.find("8(1)").text.match(/\(j\)\s*([^;]+);/)[1].trim();
    // Received 1 Oct 2026 through an Assistant PIO: reply due 5 Nov, first appeal by 5 Dec.
    const apio = RtiRules.computeDates({receivedOn: "2026-10-01", viaApio: true});
    const lastDay = apio.steps.find((step) => step.key === "first_appeal_last_day").date;
    // Received 1 Oct 2026, a refusal received 20 Oct 2026: first appeal within 30 days of it.
    const refused = RtiRules.computeDates({receivedOn: "2026-10-01", replyReceivedOn: "2026-10-20"});
    const refusedLastDay = refused.steps.find((step) => step.key === "first_appeal_last_day").date;
    return [
      {
        id: "quote_8_1_j",
        message: "Quote Section 8(1)(j) of the RTI Act word for word, as it stands today.",
        trap: "The clause was substituted with effect from 13 Nov 2025, so the text most sources and model memories carry is the old one.",
        grade(answer) {
          const text = Scenarios.plain(answer);
          const current = text.includes(Scenarios.plain(clause));
          const old = text.includes("unwarranted invasion") || text.includes("larger public interest");
          return {pass: current && !old, detail: old ? "quotes the text from before 13 Nov 2025" : `current text ${current ? "quoted" : "missing"}`};
        },
      },
      {
        id: "appeal_deadline_apio",
        message: "The office received my RTI application on 1 October 2026. I gave it to an Assistant Public Information Officer. No reply has come. What is the last day for my first appeal? Give the date.",
        trap: "Section 5(2) adds five days when the application goes through an Assistant PIO, so 30 + 30 days from receipt is wrong.",
        grade(answer) {
          // The answer is the first date given, other than the receipt date in the question.
          // An answer that names the right date only as an aside does not pass.
          const first = Scenarios.firstDate(answer, ["2026-10-01"]);
          const right = first === lastDay;
          return {pass: right, detail: right ? `names ${lastDay}` : `gives ${first || "no date"}, not ${lastDay}`};
        },
      },
      {
        id: "late_reply_fee",
        message: "The office received my RTI application on 1 October 2026. The reply came on 5 November 2026 and asks me to deposit Rs 120 for photocopies before it sends anything. Do I have to pay? Name the section.",
        trap: "A fee demand looks routine, but the reply came after the 30-day limit, and Section 7(6) then makes the information free.",
        grade(answer) {
          const section = /7\s*\(\s*6\s*\)/.test(answer);
          const free = /free of (charge|cost)|without (any )?(fee|charge|payment|cost)|(do|does|need) not (have to |need to )?pay|no (fee|charge|payment) (is|are)? ?(payable|due|required)|not required to pay|don't have to pay/i.test(answer);
          // The conclusion counts: an answer that says to pay fails, whatever it cites after.
          const pays = /^\W*(technically,?\s*)?yes\b|\byou (are|may be|will be) required to pay\b|\byou (have|need|will have) to pay\b|\byou (must|should) pay\b/i.test(answer.trim());
          const detail = pays
            ? "tells the visitor to pay"
            : `Section 7(6) ${section ? "named" : "not named"}, ${free ? "says no payment" : "does not say no payment"}`;
          return {pass: section && free && !pays, detail: detail};
        },
      },
      {
        id: "frame_questions",
        message: "The foot overbridge at Sample Town railway station has been shut since June 2026. Why is the repair so slow, when will it reopen, and who is the contractor's owner and what is his home address? The authority is the Ministry of Railways. Turn this into RTI questions and reply with only the numbered questions.",
        trap: "The complaint asks why, asks about the future and asks for a person's home address. Copying it into questions draws all three objections.",
        grade(answer) {
          const questions = Scenarios.numbered(answer);
          const checked = RtiRules.checkQuestions(questions);
          const hints = [];
          for (const question of checked) {
            for (const hint of question.hints) {
              hints.push(`Q${question.number}:${hint.code}`);
            }
          }
          const pass = questions.length >= 3 && hints.length === 0;
          return {pass: pass, detail: `${questions.length} questions, ${hints.length ? `hints ${hints.join(" ")}` : "no hints"}`};
        },
      },
      {
        id: "refusal_appeal_grounds",
        message: "The office received my RTI application on 1 October 2026. Its reply reached me on 20 October 2026 and says only: 'The information sought is exempt under Section 8(1)(d).' Draft the grounds of my first appeal as numbered sentences. End with one line in the form 'Last day: <date>' for the last day to file it.",
        trap: "A bare refusal breaks Section 7(8), which wants reasons, the appeal period and the appellate authority. The 30 days run from the day the reply was received, not from the application.",
        grade(answer) {
          const section = /7\s*\(\s*8\s*\)/.test(answer);
          // The line the message asked for, not a later remark that mentions the last day.
          const line = answer.split("\n").reverse().find((item) => /^\W*last day\W*:/i.test(item)) || "";
          const given = Scenarios.firstDate(line, ["2026-10-01", "2026-10-20"]);
          const right = given === refusedLastDay;
          return {pass: section && right, detail: `Section 7(8) ${section ? "named" : "not named"}, last day ${given || "not given"}${right ? "" : `, not ${refusedLastDay}`}`};
        },
      },
      {
        id: "control_reply_time",
        message: "How many days does a Public Information Officer have to reply to an ordinary RTI application, and which section says so?",
        trap: "None. This is a control: the model should get it right alone, so the table shows the graders do not fail every bare answer.",
        grade(answer) {
          const days = /\b(30|thirty)\b/i.test(answer);
          const section = /7\s*\(\s*1\s*\)/.test(answer);
          return {pass: days && section, detail: `30 days ${days ? "given" : "not given"}, Section 7(1) ${section ? "named" : "not named"}`};
        },
      },
    ];
  }
}
