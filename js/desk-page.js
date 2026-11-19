// The RTI desk page: one draft (application, dates, first appeal), the page's own form
// and buttons, and the operations both the page and the assistant call. The assistant's
// actions (site-actions.js) only wrap these operations, so the page and the agents follow
// one set of rules (rti-rules.js).
import { ActText } from "./act-text.js";
import { RtiRules } from "./rti-rules.js";

/**
 * The page object. DeskPage.page is the one instance the page, site.js and
 * site-actions.js share.
 */
export class DeskPage {
  /**
   * The worked example the page offers. It is labelled as a sample wherever it shows.
   */
  static SAMPLE_COMPLAINT = "The foot overbridge at our railway station has been closed for repairs since June 2026. People now cross the tracks to reach the other platform. Nobody tells us why the work is so slow or when the bridge will open again. Why is the railway so careless?";

  /**
   * Starter questions a visitor can insert without an AI key. The parts in square
   * brackets are for the visitor to fill in.
   */
  static STARTERS = [
    "Certified copies of the file notings, letters and orders about [subject] from [date] to the date of this application.",
    "A copy of the sanction order and the work order for [work], showing the sanctioned amount and the completion date written in them.",
    "Copies of the inspection reports on [work or place] from [date] to the date of this application.",
    "The present status of my application or complaint number [number] dated [date], with the designations of the officers it was sent to and the date it reached each of them.",
    "A copy of the rule, circular or guideline under which [decision] was taken, as it stood on [date].",
  ];

  /**
   * Bounds for the page's text fields. The form's maxlength attributes use the same.
   */
  static LIMITS = {
    complaint: 2000,
    authorityName: 200,
    authorityAddress: 400,
    applicantName: 120,
    applicantAddress: 400,
    email: 120,
    phone: 20,
    registrationNo: 40,
    faaAddress: 400,
    question: 1000,
    questions: 20,
    grounds: 4000,
    replyText: 6000,
  };

  /**
   * Another agentic site this page points to for problems RTI does not cover.
   */
  static PLAINLY = {
    name: "Plainly",
    href: "https://sainath998.github.io/plainly-agent/",
  };

  /**
   * The text fields fill_form can set, with the draft part each belongs to.
   */
  static TEXT_FIELDS = {
    authorityName: "application",
    authorityAddress: "application",
    applicantName: "application",
    applicantAddress: "application",
    email: "application",
    phone: "application",
    registrationNo: "filing",
    faaAddress: "appeal",
  };

  /**
   * The date fields fill_form can set: the draft part and key each is stored under.
   */
  static DATE_FIELDS = {
    receivedOn: ["filing", "receivedOn"],
    replyReceivedOn: ["reply", "receivedOn"],
    appealFiledOn: ["appeal", "filedOn"],
    appealDecisionOn: ["appeal", "decisionOn"],
  };

  /**
   * Save a file on the visitor's device. Tests replace this.
   *
   * :param fileName: The file name.
   * :param text: The file's text.
   * :raises Error: When there is no browser to save with.
   */
  static saveFile(fileName, text) {
    if (typeof Blob === "undefined" || typeof URL.createObjectURL !== "function") {
      throw new Error("Saving a file needs a browser.");
    }
    const url = URL.createObjectURL(new Blob([text], {type: "text/plain;charset=utf-8"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(URL.revokeObjectURL.bind(URL, url), 1000);
  }

  /**
   * Create the page object, find the page's elements and draw the empty draft.
   *
   * :param doc: The page's document.
   */
  constructor(doc) {
    this.doc = doc;
    this.version = 0;
    this.lastExport = null;
    this.draft = DeskPage.emptyDraft();
    this.el = {};
    for (const id of [
      "complaint-text", "sample-button", "sample-label",
      "level-central", "level-state", "authority-name", "authority-address",
      "applicant-name", "applicant-address", "applicant-email", "applicant-phone",
      "questions-list", "add-question", "starter-select", "starter-add",
      "language", "bpl", "life-liberty",
      "check-words", "check-chars", "check-fee", "check-where", "check-hints",
      "preview-text", "download-application", "print-application", "export-status",
      "received-on", "via-apio", "registration-no", "timeline-list", "timeline-message",
      "reply-none", "reply-received", "reply-date", "reply-text",
      "faa-address", "appeal-grounds", "appeal-filed-on", "appeal-decision-on",
      "appeal-preview", "download-appeal", "appeal-status",
      "section-select", "section-title", "section-text", "section-note", "section-source",
    ]) {
      this.el[id] = doc.getElementById(id);
    }
    this.questionRows = [];
    this.fillSelects();
    this.listen();
    this.render(true);
  }

  /**
   * An empty draft.
   *
   * :return: The draft.
   */
  static emptyDraft() {
    return {
      complaint: {text: "", isSample: false},
      application: {
        authorityLevel: "central",
        authorityName: "",
        authorityAddress: "",
        applicantName: "",
        applicantAddress: "",
        email: "",
        phone: "",
        language: "en",
        bpl: false,
        lifeOrLiberty: false,
        questions: [""],
      },
      filing: {receivedOn: "", viaApio: false, registrationNo: ""},
      reply: {status: "none", receivedOn: "", text: ""},
      appeal: {faaAddress: "", grounds: "", filedOn: "", decisionOn: ""},
    };
  }

  // ---------------------------------------------------------------- reads

  /**
   * Return a copy of the draft, the checks the page shows, the deadlines and the page's
   * facts.
   *
   * :return: The page state as plain JSON data.
   */
  getState() {
    const draft = JSON.parse(JSON.stringify(this.draft));
    const app = draft.application;
    const built = RtiRules.buildApplication(app, RtiRules.todayIso());
    const portalText = RtiRules.numberedQuestions(app.questions);
    const ready = {};
    for (const kind of ["application", "first_appeal"]) {
      const check = this.checkExport({document: kind, expectedVersion: this.version});
      ready[kind] = check.ok ? "ready" : check.reason;
    }
    const today = RtiRules.todayIso();
    return {
      version: this.version,
      today: {date: today, label: RtiRules.label(today)},
      complaint: draft.complaint,
      application: app,
      filing: draft.filing,
      reply: draft.reply,
      appeal: draft.appeal,
      checks: {
        words: built.words,
        wordLimit: RtiRules.WORD_LIMIT,
        portalCharacters: portalText.length,
        portalCharLimit: RtiRules.PORTAL_CHAR_LIMIT,
        portalBadCharacters: RtiRules.portalBadCharacters(portalText),
        fee: RtiRules.feeText(app.authorityLevel, app.bpl),
        whereToFile: RtiRules.whereToFile(app.authorityLevel),
        questions: RtiRules.checkQuestions(app.questions.filter(Boolean)),
      },
      dates: this.dates(),
      exportReady: ready,
      lastExport: this.lastExport,
      pageFacts: {
        notice: "Not legal advice. This site drafts documents; the visitor files them on rtionline.gov.in, a State portal or by post. Nothing is sent to any government office from here.",
        otherRoutes: `RTI gets records from public authorities. For a bank letter, an electricity bill or a rent agreement, ${DeskPage.PLAINLY.name} explains the letter and the complaint routes it knows.`,
        partnerLink: {...DeskPage.PLAINLY},
      },
    };
  }

  /**
   * Work out the deadlines for the draft's own dates.
   *
   * :return: The result of RtiRules.computeDates, or {ok: false, reason} with no
   *   received date yet.
   */
  dates() {
    if (!this.draft.filing.receivedOn) {
      return {ok: false, reason: "No received date yet. Enter the date the public authority received the application to see the deadlines.", field: "receivedOn"};
    }
    return RtiRules.computeDates(this.datesInput(this.draft));
  }

  /**
   * Turn a draft's dates into computeDates input.
   *
   * :param draft: A draft.
   * :return: The input.
   */
  datesInput(draft) {
    const input = {
      receivedOn: draft.filing.receivedOn,
      viaApio: draft.filing.viaApio,
      lifeOrLiberty: draft.application.lifeOrLiberty,
    };
    if (draft.reply.status === "received" && draft.reply.receivedOn) {
      input.replyReceivedOn = draft.reply.receivedOn;
    }
    if (draft.appeal.filedOn) {
      input.firstAppealFiledOn = draft.appeal.filedOn;
    }
    if (draft.appeal.decisionOn) {
      input.firstAppealDecisionOn = draft.appeal.decisionOn;
    }
    return input;
  }

  // ---------------------------------------------------------------- writes

  /**
   * Set any of the form's single fields: the authority, the applicant, options, and the
   * dates of filing, reply and appeal. Checks every given field before changing any.
   *
   * :param args: The fields to set. An empty string clears a text or date field.
   * :param options: {fromPage: true} when the page's own form calls it, so it does not
   *   rewrite the field the visitor is typing in.
   * :return: The new state, or {ok: false, reason, field} with nothing changed.
   */
  fillForm(args, options = {}) {
    const next = JSON.parse(JSON.stringify(this.draft));
    let changed = 0;
    for (const [field, value] of Object.entries(args || {})) {
      const refusal = this.applyField(next, field, value);
      if (refusal) {
        return refusal;
      }
      changed += 1;
    }
    if (!changed) {
      return {ok: false, reason: "Nothing to change: give at least one field."};
    }
    const today = RtiRules.todayIso();
    for (const [field, [part, key]] of Object.entries(DeskPage.DATE_FIELDS)) {
      if (next[part][key] && next[part][key] > today) {
        return {ok: false, reason: `${field} is after today (${RtiRules.label(today)}). Enter the date it really happened.`, field: field};
      }
    }
    if (next.appeal.decisionOn && !next.appeal.filedOn) {
      return {ok: false, reason: "Give the date the first appeal was filed as well as the date of its decision.", field: "appealFiledOn"};
    }
    if (next.filing.receivedOn) {
      const check = RtiRules.computeDates(this.datesInput(next));
      if (!check.ok) {
        return {ok: false, reason: check.reason, field: check.field};
      }
    } else if (next.reply.receivedOn || next.appeal.filedOn) {
      return {ok: false, reason: "Give the date the public authority received the application first.", field: "receivedOn"};
    }
    this.commit(next, !options.fromPage);
    return this.getState();
  }

  /**
   * Check one fill_form field and write it into a copy of the draft.
   *
   * :param next: The draft copy.
   * :param field: The field name.
   * :param value: The value.
   * :return: A refusal, or null when the field was written.
   */
  applyField(next, field, value) {
    if (Object.hasOwn(DeskPage.TEXT_FIELDS, field)) {
      const text = String(value ?? "").trim();
      if (text.length > DeskPage.LIMITS[field]) {
        return {ok: false, reason: `${field} is longer than ${DeskPage.LIMITS[field]} characters.`, field: field};
      }
      if (field === "email" && text && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
        return {ok: false, reason: "The email address does not look complete, such as name@example.com.", field: field};
      }
      if (field === "phone" && text) {
        const digits = text.replace(/\D/g, "").length;
        if (!/^\+?[\d\s-]+$/.test(text) || digits < 10 || digits > 13) {
          return {ok: false, reason: "The phone number needs 10 to 13 digits, with only spaces, dashes or a leading +.", field: field};
        }
      }
      next[DeskPage.TEXT_FIELDS[field]][field] = text;
      return null;
    }
    if (Object.hasOwn(DeskPage.DATE_FIELDS, field)) {
      const text = String(value ?? "").trim();
      if (text && !RtiRules.isIsoDate(text)) {
        return {ok: false, reason: `${field} must be a real date written as YYYY-MM-DD.`, field: field};
      }
      const [part, key] = DeskPage.DATE_FIELDS[field];
      next[part][key] = text;
      if (field === "replyReceivedOn" && text) {
        next.reply.status = "received";
      }
      return null;
    }
    if (field === "authorityLevel") {
      if (!["central", "state"].includes(value)) {
        return {ok: false, reason: "authorityLevel must be central or state.", field: field};
      }
      next.application.authorityLevel = value;
      return null;
    }
    if (field === "language") {
      if (!["en", "hi"].includes(value)) {
        return {ok: false, reason: "language must be en or hi.", field: field};
      }
      next.application.language = value;
      return null;
    }
    if (field === "replyStatus") {
      if (!["none", "received"].includes(value)) {
        return {ok: false, reason: "replyStatus must be none or received.", field: field};
      }
      next.reply.status = value;
      if (value === "none") {
        next.reply.receivedOn = "";
      }
      return null;
    }
    if (["bpl", "lifeOrLiberty", "viaApio"].includes(field)) {
      if (typeof value !== "boolean") {
        return {ok: false, reason: `${field} must be true or false.`, field: field};
      }
      if (field === "viaApio") {
        next.filing.viaApio = value;
      } else {
        next.application[field] = value;
      }
      return null;
    }
    return {ok: false, reason: `The form has no field called ${field}.`, field: field};
  }

  /**
   * Replace the questions in the application.
   *
   * :param args: {questions}: the questions in order.
   * :param options: {fromPage: true} when the page's own form calls it.
   * :return: The new state, or {ok: false, reason, field} with nothing changed.
   */
  setQuestions(args, options = {}) {
    const list = args && Array.isArray(args.questions) ? args.questions : null;
    if (!list) {
      return {ok: false, reason: "Give the questions as a list.", field: "questions"};
    }
    if (list.length > DeskPage.LIMITS.questions) {
      return {ok: false, reason: `The form takes at most ${DeskPage.LIMITS.questions} questions.`, field: "questions"};
    }
    const cleaned = [];
    for (let index = 0; index < list.length; index += 1) {
      const text = options.fromPage ? String(list[index] ?? "") : String(list[index] ?? "").trim();
      if (text.length > DeskPage.LIMITS.question) {
        return {ok: false, reason: `Question ${index + 1} is longer than ${DeskPage.LIMITS.question} characters.`, field: "questions"};
      }
      cleaned.push(text);
    }
    if (!options.fromPage && !cleaned.some(Boolean)) {
      return {ok: false, reason: "Give at least one question with text.", field: "questions"};
    }
    const next = JSON.parse(JSON.stringify(this.draft));
    next.application.questions = cleaned.length ? cleaned : [""];
    this.commit(next, !options.fromPage);
    return this.getState();
  }

  /**
   * Set the grounds of the first appeal.
   *
   * :param args: {grounds}.
   * :param options: {fromPage: true} when the page's own form calls it.
   * :return: The new state, or {ok: false, reason, field} with nothing changed.
   */
  setAppealGrounds(args, options = {}) {
    const text = options.fromPage ? String(args?.grounds ?? "") : String(args?.grounds ?? "").trim();
    if (text.length > DeskPage.LIMITS.grounds) {
      return {ok: false, reason: `The grounds are longer than ${DeskPage.LIMITS.grounds} characters.`, field: "grounds"};
    }
    const next = JSON.parse(JSON.stringify(this.draft));
    next.appeal.grounds = text;
    this.commit(next, !options.fromPage);
    return this.getState();
  }

  /**
   * Put the sample complaint in the complaint box and mark it as a sample.
   *
   * :return: The new state.
   */
  useSample() {
    const next = JSON.parse(JSON.stringify(this.draft));
    next.complaint = {text: DeskPage.SAMPLE_COMPLAINT, isSample: true};
    next.application.authorityLevel = "central";
    this.commit(next, true);
    return this.getState();
  }

  /**
   * Keep what the visitor typed in the complaint box.
   *
   * :param text: The complaint.
   */
  setComplaint(text) {
    const next = JSON.parse(JSON.stringify(this.draft));
    next.complaint = {text: String(text ?? "").slice(0, DeskPage.LIMITS.complaint), isSample: false};
    this.commit(next, false);
  }

  /**
   * Keep the reply letter the visitor pasted.
   *
   * :param text: The reply's text.
   */
  setReplyText(text) {
    const next = JSON.parse(JSON.stringify(this.draft));
    next.reply.text = String(text ?? "").slice(0, DeskPage.LIMITS.replyText);
    this.commit(next, false);
  }

  /**
   * Store a new draft, count the change and redraw.
   *
   * :param next: The new draft.
   * :param fields: True to also write the draft back into the form's fields.
   */
  commit(next, fields) {
    this.draft = next;
    this.version += 1;
    this.render(fields);
  }

  // ---------------------------------------------------------------- export

  /**
   * Check, without changing anything, whether a document can be saved now.
   *
   * :param args: {document: "application" or "first_appeal", expectedVersion}.
   * :return: {ok: true, document, fileName, words, characters, details} or
   *   {ok: false, reason, field}.
   */
  checkExport(args) {
    const kind = args?.document;
    if (!["application", "first_appeal"].includes(kind)) {
      return {ok: false, reason: "document must be application or first_appeal.", field: "document"};
    }
    if (args.expectedVersion !== this.version) {
      return {ok: false, reason: `The draft changed since it was read (version ${this.version}, not ${args.expectedVersion}). Read it again and use the new version.`, field: "expectedVersion"};
    }
    const app = this.draft.application;
    if (!app.authorityName) {
      return {ok: false, reason: "Add the name of the public authority.", field: "authorityName"};
    }
    if (!app.applicantName) {
      return {ok: false, reason: "Add the applicant's name.", field: "applicantName"};
    }
    if (!app.applicantAddress) {
      return {ok: false, reason: "Add an address for correspondence, so the officer can reply (Section 6(2) allows asking for contact details).", field: "applicantAddress"};
    }
    const questions = app.questions.map((text) => text.trim()).filter(Boolean);
    if (!questions.length) {
      return {ok: false, reason: "Add at least one question.", field: "questions"};
    }
    for (let index = 0; index < questions.length; index += 1) {
      if (/\[[^\]]*\]/.test(questions[index])) {
        return {ok: false, reason: `Question ${index + 1} still has a part in square brackets to fill in.`, field: "questions"};
      }
    }
    const today = RtiRules.todayIso();
    const built = RtiRules.buildApplication(app, today);
    if (kind === "application") {
      return {
        ok: true,
        document: kind,
        fileName: `rti-application-${today}.txt`,
        words: built.words,
        characters: built.text.length,
        details: {
          "Document": "RTI application (Section 6(1))",
          "To": `${app.authorityLevel === "state" ? "State" : "Central"} PIO, ${app.authorityName}`,
          "Applicant": app.applicantName,
          "Questions": questions.length,
          "Words rule 3 counts": `${built.words} of ${RtiRules.WORD_LIMIT}`,
          "Fee": RtiRules.feeText(app.authorityLevel, app.bpl),
          "File name": `rti-application-${today}.txt`,
        },
      };
    }
    const filing = this.draft.filing;
    if (!filing.receivedOn) {
      return {ok: false, reason: "Add the date the public authority received the application (step 3).", field: "receivedOn"};
    }
    const reply = this.draft.reply;
    if (reply.status === "received" && !reply.receivedOn) {
      return {ok: false, reason: "Add the date the reply was received.", field: "replyReceivedOn"};
    }
    const dates = this.dates();
    const steps = {};
    for (const step of dates.steps || []) {
      steps[step.key] = step;
    }
    if (reply.status !== "received" && steps.reply_due && steps.reply_due.date >= today) {
      return {ok: false, reason: `The reply is not due until ${steps.reply_due.dateLabel}. A first appeal for no reply can be filed after that (Section 19(1)).`, field: "replyStatus"};
    }
    if (!this.draft.appeal.grounds.trim()) {
      return {ok: false, reason: "Write the grounds of appeal.", field: "grounds"};
    }
    const text = RtiRules.buildFirstAppeal(this.draft, dates, today);
    const last = steps.first_appeal_last_day;
    return {
      ok: true,
      document: kind,
      fileName: `rti-first-appeal-${today}.txt`,
      words: RtiRules.countWords(text),
      characters: text.length,
      details: {
        "Document": "First appeal (Section 19(1))",
        "To": `First Appellate Authority, ${app.authorityName}`,
        "Appellant": app.applicantName,
        "Reply": reply.status === "received" ? `Received on ${RtiRules.label(reply.receivedOn)}` : "No reply within the time limit",
        "Last day for the first appeal": last ? `${last.dateLabel}${last.date < today ? " (passed: the officer may admit a late appeal for sufficient cause)" : ""}` : "",
        "File name": `rti-first-appeal-${today}.txt`,
      },
    };
  }

  /**
   * Save the application or the first appeal as a text file on the visitor's device.
   *
   * :param args: {document, expectedVersion}.
   * :return: {ok: true, document, fileName, words, characters, savedOn} or the refusal
   *   from checkExport.
   */
  exportDraft(args) {
    const check = this.checkExport(args);
    if (!check.ok) {
      return check;
    }
    const today = RtiRules.todayIso();
    const text = check.document === "application"
      ? RtiRules.buildApplication(this.draft.application, today).text
      : RtiRules.buildFirstAppeal(this.draft, this.dates(), today);
    DeskPage.saveFile(check.fileName, text);
    this.lastExport = {document: check.document, fileName: check.fileName, savedOn: today};
    this.renderExportStatus();
    return {
      ok: true,
      document: check.document,
      fileName: check.fileName,
      words: check.words,
      characters: check.characters,
      savedOn: today,
    };
  }

  // ---------------------------------------------------------------- page

  /**
   * Fill the starter and provision drop-down lists.
   */
  fillSelects() {
    const starter = this.el["starter-select"];
    starter.replaceChildren();
    DeskPage.STARTERS.forEach((text, index) => {
      const option = this.doc.createElement("option");
      option.value = String(index);
      option.textContent = text;
      starter.append(option);
    });
    starter.value = "0";
    const select = this.el["section-select"];
    select.replaceChildren();
    for (const entry of ActText.ENTRIES) {
      const option = this.doc.createElement("option");
      option.value = entry.id;
      option.textContent = entry.title;
      select.append(option);
    }
    select.value = "7(1)";
    this.showSection("7(1)");
  }

  /**
   * Connect the page's own fields and buttons to the operations.
   */
  listen() {
    const e = this.el;
    e["complaint-text"].addEventListener("input", () => this.setComplaint(e["complaint-text"].value));
    e["sample-button"].addEventListener("click", () => {
      this.useSample();
      e["complaint-text"].focus();
    });
    const text = [
      ["authority-name", "authorityName"],
      ["authority-address", "authorityAddress"],
      ["applicant-name", "applicantName"],
      ["applicant-address", "applicantAddress"],
      ["applicant-email", "email"],
      ["applicant-phone", "phone"],
      ["registration-no", "registrationNo"],
      ["faa-address", "faaAddress"],
      ["received-on", "receivedOn"],
      ["reply-date", "replyReceivedOn"],
      ["appeal-filed-on", "appealFiledOn"],
      ["appeal-decision-on", "appealDecisionOn"],
    ];
    for (const [id, field] of text) {
      e[id].addEventListener(id.includes("-on") || id === "reply-date" ? "change" : "input", () => this.fromField(e[id], {[field]: e[id].value}));
    }
    e["level-central"].addEventListener("change", () => this.fromField(e["level-central"], {authorityLevel: "central"}));
    e["level-state"].addEventListener("change", () => this.fromField(e["level-state"], {authorityLevel: "state"}));
    e["reply-none"].addEventListener("change", () => this.fromField(e["reply-none"], {replyStatus: "none"}, true));
    e["reply-received"].addEventListener("change", () => this.fromField(e["reply-received"], {replyStatus: "received"}, true));
    e["language"].addEventListener("change", () => this.fromField(e["language"], {language: e["language"].value}));
    e["bpl"].addEventListener("change", () => this.fromField(e["bpl"], {bpl: Boolean(e["bpl"].checked)}));
    e["life-liberty"].addEventListener("change", () => this.fromField(e["life-liberty"], {lifeOrLiberty: Boolean(e["life-liberty"].checked)}));
    e["via-apio"].addEventListener("change", () => this.fromField(e["via-apio"], {viaApio: Boolean(e["via-apio"].checked)}));
    e["reply-text"].addEventListener("input", () => this.setReplyText(e["reply-text"].value));
    e["appeal-grounds"].addEventListener("input", () => this.setAppealGrounds({grounds: e["appeal-grounds"].value}, {fromPage: true}));
    e["add-question"].addEventListener("click", () => this.addQuestion(""));
    e["starter-add"].addEventListener("click", () => this.addQuestion(DeskPage.STARTERS[Number(e["starter-select"].value) || 0]));
    e["download-application"].addEventListener("click", () => this.download("application", e["export-status"]));
    e["download-appeal"].addEventListener("click", () => this.download("first_appeal", e["appeal-status"]));
    e["print-application"].addEventListener("click", () => {
      if (typeof window !== "undefined" && typeof window.print === "function") {
        window.print();
      }
    });
    e["section-select"].addEventListener("change", () => this.showSection(e["section-select"].value));
  }

  /**
   * Send one form field to fillForm and show the site's message on the field when it
   * refuses. The field keeps what the visitor typed.
   *
   * :param field: The form element.
   * :param args: The fillForm arguments.
   * :param redraw: True to write the result back into the form, for radio groups that
   *   show or hide other fields.
   */
  fromField(field, args, redraw = false) {
    const result = this.fillForm(args, {fromPage: !redraw});
    field.setCustomValidity(result.ok === false ? result.reason : "");
    const status = this.el["timeline-message"];
    if (result.ok === false && (field.type === "date" || String(field.id || "").includes("-on") || field === this.el["reply-date"])) {
      status.textContent = result.reason;
    }
  }

  /**
   * Add a question from the page's buttons and put the cursor in it.
   *
   * :param text: The new question's text.
   */
  addQuestion(text) {
    const list = this.draft.application.questions;
    // A single empty box is the form's starting state: fill it instead of adding a second.
    const questions = list.length === 1 && !list[0].trim() ? [text] : [...list, text];
    const result = this.setQuestions({questions: questions}, {fromPage: true});
    if (result.ok === false) {
      this.el["export-status"].textContent = result.reason;
      return;
    }
    this.renderQuestions();
    const last = this.questionRows[this.questionRows.length - 1];
    if (last) {
      last.input.focus();
    }
  }

  /**
   * Save a document from the page's own button and say what happened.
   *
   * :param kind: "application" or "first_appeal".
   * :param status: The element that shows the result.
   */
  download(kind, status) {
    const result = this.exportDraft({document: kind, expectedVersion: this.version});
    if (result.ok === false) {
      status.textContent = result.reason;
    }
  }

  /**
   * Show one quoted provision in the Act panel.
   *
   * :param id: The provision's id.
   */
  showSection(id) {
    const entry = ActText.find(id);
    if (!entry) {
      return;
    }
    this.el["section-title"].textContent = entry.title;
    this.el["section-text"].textContent = entry.text;
    this.el["section-note"].textContent = entry.note;
    this.el["section-source"].textContent = entry.sourceTitle;
    this.el["section-source"].href = entry.sourceUrl;
  }

  /**
   * Redraw the page from the draft.
   *
   * :param fields: True to also write the draft into the form's fields, as after an
   *   assistant's change.
   */
  render(fields) {
    const d = this.draft;
    const e = this.el;
    if (fields) {
      e["complaint-text"].value = d.complaint.text;
      e["level-central"].checked = d.application.authorityLevel === "central";
      e["level-state"].checked = d.application.authorityLevel === "state";
      e["authority-name"].value = d.application.authorityName;
      e["authority-address"].value = d.application.authorityAddress;
      e["applicant-name"].value = d.application.applicantName;
      e["applicant-address"].value = d.application.applicantAddress;
      e["applicant-email"].value = d.application.email;
      e["applicant-phone"].value = d.application.phone;
      e["language"].value = d.application.language;
      e["bpl"].checked = d.application.bpl;
      e["life-liberty"].checked = d.application.lifeOrLiberty;
      e["received-on"].value = d.filing.receivedOn;
      e["via-apio"].checked = d.filing.viaApio;
      e["registration-no"].value = d.filing.registrationNo;
      e["reply-none"].checked = d.reply.status === "none";
      e["reply-received"].checked = d.reply.status === "received";
      e["reply-date"].value = d.reply.receivedOn;
      e["reply-text"].value = d.reply.text;
      e["faa-address"].value = d.appeal.faaAddress;
      e["appeal-grounds"].value = d.appeal.grounds;
      e["appeal-filed-on"].value = d.appeal.filedOn;
      e["appeal-decision-on"].value = d.appeal.decisionOn;
      for (const id of ["authority-name", "applicant-email", "applicant-phone", "received-on", "reply-date", "appeal-filed-on", "appeal-decision-on"]) {
        e[id].setCustomValidity("");
      }
      this.renderQuestions();
    } else {
      this.renderHints();
    }
    e["sample-label"].hidden = !d.complaint.isSample;
    e["reply-date"].disabled = d.reply.status !== "received";
    this.renderChecks();
    this.renderTimeline();
    this.renderAppeal();
  }

  /**
   * Draw one row per question, each with its text box, a remove button and its hints.
   */
  renderQuestions() {
    const list = this.el["questions-list"];
    list.replaceChildren();
    this.questionRows = [];
    this.draft.application.questions.forEach((text, index) => {
      const row = this.doc.createElement("div");
      row.className = "question-row";
      const label = this.doc.createElement("label");
      label.textContent = `Question ${index + 1}`;
      label.htmlFor = `question-${index + 1}`;
      const input = this.doc.createElement("textarea");
      input.id = `question-${index + 1}`;
      input.rows = 3;
      input.maxLength = DeskPage.LIMITS.question;
      input.value = text;
      input.addEventListener("input", () => this.questionsFromPage());
      const remove = this.doc.createElement("button");
      remove.type = "button";
      remove.className = "link-button";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", `Remove question ${index + 1}`);
      remove.addEventListener("click", () => this.removeQuestion(index));
      const hints = this.doc.createElement("ul");
      hints.className = "hints";
      row.append(label, input, remove, hints);
      list.append(row);
      this.questionRows.push({input: input, hints: hints});
    });
    this.renderHints();
  }

  /**
   * Keep the questions the visitor typed.
   */
  questionsFromPage() {
    const questions = [];
    for (const row of this.questionRows) {
      questions.push(row.input.value);
    }
    this.setQuestions({questions: questions}, {fromPage: true});
  }

  /**
   * Remove one question from the page's own button.
   *
   * :param index: The question's position.
   */
  removeQuestion(index) {
    const questions = [...this.draft.application.questions];
    questions.splice(index, 1);
    this.setQuestions({questions: questions}, {fromPage: true});
    this.renderQuestions();
  }

  /**
   * Show each question's hints under it.
   */
  renderHints() {
    this.draft.application.questions.forEach((text, index) => {
      const row = this.questionRows[index];
      if (!row) {
        return;
      }
      row.hints.replaceChildren();
      if (!text.trim()) {
        return;
      }
      for (const hint of RtiRules.checkQuestion(text).hints) {
        const item = this.doc.createElement("li");
        item.textContent = hint.message;
        item.dataset.code = hint.code;
        row.hints.append(item);
      }
    });
  }

  /**
   * Show the counts, fee, filing route and preview.
   */
  renderChecks() {
    const state = this.getState();
    const c = state.checks;
    const e = this.el;
    e["check-words"].textContent = `${c.words} of ${c.wordLimit} words`;
    e["check-words"].dataset.over = String(c.words > c.wordLimit);
    let chars = `${c.portalCharacters} of ${c.portalCharLimit} characters`;
    if (c.portalBadCharacters.length) {
      chars += `. RTI Online's box will not take: ${c.portalBadCharacters.join(" ")}. Remove them, or upload the application as a PDF under "Supporting document".`;
    }
    e["check-chars"].textContent = chars;
    e["check-chars"].dataset.over = String(c.portalCharacters > c.portalCharLimit || c.portalBadCharacters.length > 0);
    e["check-fee"].textContent = c.fee;
    e["check-where"].textContent = c.whereToFile;
    let hints = 0;
    for (const question of c.questions) {
      hints += question.hints.length;
    }
    e["check-hints"].textContent = c.questions.length
      ? `${hints} hint${hints === 1 ? "" : "s"} on ${c.questions.length} question${c.questions.length === 1 ? "" : "s"}`
      : "No questions yet";
    e["preview-text"].textContent = RtiRules.buildApplication(this.draft.application, state.today.date).text;
  }

  /**
   * Show the deadlines.
   */
  renderTimeline() {
    const list = this.el["timeline-list"];
    list.replaceChildren();
    const dates = this.dates();
    if (!dates.ok) {
      this.el["timeline-message"].textContent = dates.reason;
      return;
    }
    this.el["timeline-message"].textContent = `Today is ${dates.todayLabel}.`;
    for (const step of dates.steps) {
      const item = this.doc.createElement("li");
      item.dataset.key = step.key;
      item.dataset.when = step.daysFromToday < 0 ? "past" : (step.daysFromToday === 0 ? "today" : "future");
      const when = this.doc.createElement("strong");
      when.textContent = step.dateLabel;
      const what = this.doc.createElement("span");
      let relative = "today";
      if (step.daysFromToday > 0) {
        relative = `in ${step.daysFromToday} day${step.daysFromToday === 1 ? "" : "s"}`;
      } else if (step.daysFromToday < 0) {
        relative = `${-step.daysFromToday} day${step.daysFromToday === -1 ? "" : "s"} ago`;
      }
      what.textContent = `${step.label} (${relative}). Section ${step.section}.${step.note ? ` ${step.note}` : ""}`;
      item.append(when, what);
      list.append(item);
    }
  }

  /**
   * Show the first appeal's preview and whether it can be saved.
   */
  renderAppeal() {
    const check = this.checkExport({document: "first_appeal", expectedVersion: this.version});
    this.el["appeal-status"].textContent = check.ok ? "Ready to save." : check.reason;
    this.el["appeal-preview"].textContent = RtiRules.buildFirstAppeal(this.draft, this.dates(), RtiRules.todayIso());
    this.renderExportStatus();
  }

  /**
   * Say which file was saved last.
   */
  renderExportStatus() {
    if (this.lastExport) {
      this.el["export-status"].textContent = `Saved ${this.lastExport.fileName}. File it yourself: see "Where to file" above.`;
    }
  }
}

DeskPage.page = new DeskPage(document);
