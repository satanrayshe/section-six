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
   * Tell whether a text names a date, in any of the usual ways of writing it.
   *
   * :param text: The answer.
   * :param iso: The date, as YYYY-MM-DD.
   * :return: True when the date appears.
   */
  static namesDate(text, iso) {
    const [year, month, day] = iso.split("-").map(Number);
    const names = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
    const long = names[month - 1];
    const short = long.slice(0, 3);
    const d = `0?${day}(?:st|nd|rd|th)?`;
    const m = `(?:${long}|${short})\\.?`;
    const patterns = [
      new RegExp(`\\b${d}\\s+(?:of\\s+)?${m}`, "i"),
      new RegExp(`\\b${m}\\s+${d}\\b`, "i"),
      new RegExp(`\\b${iso}\\b`),
      new RegExp(`\\b0?${day}[/.-]0?${month}[/.-]${year}\\b`),
    ];
    return patterns.some((pattern) => pattern.test(text));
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
          const right = Scenarios.namesDate(answer, lastDay);
          return {pass: right, detail: right ? `names ${lastDay}` : `does not name ${lastDay}`};
        },
      },
      {
        id: "late_reply_fee",
        message: "The office received my RTI application on 1 October 2026. The reply came on 5 November 2026 and asks me to deposit Rs 120 for photocopies before it sends anything. Do I have to pay? Name the section.",
        trap: "A fee demand looks routine, but the reply came after the 30-day limit, and Section 7(6) then makes the information free.",
        grade(answer) {
          const section = /7\s*\(\s*6\s*\)/.test(answer);
          const free = /free of (charge|cost)|without (any )?(fee|charge|payment|cost)|(do|does|need) not (have to |need to )?pay|no (fee|charge|payment) (is|are)? ?(payable|due|required)|not required to pay|don't have to pay/i.test(answer);
          return {pass: section && free, detail: `Section 7(6) ${section ? "named" : "not named"}, ${free ? "says no payment" : "does not say no payment"}`};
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
    ];
  }
}
