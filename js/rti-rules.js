// The RTI rules this site applies, as plain functions with no page or DOM access, so the
// page, the agents' tools and the bridge that other sites call all share one copy.
// Every rule names the provision it comes from (see act-text.js for the quoted text).
// The question hints are hints: simple word checks that point at a provision. They are
// not legal rulings.

/**
 * Dates, counts, question hints and the two documents (application and first appeal).
 */
export class RtiRules {
  /**
   * Rule 3 of the central RTI Rules, 2012: an application should ordinarily not be more
   * than five hundred words, excluding the two addresses.
   */
  static WORD_LIMIT = 500;

  /**
   * RTI Online: the text box for the request takes at most 3000 characters.
   */
  static PORTAL_CHAR_LIMIT = 3000;

  /**
   * RTI Online: the only characters its request text box accepts, besides letters,
   * digits and white space.
   */
  static PORTAL_SPECIALS = ",.-_()/@:&?\\%";

  /**
   * A question longer than this many words gets a hint to split it.
   */
  static LONG_QUESTION_WORDS = 100;

  /**
   * IST is 5 hours 30 minutes ahead of UTC, with no daylight saving.
   */
  static IST_OFFSET_MINUTES = 330;

  static WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  static MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /**
   * The clock. Tests replace it to pin today's date.
   *
   * :return: The current time.
   */
  static clock() {
    return new Date();
  }

  /**
   * Today's date in India, read from the clock each time.
   *
   * :return: The date as YYYY-MM-DD.
   */
  static todayIso() {
    const shifted = new Date(RtiRules.clock().getTime() + RtiRules.IST_OFFSET_MINUTES * 60000);
    return shifted.toISOString().slice(0, 10);
  }

  /**
   * Check that a string is a real calendar date in YYYY-MM-DD form.
   *
   * :param value: The string to check.
   * :return: True when it is a valid date between 2005 and 2100.
   */
  static isIsoDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }
    const [year, month, day] = value.split("-").map(Number);
    if (year < 2005 || year > 2100) {
      return false;
    }
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  }

  /**
   * Add whole days to a date.
   *
   * :param iso: A date as YYYY-MM-DD.
   * :param days: The number of days to add; may be negative.
   * :return: The new date as YYYY-MM-DD.
   */
  static addDays(iso, days) {
    const [year, month, day] = iso.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day + days));
    return date.toISOString().slice(0, 10);
  }

  /**
   * Count the days from one date to another.
   *
   * :param fromIso: The first date.
   * :param toIso: The second date.
   * :return: toIso minus fromIso, in days.
   */
  static daysBetween(fromIso, toIso) {
    const from = Date.parse(`${fromIso}T00:00:00Z`);
    const to = Date.parse(`${toIso}T00:00:00Z`);
    return Math.round((to - from) / 86400000);
  }

  /**
   * Write a date for people, with its weekday.
   *
   * :param iso: A date as YYYY-MM-DD.
   * :return: Such as "Thu, 19 Nov 2026".
   */
  static label(iso) {
    const [year, month, day] = iso.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return `${RtiRules.WEEKDAYS[date.getUTCDay()]}, ${day} ${RtiRules.MONTHS[month - 1]} ${year}`;
  }

  /**
   * Count words the way a reader would: runs of characters between white space.
   *
   * :param text: Any text.
   * :return: The number of words.
   */
  static countWords(text) {
    const trimmed = String(text || "").trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }

  /**
   * List the characters RTI Online's request box would not accept.
   *
   * :param text: The request text.
   * :return: Each refused character once, in the order they first appear.
   */
  static portalBadCharacters(text) {
    const bad = [];
    for (const character of String(text || "")) {
      const plain = /[A-Za-z0-9\s]/.test(character) || RtiRules.PORTAL_SPECIALS.includes(character);
      if (!plain && !bad.includes(character)) {
        bad.push(character);
      }
    }
    return bad;
  }

  /**
   * Check one question for the usual reasons an answer comes back empty.
   *
   * :param text: The question.
   * :return: Its word count and a list of hints, each with a code, a message and the
   *   provision it points to.
   */
  static checkQuestion(text) {
    const value = String(text || "").trim();
    const hints = [];
    if (!value) {
      hints.push({
        code: "empty",
        message: "This question is empty.",
        section: "6(1)",
      });
      return {words: 0, hints: hints};
    }
    // The question without a leading number or label, such as "1." or "(a)".
    const body = value.replace(/^\W*((q\s*)?\d{1,2}|[a-z])\s*[.):]\s*/i, "").replace(/^\W+/, "");
    // "Why", or the same thing asked as "explain" or "what are the reasons". Those forms
    // count only at the start: a request for the records that hold the reasons is fine.
    if (/\bwhy\b/i.test(value) || /^((please|kindly)\s+)?(explain|justify|clarify)\b|^what (is|are|was|were) the (\w+ ){0,2}reasons?\b/i.test(body) || value.includes("क्यों")) {
      hints.push({
        code: "why",
        message: "This asks the officer to explain why. The Act gives a right to information held by the public authority (Section 2(j)). Ask for the records that would show the reason, such as file notings, orders or letters.",
        section: "2(j)",
      });
    }
    // A forecast asked as "by when" or "what is the expected date" counts only at the start,
    // so a copy of the work order "showing the expected date" is not flagged.
    if (/\b(when will|will you|will the|should|would you|do you think|is it (fair|right|legal|justified|proper))\b/i.test(value)
      || /^by when\b|^what (is|are) the (\w+,? ){0,4}(expected|likely|probable)\b|^what (is|are) the (\w+,? ){0,3}timeline\b/i.test(body)) {
      hints.push({
        code: "future_or_opinion",
        message: "This asks about the future or for an opinion. Ask for records that exist now, such as the completion date written in a work order or contract.",
        section: "2(f)",
      });
    }
    // A person may ask for their own records, so "my medical report" is not flagged. Only
    // that mention is set aside: anything else personal in the question still counts.
    const personal = "(aadhaar|aadhar|pan card|pan number|bank account|medical|home address|residential address|mobile number|phone number|salary slip|income tax return|caste certificate|date of birth)";
    const others = value.replace(new RegExp(`\\b(my|our)\\s+(own\\s+)?${personal}\\b`, "gi"), "");
    if (new RegExp(`\\b${personal}\\b`, "i").test(others)) {
      hints.push({
        code: "personal_information",
        message: "This may ask for a person's personal information. Section 8(1)(j), as substituted with effect from 13 Nov 2025, exempts information which relates to personal information.",
        section: "8(1)",
      });
    }
    if (/\[[^\]]*\]/.test(value)) {
      hints.push({
        code: "placeholder",
        message: "Fill in the parts in square brackets.",
        section: "6(1)",
      });
    }
    const hasPeriod = /\b(19|20)\d{2}\b/.test(value)
      || /\b(between|since|period|till|until|to date|dated|last \w+ (days|months|years))\b/i.test(value)
      // "from" names a sender as often as a period, so it counts only with a date or an end.
      || /\bfrom\s+\d|\bfrom\b[^.]{0,40}\b(to|onwards)\b/i.test(value);
    if (!hasPeriod) {
      hints.push({
        code: "no_period",
        message: "Add a time period, such as \"from 1 June 2026 to the date of this application\", so the officer knows which records to search.",
        section: "6(1)",
      });
    }
    const words = RtiRules.countWords(value);
    if (words > RtiRules.LONG_QUESTION_WORDS) {
      hints.push({
        code: "too_long",
        message: `This question has ${words} words. Split it into shorter questions.`,
        section: "Rule 3",
      });
    }
    return {words: words, hints: hints};
  }

  /**
   * Check a list of questions.
   *
   * :param questions: The questions.
   * :return: One entry per question: its number, text, word count and hints.
   */
  static checkQuestions(questions) {
    const checked = [];
    questions.forEach((text, index) => {
      const result = RtiRules.checkQuestion(text);
      checked.push({
        number: index + 1,
        text: String(text || "").trim(),
        words: result.words,
        hints: result.hints,
      });
    });
    return checked;
  }

  /**
   * Work out the deadlines from the date the public authority received the request.
   *
   * :param input: receivedOn (required), viaApio, lifeOrLiberty, replyReceivedOn,
   *   firstAppealFiledOn and firstAppealDecisionOn. Dates are YYYY-MM-DD.
   * :return: {ok: true, today, steps} or {ok: false, reason, field}. Each step has a key,
   *   a label, the date, its readable form, the days from today, the provision and a note.
   */
  static computeDates(input) {
    const args = input || {};
    const dateFields = ["receivedOn", "replyReceivedOn", "firstAppealFiledOn", "firstAppealDecisionOn"];
    if (!args.receivedOn) {
      return {ok: false, reason: "Give the date the public authority received the application.", field: "receivedOn"};
    }
    for (const field of dateFields) {
      if (args[field] && !RtiRules.isIsoDate(args[field])) {
        return {ok: false, reason: `${field} must be a real date written as YYYY-MM-DD, between 2005 and 2100.`, field: field};
      }
    }
    if (args.replyReceivedOn && args.replyReceivedOn < args.receivedOn) {
      return {ok: false, reason: "The reply date is before the date the application was received.", field: "replyReceivedOn"};
    }
    if (args.firstAppealFiledOn && args.firstAppealFiledOn < args.receivedOn) {
      return {ok: false, reason: "The first appeal date is before the date the application was received.", field: "firstAppealFiledOn"};
    }
    if (args.firstAppealDecisionOn && !args.firstAppealFiledOn) {
      return {ok: false, reason: "Give the date the first appeal was filed as well as the date of its decision.", field: "firstAppealFiledOn"};
    }
    if (args.firstAppealDecisionOn && args.firstAppealDecisionOn < args.firstAppealFiledOn) {
      return {ok: false, reason: "The first appeal decision date is before the date the appeal was filed.", field: "firstAppealDecisionOn"};
    }
    const today = RtiRules.todayIso();
    const steps = [];
    const add = (key, label, iso, section, note) => {
      steps.push({
        key: key,
        label: label,
        date: iso,
        dateLabel: RtiRules.label(iso),
        daysFromToday: RtiRules.daysBetween(today, iso),
        section: section,
        note: note || "",
      });
    };
    add("received", "Application received by the public authority", args.receivedOn, "6(1)", "");

    let replyDue = null;
    if (args.lifeOrLiberty) {
      replyDue = RtiRules.addDays(args.receivedOn, 2);
      const apio = args.viaApio
        ? " The Act also adds five days when the application goes through an Assistant PIO (Section 5(2)); check with the office how it applies to the 48-hour limit."
        : "";
      add("reply_due", "Reply due (life or liberty: within 48 hours of receipt)", replyDue, "7(1)", `Shown as the second day after receipt.${apio}`);
    } else {
      replyDue = RtiRules.addDays(args.receivedOn, args.viaApio ? 35 : 30);
      const note = args.viaApio
        ? "30 days, plus 5 days because it was given to an Assistant PIO (Section 5(2))."
        : "30 days from receipt. If there is no decision by then, the request counts as refused (Section 7(2)).";
      add("reply_due", "Reply due from the Public Information Officer", replyDue, "7(1)", note);
    }

    let appealBase = replyDue;
    if (args.replyReceivedOn) {
      const late = args.replyReceivedOn > replyDue;
      add("reply_received", "Reply received", args.replyReceivedOn, "7(1)", late
        ? "The reply came after the time limit. Section 7(6) says the information is then given free of charge."
        : "");
      appealBase = args.replyReceivedOn;
    } else {
      add("appeal_opens", "First appeal possible from (if no reply by then)", RtiRules.addDays(replyDue, 1), "19(1)", "No decision within the time limit is a ground for first appeal.");
    }
    add("first_appeal_last_day", "Last day for the first appeal", RtiRules.addDays(appealBase, 30), "19(1)", "30 days from the reply, or from the end of the reply period. The appellate officer may admit a late appeal for sufficient cause.");

    if (args.firstAppealFiledOn) {
      add("first_appeal_filed", "First appeal filed", args.firstAppealFiledOn, "19(1)", "");
      const decisionDue = RtiRules.addDays(args.firstAppealFiledOn, 30);
      add("first_appeal_decision_due", "First appeal decision due", decisionDue, "19(6)", `30 days from receipt of the appeal; at most 45 days (${RtiRules.label(RtiRules.addDays(args.firstAppealFiledOn, 45))}) with reasons recorded in writing.`);
      if (args.firstAppealDecisionOn) {
        add("first_appeal_decided", "First appeal decision received", args.firstAppealDecisionOn, "19(6)", "");
        add("second_appeal_last_day", "Last day for the second appeal to the Information Commission", RtiRules.addDays(args.firstAppealDecisionOn, 90), "19(3)", "90 days from the date the decision was received. The Commission may admit a late appeal for sufficient cause.");
      } else {
        add("second_appeal_last_day", "Last day for the second appeal, if no decision comes", RtiRules.addDays(decisionDue, 90), "19(3)", "90 days from the date the decision should have been made, counted from the 30-day date, which is the earlier and safer date.");
      }
    }
    return {ok: true, today: today, todayLabel: RtiRules.label(today), steps: steps};
  }

  /**
   * Say what fee applies.
   *
   * :param level: "central" or "state".
   * :param bpl: True when the applicant is below the poverty line.
   * :return: A plain sentence with the provision it comes from.
   */
  static feeText(level, bpl) {
    if (level === "state") {
      return bpl
        ? "No fee for a person below the poverty line, as the State Government determines (proviso to Section 7(5)). Check what proof your State asks for."
        : "Set by your State's RTI rules. This site does not list State fees.";
    }
    return bpl
      ? "No fee: below the poverty line. Attach a copy of the BPL certificate (Section 7(5), central RTI Rules 2012, rule 5)."
      : "Rs 10 application fee (central RTI Rules 2012, rule 3).";
  }

  /**
   * Say where to file.
   *
   * :param level: "central" or "state".
   * :return: A plain sentence.
   */
  static whereToFile(level) {
    if (level === "state") {
      return "Do not use rtionline.gov.in: it returns applications to State authorities, including the Government of NCT of Delhi, without refund. Use your State's RTI portal if it has one, or send the application by post to the State PIO.";
    }
    return "File online at https://rtionline.gov.in (central public authorities only), or send it by post to the Central PIO.";
  }

  /**
   * The headings of the two documents, in English and Hindi (Section 6(1) allows either).
   */
  static WORDS = {
    en: {
      to: "To",
      pio: {central: "The Central Public Information Officer", state: "The State Public Information Officer"},
      faa: "The First Appellate Authority",
      subject: "Subject: Request for information under Section 6(1) of the Right to Information Act, 2005",
      appealSubject: "Subject: First appeal under Section 19(1) of the Right to Information Act, 2005",
      name: "Name of the applicant",
      appellant: "Name of the appellant",
      address: "Address for correspondence",
      email: "Email",
      phone: "Phone",
      sought: "Information sought",
      life: "This information concerns the life or liberty of a person. Please provide it within 48 hours of receipt, as the proviso to Section 7(1) requires.",
      fee: "Fee",
      bpl: "I am below the poverty line. A copy of my BPL certificate is attached, so no fee is payable (proviso to Section 7(5)).",
      paid: "Rs 10 application fee enclosed / paid online.",
      stateFee: "Application fee as prescribed by the State's RTI rules, enclosed / paid.",
      form: "Please provide certified copies of the documents asked for (Section 2(j)(ii)), by post or email.",
      citizen: "I am a citizen of India.",
      place: "Place",
      date: "Date",
      signature: "Signature of the applicant",
      appealSignature: "Signature of the appellant",
    },
    hi: {
      to: "सेवा में",
      pio: {central: "केन्द्रीय लोक सूचना अधिकारी", state: "राज्य लोक सूचना अधिकारी"},
      faa: "प्रथम अपील अधिकारी",
      subject: "विषय: सूचना का अधिकार अधिनियम, 2005 की धारा 6(1) के अंतर्गत सूचना हेतु आवेदन",
      appealSubject: "विषय: सूचना का अधिकार अधिनियम, 2005 की धारा 19(1) के अंतर्गत प्रथम अपील",
      name: "आवेदक का नाम",
      appellant: "अपीलकर्ता का नाम",
      address: "पत्राचार का पता",
      email: "ईमेल",
      phone: "फ़ोन",
      sought: "मांगी गई सूचना",
      life: "यह सूचना किसी व्यक्ति के जीवन या स्वतंत्रता से संबंधित है। धारा 7(1) के परंतुक के अनुसार कृपया इसे प्राप्ति के 48 घंटे के भीतर दें।",
      fee: "शुल्क",
      bpl: "मैं गरीबी रेखा से नीचे (बीपीएल) हूँ। बीपीएल प्रमाणपत्र की प्रति संलग्न है, इसलिए कोई शुल्क देय नहीं है (धारा 7(5) का परंतुक)।",
      paid: "10 रुपये आवेदन शुल्क संलग्न / ऑनलाइन जमा।",
      stateFee: "राज्य के सूचना का अधिकार नियमों के अनुसार आवेदन शुल्क संलग्न / जमा।",
      form: "कृपया मांगे गए दस्तावेज़ों की प्रमाणित प्रतियाँ (धारा 2(j)(ii)) डाक या ईमेल से दें।",
      citizen: "मैं भारत का नागरिक हूँ।",
      place: "स्थान",
      date: "दिनांक",
      signature: "आवेदक के हस्ताक्षर",
      appealSignature: "अपीलकर्ता के हस्ताक्षर",
    },
  };

  /**
   * Number the questions for the "information sought" part. This is also the text that
   * goes in RTI Online's request box.
   *
   * :param questions: The questions.
   * :return: One numbered question per line.
   */
  static numberedQuestions(questions) {
    const lines = [];
    let number = 0;
    for (const question of questions) {
      const text = String(question || "").trim();
      if (text) {
        number += 1;
        lines.push(`${number}. ${text}`);
      }
    }
    return lines.join("\n");
  }

  /**
   * Write the application from the draft.
   *
   * :param draft: The application part of the page state.
   * :param today: The date to print, as YYYY-MM-DD.
   * :return: {text, words}: the full text, and the words rule 3 counts (everything but
   *   the two addresses).
   */
  static buildApplication(draft, today) {
    const words = RtiRules.WORDS[draft.language === "hi" ? "hi" : "en"];
    const level = draft.authorityLevel === "state" ? "state" : "central";
    const head = [words.to, words.pio[level], draft.authorityName || "[public authority]"];
    const authorityAddress = String(draft.authorityAddress || "").trim();
    const body = [
      "",
      words.subject,
      "",
      `1. ${words.name}: ${draft.applicantName || "[name]"}`,
    ];
    const applicantAddress = String(draft.applicantAddress || "").trim();
    const contact = [];
    if (draft.email) {
      contact.push(`${words.email}: ${draft.email}`);
    }
    if (draft.phone) {
      contact.push(`${words.phone}: ${draft.phone}`);
    }
    const rest = [
      "",
      `${words.sought}:`,
      RtiRules.numberedQuestions(draft.questions || []) || "[questions]",
      "",
    ];
    if (draft.lifeOrLiberty) {
      rest.push(words.life, "");
    }
    let fee = words.paid;
    if (draft.bpl) {
      fee = words.bpl;
    } else if (level === "state") {
      fee = words.stateFee;
    }
    rest.push(`${words.fee}: ${fee}`, "", words.form, words.citizen, "", `${words.place}:`, `${words.date}: ${RtiRules.label(today)}`, "", words.signature);
    const addressBlock = applicantAddress ? [`2. ${words.address}:`, applicantAddress] : [`2. ${words.address}: [address]`];
    const lines = [...head];
    if (authorityAddress) {
      lines.push(authorityAddress);
    }
    lines.push(...body, ...addressBlock, ...contact, ...rest);
    const text = lines.join("\n");
    const counted = RtiRules.countWords(text) - RtiRules.countWords(authorityAddress) - RtiRules.countWords(applicantAddress);
    return {text: text, words: counted};
  }

  /**
   * Write the first appeal from the draft.
   *
   * :param draft: The page state's application, filing, reply and appeal parts.
   * :param dates: The result of computeDates for the same draft.
   * :param today: The date to print, as YYYY-MM-DD.
   * :return: The full text.
   */
  static buildFirstAppeal(draft, dates, today) {
    const words = RtiRules.WORDS[draft.application.language === "hi" ? "hi" : "en"];
    const app = draft.application;
    const level = app.authorityLevel === "state" ? "state" : "central";
    const officer = level === "state" ? "State Public Information Officer" : "Central Public Information Officer";
    const lines = [words.to, words.faa, app.authorityName || "[public authority]"];
    const faaAddress = String(draft.appeal.faaAddress || "").trim();
    if (faaAddress) {
      lines.push(faaAddress);
    }
    lines.push("", words.appealSubject, "");
    lines.push(`1. ${words.appellant}: ${app.applicantName || "[name]"}`);
    lines.push(`2. ${words.address}: ${String(app.applicantAddress || "").trim() || "[address]"}`);
    const received = draft.filing.receivedOn ? RtiRules.label(draft.filing.receivedOn) : "[date]";
    const reg = draft.filing.registrationNo ? `, registration number ${draft.filing.registrationNo}` : "";
    lines.push(`3. RTI application to the ${officer}, ${app.authorityName || "[public authority]"}, received on ${received}${reg}. A copy is attached.`);
    let replyDue = null;
    if (dates && dates.ok) {
      for (const step of dates.steps) {
        if (step.key === "reply_due") {
          replyDue = step;
        }
      }
    }
    if (draft.reply.status === "received" && draft.reply.receivedOn) {
      lines.push(`4. Reply of the ${officer}: dated reply received on ${RtiRules.label(draft.reply.receivedOn)}. A copy is attached.`);
    } else {
      const due = replyDue ? ` by ${replyDue.dateLabel}` : "";
      lines.push(`4. Reply of the ${officer}: no decision was received within the time limit in Section 7(1)${due}. Under Section 7(2) the request is deemed to have been refused.`);
    }
    lines.push("", "5. Grounds of appeal:", String(draft.appeal.grounds || "").trim() || "[grounds]", "");
    const free = draft.reply.status !== "received" || (replyDue && draft.reply.receivedOn > replyDue.date)
      ? ", free of charge as Section 7(6) provides where the time limit was not met"
      : "";
    lines.push(`6. Relief sought: direct the ${officer} to provide the information sought in the application${free}.`);
    lines.push("", "Enclosures: copy of the RTI application; proof of fee payment, if any; copy of the reply, if any.");
    lines.push("", `${words.place}:`, `${words.date}: ${RtiRules.label(today)}`, "", words.appealSignature);
    return lines.join("\n");
  }

  /**
   * The exemption clauses a reply may name, as the page's quoted Section 8(1) letters them.
   */
  static EXEMPTION_PATTERN = /\b8\s*\(\s*1\s*\)\s*\(\s*([a-j])\s*\)/gi;

  /**
   * Read an officer's reply against the Act. These are word checks on the reply's text and
   * date checks on its dates: each finding points to the provision behind it, and none is
   * a ruling.
   *
   * :param input: replyText, and optionally receivedOn (the date the office received the
   *   application), replyReceivedOn, viaApio and lifeOrLiberty.
   * :return: {ok: true, replyDue, daysLate, exemptionsCited, findings}, or {ok: false,
   *   reason, field}. Each finding has code, message and section.
   */
  static reviewReply(input) {
    const args = input || {};
    const text = String(args.replyText || "").trim();
    if (!text) {
      return {ok: false, reason: "Paste the text of the reply first.", field: "replyText"};
    }
    let replyDue = null;
    // Lateness is checked only with both dates. Without them daysLate is null, so
    // nobody reads "0 days late" into a reply whose dates were never compared.
    const lateChecked = Boolean(args.receivedOn && args.replyReceivedOn);
    let daysLate = lateChecked ? 0 : null;
    let daysToReply = null;
    if (lateChecked) {
      const dates = RtiRules.computeDates({
        receivedOn: args.receivedOn,
        replyReceivedOn: args.replyReceivedOn,
        viaApio: Boolean(args.viaApio),
        lifeOrLiberty: Boolean(args.lifeOrLiberty),
      });
      if (!dates.ok) {
        return dates;
      }
      replyDue = dates.steps.find((step) => step.key === "reply_due").date;
      daysLate = Math.max(0, RtiRules.daysBetween(replyDue, args.replyReceivedOn));
      daysToReply = RtiRules.daysBetween(args.receivedOn, args.replyReceivedOn);
    }
    const findings = [];
    if (daysLate > 0) {
      findings.push({
        code: "late",
        message: `The reply came ${daysLate} day${daysLate === 1 ? "" : "s"} after the time limit (${RtiRules.label(replyDue)}). Section 7(6) says the information is then provided free of charge.`,
        section: "7(6)",
      });
      // A demand for money: "deposit Rs 240", "pay the fee", "further fee of". Words
      // that waive it, such as "free of charge" or "no fee", are taken out first.
      const demand = text.replace(/\b(free of (charge|cost)|no (further |additional )?(fee|fees|charge|charges|payment)|without (any )?(fee|fees|charge|charges|payment))\b/gi, " ");
      if (/\b(deposit|pay|remit|fee|fees|charges?|payment)\b/i.test(demand)) {
        findings.push({
          code: "fee_after_time_limit",
          message: "The reply asks for money, but it came after the time limit. Ask in the appeal for the information free of charge.",
          section: "7(6)",
        });
      }
    }
    if (/\btransferr?ed\b/i.test(text)) {
      const late = daysToReply !== null && daysToReply > 5;
      findings.push({
        code: late ? "transferred_late" : "transferred",
        message: late
          ? `The reply says the application was transferred, and it reached you ${daysToReply} days after the office received the application. Section 6(3) says a transfer is made within five days and the applicant is told immediately. Ask when the transfer was made, and follow up with the authority it went to.`
          : "The reply says the application was transferred. Section 6(3) covers transfers: follow up with the authority it went to.",
        section: "6(3)",
      });
    }
    const cited = new Set();
    for (const match of text.matchAll(RtiRules.EXEMPTION_PATTERN)) {
      cited.add(`8(1)(${match[1].toLowerCase()})`);
    }
    const exemptionsCited = Array.from(cited).sort();
    const refused = exemptionsCited.length > 0
      || /\b(reject\w*|refus\w*|den(y|ying|ied|ial|ies)|can\s?not be (provided|given|supplied|furnished|disclosed|shared))\b/i.test(text);
    if (exemptionsCited.length) {
      findings.push({
        code: "exemption_cited",
        message: `The reply relies on Section ${exemptionsCited.join(", ")}. Read the clause, then Section 8(2) (public interest) and Section 10(1) (the part of a record that is not exempt). In an appeal the officer has to justify the denial (Section 19(5)).`,
        section: "8(1)",
      });
    }
    if (refused && !/\b(because|reasons?|since|as the|on the grounds?|in view of|due to)\b/i.test(text)) {
      findings.push({
        code: "no_reasons_given",
        // Naming a clause is not yet a reason: the reply should say how the clause applies.
        message: exemptionsCited.length
          ? "The reply names a clause but does not seem to say how it applies to these records. Section 7(8)(i) says a rejection must state its reasons."
          : "The reply refuses but does not seem to give reasons. Section 7(8)(i) says a rejection must state them.",
        section: "7(8)",
      });
    }
    if (refused && !/\bappe(al|llate)\b/i.test(text)) {
      findings.push({
        code: "no_appeal_details",
        message: "The reply refuses but does not mention the appeal period or the appellate authority. Section 7(8)(ii) and (iii) say it must.",
        section: "7(8)",
      });
    }
    return {
      ok: true,
      replyDue: replyDue,
      daysLate: daysLate,
      lateChecked: lateChecked,
      exemptionsCited: exemptionsCited,
      findings: findings,
    };
  }

  /**
   * Say what the case needs next, from its dates and today's date.
   *
   * :param draft: A draft with application.lifeOrLiberty, filing, reply and appeal.
   * :return: {key, message, due, daysLeft, section}. due is an ISO date or null, and
   *   daysLeft is negative once that date has passed.
   */
  static nextStep(draft) {
    const step = (key, message, due, section) => ({
      key: key,
      message: message,
      due: due || null,
      daysLeft: due ? RtiRules.daysBetween(RtiRules.todayIso(), due) : null,
      section: section,
    });
    if (!draft.filing.receivedOn) {
      return step("file_application", "File the application, then enter the date the office received it to see your deadlines.", null, "6(1)");
    }
    const input = {
      receivedOn: draft.filing.receivedOn,
      viaApio: Boolean(draft.filing.viaApio),
      lifeOrLiberty: Boolean(draft.application.lifeOrLiberty),
    };
    if (draft.reply.status === "received" && !draft.reply.receivedOn) {
      return step("enter_reply_date", "Enter the date the reply reached you. The first appeal's 30 days run from that date.", null, "19(1)");
    }
    const replied = draft.reply.status === "received" && draft.reply.receivedOn;
    if (replied) {
      input.replyReceivedOn = draft.reply.receivedOn;
    }
    if (draft.appeal.filedOn) {
      input.firstAppealFiledOn = draft.appeal.filedOn;
      if (draft.appeal.decisionOn) {
        input.firstAppealDecisionOn = draft.appeal.decisionOn;
      }
    }
    const dates = RtiRules.computeDates(input);
    if (!dates.ok) {
      return step("fix_dates", dates.reason, null, "7(1)");
    }
    const at = {};
    for (const entry of dates.steps) {
      at[entry.key] = entry;
    }
    const left = (entry) => {
      const days = entry.daysFromToday;
      if (days > 1) {
        return `${days} days left`;
      }
      return days === 1 ? "1 day left" : "today";
    };
    if (draft.appeal.filedOn) {
      const second = at.second_appeal_last_day;
      if (!draft.appeal.decisionOn && at.first_appeal_decision_due.daysFromToday >= 0) {
        const due = at.first_appeal_decision_due;
        return step("await_appeal_decision", `Wait for the first appeal's decision. It is due by ${due.dateLabel} (${left(due)}).`, due.date, "19(6)");
      }
      if (second.daysFromToday < 0) {
        return step("second_appeal_late", `The last day for the second appeal was ${second.dateLabel}. The Commission may admit a late appeal for sufficient cause.`, second.date, "19(3)");
      }
      const why = draft.appeal.decisionOn ? "If the decision does not give you the information" : "No decision came on the first appeal in time";
      return step("file_second_appeal", `${why}: file the second appeal with the Information Commission by ${second.dateLabel} (${left(second)}).`, second.date, "19(3)");
    }
    const last = at.first_appeal_last_day;
    if (replied) {
      if (last.daysFromToday < 0) {
        return step("first_appeal_late", `The last day for a first appeal was ${last.dateLabel}. The appellate officer may admit a late appeal for sufficient cause.`, last.date, "19(1)");
      }
      return step("check_reply", `Check the reply against your questions. If it refuses or leaves something out, file the first appeal by ${last.dateLabel} (${left(last)}).`, last.date, "19(1)");
    }
    const due = at.reply_due;
    if (due.daysFromToday >= 0) {
      return step("await_reply", `Wait for the reply. It is due by ${due.dateLabel} (${left(due)}).`, due.date, "7(1)");
    }
    if (last.daysFromToday < 0) {
      return step("first_appeal_late", `No reply came, and the last day for a first appeal was ${last.dateLabel}. The appellate officer may admit a late appeal for sufficient cause.`, last.date, "19(1)");
    }
    return step("file_first_appeal", `No reply came by ${due.dateLabel}, which counts as a refusal (Section 7(2)). File the first appeal by ${last.dateLabel} (${left(last)}).`, last.date, "19(1)");
  }

  /**
   * The deadlines a calendar file carries, with the title each gets.
   */
  static CALENDAR_STEPS = {
    reply_due: "RTI: reply due from the Public Information Officer",
    first_appeal_last_day: "RTI: last day for the first appeal",
    first_appeal_decision_due: "RTI: first appeal decision due",
    second_appeal_last_day: "RTI: last day for the second appeal",
  };

  /**
   * Fold one calendar line so no line is longer than 75 octets (RFC 5545, 3.1).
   *
   * :param line: The unfolded line. ASCII only.
   * :return: The folded lines.
   */
  static foldCalendarLine(line) {
    const parts = [];
    let rest = line;
    let room = 75;
    while (rest.length > room) {
      parts.push(rest.slice(0, room));
      rest = ` ${rest.slice(room)}`;
    }
    parts.push(rest);
    return parts;
  }

  /**
   * Build an iCalendar file with one all-day event for each deadline still to come.
   *
   * :param dates: A result of computeDates.
   * :return: {ok: true, text, events}, or {ok: false, reason, field}.
   */
  static buildCalendar(dates) {
    if (!dates || !dates.ok) {
      return {ok: false, reason: (dates && dates.reason) || "Enter the date the office received the application first.", field: "receivedOn"};
    }
    const compact = (iso) => iso.replaceAll("-", "");
    const escape = (text) => text.replace(/[^\x20-\x7e]/g, "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,");
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Section Six//RTI deadlines//EN", "CALSCALE:GREGORIAN"];
    let events = 0;
    for (const step of dates.steps) {
      const title = RtiRules.CALENDAR_STEPS[step.key];
      if (!title || step.daysFromToday < 0) {
        continue;
      }
      events += 1;
      lines.push(
        "BEGIN:VEVENT",
        `UID:${step.key}-${compact(step.date)}@section-six`,
        `DTSTAMP:${compact(dates.today)}T000000Z`,
        `DTSTART;VALUE=DATE:${compact(step.date)}`,
        `DTEND;VALUE=DATE:${compact(RtiRules.addDays(step.date, 1))}`,
        `SUMMARY:${escape(title)}`,
        `DESCRIPTION:${escape(`Section ${step.section} of the RTI Act, 2005. ${step.note}`.trim())}`,
        "END:VEVENT",
      );
    }
    if (!events) {
      return {ok: false, reason: "Every deadline for this case has already passed, so there is nothing to put in a calendar.", field: "receivedOn"};
    }
    lines.push("END:VCALENDAR");
    const folded = [];
    for (const line of lines) {
      folded.push(...RtiRules.foldCalendarLine(line));
    }
    return {ok: true, text: `${folded.join("\r\n")}\r\n`, events: events};
  }

  /**
   * Build the second appeal to the Information Commission under Section 19(3). The
   * enclosures are the papers rule 8 of the central RTI Rules, 2012 lists.
   *
   * :param draft: The page's draft.
   * :param dates: A result of computeDates for the draft.
   * :param today: Today's ISO date.
   * :return: The appeal's text.
   */
  static buildSecondAppeal(draft, dates, today) {
    const app = draft.application;
    const level = app.authorityLevel === "state" ? "state" : "central";
    const officer = level === "state" ? "State Public Information Officer" : "Central Public Information Officer";
    const commission = level === "state" ? "The State Information Commission" : "The Central Information Commission";
    const authority = app.authorityName || "[public authority]";
    const label = (iso) => (iso ? RtiRules.label(iso) : "[date]");
    const at = {};
    for (const step of (dates && dates.ok ? dates.steps : [])) {
      at[step.key] = step;
    }
    const lines = ["To", commission, "", "Subject: Second appeal under Section 19(3) of the Right to Information Act, 2005", ""];
    lines.push(`1. Name of the appellant: ${app.applicantName || "[name]"}`);
    lines.push(`2. Address for correspondence: ${String(app.applicantAddress || "").trim() || "[address]"}`);
    const reg = draft.filing.registrationNo ? `, registration number ${draft.filing.registrationNo}` : "";
    lines.push(`3. RTI application to the ${officer}, ${authority}, received on ${label(draft.filing.receivedOn)}${reg}.`);
    lines.push(draft.reply.status === "received" && draft.reply.receivedOn
      ? `4. Reply of the ${officer}: received on ${label(draft.reply.receivedOn)}.`
      : `4. Reply of the ${officer}: none was received within the time limit in Section 7(1).`);
    lines.push(`5. First appeal to the First Appellate Authority, ${authority}, filed on ${label(draft.appeal.filedOn)}.`);
    if (draft.appeal.decisionOn) {
      lines.push(`6. Order of the First Appellate Authority: received on ${label(draft.appeal.decisionOn)}.`);
    } else if (!draft.appeal.filedOn) {
      // No first appeal is on the page yet, so nothing can be said about its order.
      lines.push("6. Order of the First Appellate Authority: [enter the first appeal's dates in step 4]");
    } else {
      const due = at.first_appeal_decision_due ? ` (by ${at.first_appeal_decision_due.dateLabel})` : "";
      lines.push(`6. Order of the First Appellate Authority: no order was received within the time in Section 19(6)${due}.`);
    }
    lines.push("", "7. Grounds of appeal:", String(draft.secondAppeal.grounds || "").trim() || "[grounds]", "");
    lines.push(`8. Relief sought: direct the ${officer} to provide the information sought in the application.`);
    lines.push(
      "",
      level === "state"
        ? "Documents enclosed (your State's appeal rules may ask for others; the list below follows rule 8 of the central RTI Rules, 2012):"
        : "Documents enclosed, authenticated and verified by the appellant (rule 8 of the RTI Rules, 2012):",
      `(i) a copy of the application submitted to the ${officer};`,
      `(ii) a copy of the reply received, if any, from the ${officer};`,
      "(iii) a copy of the appeal made to the First Appellate Authority;",
      "(iv) a copy of the Order received, if any, from the First Appellate Authority;",
      "(v) copies of other documents relied upon by the appellant and referred to in this appeal;",
      "(vi) an index of the documents referred to in the appeal.",
    );
    lines.push("", "Place:", `Date: ${RtiRules.label(today)}`, "", "Signature of the appellant");
    return lines.join("\n");
  }
}
