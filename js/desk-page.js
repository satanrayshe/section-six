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
  /**
   * The documents the page can save as files.
   */
  static DOCUMENTS = ["application", "first_appeal", "second_appeal", "deadlines_calendar"];

  /**
   * The key the case is kept under in this browser's storage, and a stand-in storage a
   * test may set.
   */
  static CASE_KEY = "section-six.case.v1";
  static storage = null;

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
   * The form fields whose changes are marked on the page when an operation, such as an
   * assistant's fill_form, writes them. Radio buttons and tick boxes mark their label.
   */
  static INK_FIELDS = [
    "complaint-text", "authority-name", "authority-address", "applicant-name", "applicant-address",
    "applicant-email", "applicant-phone", "language", "received-on", "registration-no",
    "reply-date", "reply-text", "faa-address", "appeal-grounds", "appeal-filed-on",
    "appeal-decision-on", "second-grounds",
  ];
  static INK_CHOICES = ["level-central", "level-state", "bpl", "life-liberty", "via-apio", "reply-none", "reply-received"];

  /**
   * How long a mark on a changed field stays, in milliseconds. The stylesheet's
   * "ink" animation runs for the same time.
   */
  static INK_MS = 1400;

  /**
   * The step of the rail each "what is due now" key belongs to, counted from 0.
   */
  static RAIL = ["rail-complaint", "rail-application", "rail-dates", "rail-appeal", "rail-second"];
  static RAIL_AT = {
    fix_dates: 2,
    await_reply: 2,
    check_reply: 3,
    enter_reply_date: 3,
    file_first_appeal: 3,
    first_appeal_late: 3,
    await_appeal_decision: 3,
    file_second_appeal: 4,
    second_appeal_late: 4,
  };

  /**
   * The time windows the deadlines chart draws: the step that closes each, the steps it
   * can open from (the first one the case has), and its name.
   */
  static WINDOWS = [
    {end: "reply_due", from: ["received"], name: "Reply window"},
    {end: "first_appeal_last_day", from: ["reply_received", "reply_due"], name: "First appeal window"},
    {end: "first_appeal_decision_due", from: ["first_appeal_filed"], name: "Appeal decision window"},
    {end: "second_appeal_last_day", from: ["first_appeal_decided", "first_appeal_decision_due"], name: "Second appeal window"},
  ];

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
    const url = URL.createObjectURL(new Blob([text], {type: fileName.endsWith(".ics") ? "text/calendar;charset=utf-8" : "text/plain;charset=utf-8"}));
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
    this.kept = false;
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
      "next-step", "keep-case", "forget-case", "reply-findings", "download-calendar", "calendar-status",
      "second-grounds", "second-preview", "download-second", "second-status",
      "next-count", "next-days", "next-days-label", "next-due",
      "rail-fill", "rail-complaint", "rail-application", "rail-dates", "rail-appeal", "rail-second",
      "meter-words", "meter-chars",
      "timeline-chart", "timeline-bands", "timeline-past", "timeline-today", "timeline-today-label",
      "timeline-start", "timeline-end",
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
      secondAppeal: {grounds: ""},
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
    for (const kind of DeskPage.DOCUMENTS) {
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
      secondAppeal: draft.secondAppeal,
      replyReview: this.replyReview(),
      nextStep: RtiRules.nextStep(draft),
      caseKept: this.kept,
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
      // The form numbers the questions itself, so a number an agent adds would show twice.
      const text = options.fromPage
        ? String(list[index] ?? "")
        : String(list[index] ?? "").trim().replace(/^(?:Q(?:uestion)?\s*)?\d{1,2}[.):]\s+/i, "");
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
    const which = args?.appeal === undefined ? "first" : args.appeal;
    if (!["first", "second"].includes(which)) {
      return {ok: false, reason: "appeal must be first or second.", field: "appeal"};
    }
    const next = JSON.parse(JSON.stringify(this.draft));
    next[which === "second" ? "secondAppeal" : "appeal"].grounds = text;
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
    this.persist();
  }

  /**
   * Review the pasted reply against the Act, with the case's dates when it has them.
   *
   * :return: The result of RtiRules.reviewReply, or null when no reply text is pasted.
   */
  replyReview() {
    const reply = this.draft.reply;
    if (!reply.text.trim()) {
      return null;
    }
    const input = {replyText: reply.text};
    if (this.draft.filing.receivedOn && reply.status === "received" && reply.receivedOn) {
      input.receivedOn = this.draft.filing.receivedOn;
      input.replyReceivedOn = reply.receivedOn;
      input.viaApio = this.draft.filing.viaApio;
      input.lifeOrLiberty = this.draft.application.lifeOrLiberty;
    }
    return RtiRules.reviewReply(input);
  }

  /**
   * Where the case is kept: the stand-in a test set, or this browser's local storage.
   *
   * :return: The storage, or null when the browser offers none.
   */
  static store() {
    if (DeskPage.storage) {
      return DeskPage.storage;
    }
    try {
      return typeof window !== "undefined" ? window.localStorage : null;
    } catch (error) {
      // Storage is blocked, as in some private windows. The page works without it.
      return null;
    }
  }

  /**
   * Write the case to this browser's storage, when the visitor asked to keep it.
   */
  persist() {
    const store = DeskPage.store();
    if (!this.kept || !store) {
      return;
    }
    try {
      store.setItem(DeskPage.CASE_KEY, JSON.stringify({savedOn: RtiRules.todayIso(), draft: this.draft}));
    } catch (error) {
      // Storage is full or blocked. The page keeps working; the case is just not kept.
      this.kept = false;
      this.el["keep-case"].checked = false;
    }
  }

  /**
   * Turn keeping the case in this browser on or off. Off also deletes the stored copy.
   *
   * :param on: True to keep the case.
   */
  keepCase(on) {
    this.kept = Boolean(on) && Boolean(DeskPage.store());
    this.el["keep-case"].checked = this.kept;
    if (this.kept) {
      this.persist();
      return;
    }
    const store = DeskPage.store();
    if (store) {
      store.removeItem(DeskPage.CASE_KEY);
    }
  }

  /**
   * Load the case kept in this browser, if there is one and every field passes the same
   * checks as the form. Anything else is ignored: stored text is data, never trusted.
   *
   * :return: True when a case was restored.
   */
  restoreCase() {
    const store = DeskPage.store();
    if (!store) {
      return false;
    }
    let raw = null;
    try {
      raw = JSON.parse(store.getItem(DeskPage.CASE_KEY) || "null");
    } catch (error) {
      return false;
    }
    const next = this.cleanDraft(raw && raw.draft);
    if (!next) {
      return false;
    }
    this.draft = next;
    this.kept = true;
    this.version += 1;
    this.render(true);
    return true;
  }

  /**
   * Rebuild a stored draft field by field through the form's own checks.
   *
   * :param stored: The stored draft, of any shape.
   * :return: A clean draft, or null when any part fails a check.
   */
  cleanDraft(stored) {
    const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
    if (!isObject(stored)) {
      return null;
    }
    const next = DeskPage.emptyDraft();
    const part = (name) => (isObject(stored[name]) ? stored[name] : {});
    const app = part("application");
    const filing = part("filing");
    const reply = part("reply");
    const appeal = part("appeal");
    const fields = {
      authorityLevel: app.authorityLevel, authorityName: app.authorityName, authorityAddress: app.authorityAddress,
      applicantName: app.applicantName, applicantAddress: app.applicantAddress, email: app.email, phone: app.phone,
      language: app.language, bpl: app.bpl, lifeOrLiberty: app.lifeOrLiberty,
      receivedOn: filing.receivedOn, viaApio: filing.viaApio, registrationNo: filing.registrationNo,
      replyStatus: reply.status, replyReceivedOn: reply.receivedOn,
      faaAddress: appeal.faaAddress, appealFiledOn: appeal.filedOn, appealDecisionOn: appeal.decisionOn,
    };
    for (const [field, value] of Object.entries(fields)) {
      if (value === undefined) {
        continue;
      }
      if (typeof value !== "string" && typeof value !== "boolean") {
        return null;
      }
      if (this.applyField(next, field, value)) {
        return null;
      }
    }
    if (next.filing.receivedOn && !RtiRules.computeDates(this.datesInput(next)).ok) {
      return null;
    }
    const texts = [
      [part("complaint").text, DeskPage.LIMITS.complaint, (text) => { next.complaint.text = text; }],
      [reply.text, DeskPage.LIMITS.replyText, (text) => { next.reply.text = text; }],
      [appeal.grounds, DeskPage.LIMITS.grounds, (text) => { next.appeal.grounds = text; }],
      [part("secondAppeal").grounds, DeskPage.LIMITS.grounds, (text) => { next.secondAppeal.grounds = text; }],
    ];
    for (const [value, limit, set] of texts) {
      if (value === undefined) {
        continue;
      }
      if (typeof value !== "string" || value.length > limit) {
        return null;
      }
      set(value);
    }
    next.complaint.isSample = part("complaint").isSample === true;
    if (app.questions !== undefined) {
      const list = app.questions;
      if (!Array.isArray(list) || list.length > DeskPage.LIMITS.questions) {
        return null;
      }
      for (const text of list) {
        if (typeof text !== "string" || text.length > DeskPage.LIMITS.question) {
          return null;
        }
      }
      next.application.questions = list.length ? [...list] : [""];
    }
    return next;
  }

  /**
   * Delete the case from this browser and clear the page.
   */
  forgetCase() {
    const store = DeskPage.store();
    if (store) {
      store.removeItem(DeskPage.CASE_KEY);
    }
    this.kept = false;
    this.lastExport = null;
    this.draft = DeskPage.emptyDraft();
    this.version += 1;
    this.el["export-status"].textContent = "";
    this.render(true);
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
    if (!DeskPage.DOCUMENTS.includes(kind)) {
      return {ok: false, reason: `document must be one of: ${DeskPage.DOCUMENTS.join(", ")}.`, field: "document"};
    }
    if (args.expectedVersion !== this.version) {
      return {ok: false, reason: `The draft changed since it was read (version ${this.version}, not ${args.expectedVersion}). Read it again and use the new version.`, field: "expectedVersion"};
    }
    const app = this.draft.application;
    if (kind === "deadlines_calendar") {
      return this.checkCalendar();
    }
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
    if (kind === "second_appeal") {
      return this.checkSecondAppeal(dates, steps, today);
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
  /**
   * Check that the second appeal can be saved.
   *
   * :param dates: The case's dates.
   * :param steps: The same dates by key.
   * :param today: Today's ISO date.
   * :return: The same shape as checkExport.
   */
  checkSecondAppeal(dates, steps, today) {
    const app = this.draft.application;
    const appeal = this.draft.appeal;
    if (!appeal.filedOn) {
      return {ok: false, reason: "Add the date the first appeal was filed (step 4). A second appeal follows a first appeal (Section 19(3)).", field: "appealFiledOn"};
    }
    const due = steps.first_appeal_decision_due;
    if (!appeal.decisionOn && due && due.date >= today) {
      return {ok: false, reason: `The first appeal's decision is not due until ${due.dateLabel}. A second appeal for no decision can be filed after that (Section 19(3)).`, field: "appealDecisionOn"};
    }
    if (!this.draft.secondAppeal.grounds.trim()) {
      return {ok: false, reason: "Write the grounds of the second appeal.", field: "grounds"};
    }
    const text = RtiRules.buildSecondAppeal(this.draft, dates, today);
    const last = steps.second_appeal_last_day;
    const fileName = `rti-second-appeal-${today}.txt`;
    return {
      ok: true,
      document: "second_appeal",
      fileName: fileName,
      words: RtiRules.countWords(text),
      characters: text.length,
      details: {
        "Document": "Second appeal (Section 19(3))",
        "To": `${app.authorityLevel === "state" ? "State" : "Central"} Information Commission`,
        "Appellant": app.applicantName,
        "First appeal": appeal.decisionOn ? `Decided, order received on ${RtiRules.label(appeal.decisionOn)}` : `Filed on ${RtiRules.label(appeal.filedOn)}, no order in time`,
        "Last day for the second appeal": last ? `${last.dateLabel}${last.date < today ? " (passed: the Commission may admit a late appeal for sufficient cause)" : ""}` : "",
        "File name": fileName,
      },
    };
  }

  /**
   * Check that the deadlines calendar can be saved.
   *
   * :return: The same shape as checkExport.
   */
  checkCalendar() {
    const built = RtiRules.buildCalendar(this.dates());
    if (!built.ok) {
      return built;
    }
    const today = RtiRules.todayIso();
    const fileName = `rti-deadlines-${today}.ics`;
    const details = {"Document": "Deadlines calendar (.ics), for any calendar app"};
    for (const step of this.dates().steps) {
      if (RtiRules.CALENDAR_STEPS[step.key] && step.daysFromToday >= 0) {
        details[step.label] = step.dateLabel;
      }
    }
    details["File name"] = fileName;
    return {
      ok: true,
      document: "deadlines_calendar",
      fileName: fileName,
      words: RtiRules.countWords(built.text),
      characters: built.text.length,
      events: built.events,
      details: details,
    };
  }

  /**
   * Build the text of one of the documents the page saves.
   *
   * :param kind: A name from DOCUMENTS.
   * :return: The text.
   */
  documentText(kind) {
    const today = RtiRules.todayIso();
    if (kind === "application") {
      return RtiRules.buildApplication(this.draft.application, today).text;
    }
    if (kind === "first_appeal") {
      return RtiRules.buildFirstAppeal(this.draft, this.dates(), today);
    }
    if (kind === "second_appeal") {
      return RtiRules.buildSecondAppeal(this.draft, this.dates(), today);
    }
    return RtiRules.buildCalendar(this.dates()).text;
  }

  exportDraft(args) {
    const check = this.checkExport(args);
    if (!check.ok) {
      return check;
    }
    const today = RtiRules.todayIso();
    const text = this.documentText(check.document);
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
    e["second-grounds"].addEventListener("input", () => this.setAppealGrounds({appeal: "second", grounds: e["second-grounds"].value}, {fromPage: true}));
    e["download-second"].addEventListener("click", () => this.download("second_appeal", e["second-status"]));
    e["download-calendar"].addEventListener("click", () => this.download("deadlines_calendar", e["calendar-status"]));
    e["keep-case"].addEventListener("change", () => this.keepCase(Boolean(e["keep-case"].checked)));
    e["forget-case"].addEventListener("click", () => this.forgetCase());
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
      const before = this.inkSnapshot();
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
      e["second-grounds"].value = d.secondAppeal.grounds;
      for (const id of ["authority-name", "applicant-email", "applicant-phone", "received-on", "reply-date", "appeal-filed-on", "appeal-decision-on"]) {
        e[id].setCustomValidity("");
      }
      this.renderQuestions();
      this.inkChanged(before);
    } else {
      this.renderHints();
    }
    e["sample-label"].hidden = !d.complaint.isSample;
    e["reply-date"].disabled = d.reply.status !== "received";
    this.renderChecks();
    e["keep-case"].checked = this.kept;
    this.renderTimeline();
    this.renderAppeal();
    this.renderCase();
  }

  /**
   * Draw what the case needs next, the reply's findings and the second appeal.
   */
  renderCase() {
    const e = this.el;
    const next = RtiRules.nextStep(this.draft);
    e["next-step"].textContent = next.message;
    e["next-step"].dataset.key = next.key;
    e["next-step"].dataset.urgent = String(next.daysLeft !== null && next.daysLeft <= 7);
    this.renderCount(next);
    this.renderRail(next);
    e["reply-findings"].replaceChildren();
    const review = this.replyReview();
    if (review && review.ok) {
      for (const finding of review.findings) {
        const item = this.doc.createElement("li");
        item.dataset.code = finding.code;
        item.textContent = `${finding.message} (Section ${finding.section})`;
        e["reply-findings"].append(item);
      }
    }
    const second = this.checkExport({document: "second_appeal", expectedVersion: this.version});
    e["second-status"].textContent = second.ok ? "Ready to save." : second.reason;
    e["second-preview"].textContent = RtiRules.buildSecondAppeal(this.draft, this.dates(), RtiRules.todayIso());
    e["calendar-status"].textContent = "";
  }

  /**
   * Show the days left to the next deadline beside the "what is due now" line.
   *
   * :param next: The result of RtiRules.nextStep.
   */
  renderCount(next) {
    const e = this.el;
    e["next-count"].hidden = next.daysLeft === null;
    if (next.daysLeft === null) {
      return;
    }
    const days = Math.abs(next.daysLeft);
    const unit = days === 1 ? "day" : "days";
    let label = `${unit} left`;
    if (next.daysLeft < 0) {
      label = `${unit} past the last day`;
    } else if (next.daysLeft === 0) {
      label = "days left: it is today";
    }
    this.tick(e["next-days"], String(days));
    e["next-days-label"].textContent = label;
    e["next-due"].textContent = `${next.daysLeft < 0 ? "It was" : "By"} ${RtiRules.label(next.due)}`;
    e["next-count"].dataset.urgent = String(next.daysLeft <= 7);
  }

  /**
   * Mark each step of the rail as done, current or still to come, and stretch the
   * rail's line up to the current step.
   *
   * :param next: The result of RtiRules.nextStep.
   */
  renderRail(next) {
    const d = this.draft;
    let current = DeskPage.RAIL_AT[next.key];
    if (current === undefined) {
      // No received date yet: the case is at the complaint, the application, or ready to file.
      const started = Boolean(d.complaint.text.trim()) || d.application.questions.some((text) => text.trim());
      const ready = this.checkExport({document: "application", expectedVersion: this.version}).ok;
      current = ready ? 2 : (started ? 1 : 0);
    }
    DeskPage.RAIL.forEach((id, index) => {
      const link = this.el[id];
      link.dataset.state = index < current ? "done" : (index === current ? "now" : "todo");
      if (index === current) {
        link.setAttribute("aria-current", "step");
      } else {
        link.removeAttribute("aria-current");
      }
    });
    this.el["rail-fill"].style.transform = `scaleX(${current / (DeskPage.RAIL.length - 1)})`;
  }

  /**
   * Write a short text and, when it replaces a different one, restart the element's
   * "tick" animation, so a count that changed is seen to change.
   *
   * :param element: The element.
   * :param text: The new text.
   */
  tick(element, text) {
    const old = element.textContent;
    if (old === text) {
      return;
    }
    element.textContent = text;
    if (old) {
      element.dataset.tick = element.dataset.tick === "a" ? "b" : "a";
    }
  }

  /**
   * Read the form's fields before an operation's result is written into them.
   *
   * :return: Each field's value and the questions, or null when changes are not marked,
   *   as while the page loads.
   */
  inkSnapshot() {
    if (!this.inkReady) {
      return null;
    }
    const values = {};
    for (const id of DeskPage.INK_FIELDS) {
      values[id] = this.el[id].value;
    }
    for (const id of DeskPage.INK_CHOICES) {
      values[id] = Boolean(this.el[id].checked);
    }
    return {values: values, questions: this.questionRows.map((row) => row.input.value)};
  }

  /**
   * Mark the fields an operation just changed, so the visitor sees what was written.
   * A field that was emptied is not marked.
   *
   * :param before: The result of inkSnapshot, taken before the fields were written.
   */
  inkChanged(before) {
    if (!before) {
      return;
    }
    const changed = [];
    for (const id of DeskPage.INK_FIELDS) {
      if (this.el[id].value && this.el[id].value !== before.values[id]) {
        changed.push(this.el[id]);
      }
    }
    for (const id of DeskPage.INK_CHOICES) {
      if (this.el[id].checked && !before.values[id]) {
        changed.push(this.el[id].parentElement || this.el[id]);
      }
    }
    this.questionRows.forEach((row, index) => {
      if (row.input.value && row.input.value !== before.questions[index]) {
        changed.push(row.input);
      }
    });
    this.ink(changed);
  }

  /**
   * Lay a short-lived mark over each given element. The marks sit in their own layer
   * above the page, so the form's layout never moves.
   *
   * :param nodes: The elements to mark.
   */
  ink(nodes) {
    const view = this.doc.defaultView;
    if (!nodes.length || !view || typeof view.requestAnimationFrame !== "function") {
      return;
    }
    view.requestAnimationFrame(() => {
      const layer = this.doc.createElement("div");
      layer.className = "ink-layer";
      layer.setAttribute("aria-hidden", "true");
      for (const node of nodes) {
        const box = node.getBoundingClientRect();
        if (!box.width || !box.height) {
          continue;
        }
        const mark = this.doc.createElement("span");
        mark.className = "ink-mark";
        mark.style.left = `${box.left + view.scrollX}px`;
        mark.style.top = `${box.top + view.scrollY}px`;
        mark.style.width = `${box.width}px`;
        mark.style.height = `${box.height}px`;
        layer.append(mark);
      }
      this.doc.body.append(layer);
      view.setTimeout(() => layer.remove(), DeskPage.INK_MS);
    });
  }

  /**
   * Draw one row per question, each with its text box, a remove button, its hints and
   * a count of them.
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
      const state = this.doc.createElement("span");
      state.className = "question-state";
      state.hidden = true;
      row.append(label, input, remove, hints, state);
      list.append(row);
      this.questionRows.push({input: input, hints: hints, state: state});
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
      const hints = text.trim() ? RtiRules.checkQuestion(text).hints : [];
      row.state.hidden = !text.trim();
      row.state.dataset.clear = String(hints.length === 0);
      this.tick(row.state, hints.length ? `${hints.length} hint${hints.length === 1 ? "" : "s"}` : "No hints");
      // Keep the hints already shown, so typing does not replay their entrance.
      const shown = Array.from(row.hints.children, (item) => item.dataset.code);
      if (shown.join() === hints.map((hint) => hint.code).join()) {
        // The same hints: only their words can change, such as a word count.
        hints.forEach((hint, index) => {
          if (row.hints.children[index].textContent !== hint.message) {
            row.hints.children[index].textContent = hint.message;
          }
        });
        return;
      }
      row.hints.replaceChildren();
      let entering = 0;
      for (const hint of hints) {
        const item = this.doc.createElement("li");
        item.textContent = hint.message;
        item.dataset.code = hint.code;
        if (!shown.includes(hint.code)) {
          item.dataset.enter = "true";
          item.style.animationDelay = `${entering * 70}ms`;
          entering += 1;
        }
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
    e["meter-words"].style.transform = `scaleX(${Math.min(1, c.words / c.wordLimit)})`;
    e["meter-words"].dataset.over = e["check-words"].dataset.over;
    let chars = `${c.portalCharacters} of ${c.portalCharLimit} characters`;
    if (c.portalBadCharacters.length) {
      chars += `. RTI Online's box will not take: ${c.portalBadCharacters.join(" ")}. Remove them, or upload the application as a PDF under "Supporting document".`;
    }
    e["check-chars"].textContent = chars;
    e["check-chars"].dataset.over = String(c.portalCharacters > c.portalCharLimit || c.portalBadCharacters.length > 0);
    e["meter-chars"].style.transform = `scaleX(${Math.min(1, c.portalCharacters / c.portalCharLimit)})`;
    e["meter-chars"].dataset.over = e["check-chars"].dataset.over;
    e["check-fee"].textContent = c.fee;
    e["check-where"].textContent = c.whereToFile;
    let hints = 0;
    for (const question of c.questions) {
      hints += question.hints.length;
    }
    e["check-hints"].dataset.over = String(hints > 0);
    this.tick(e["check-hints"], c.questions.length
      ? `${hints} hint${hints === 1 ? "" : "s"} on ${c.questions.length} question${c.questions.length === 1 ? "" : "s"}`
      : "No questions yet");
    e["preview-text"].textContent = RtiRules.buildApplication(this.draft.application, state.today.date).text;
  }

  /**
   * Show the deadlines: a chart of the time windows with today marked on it, and the
   * list of dates under it.
   */
  renderTimeline() {
    const list = this.el["timeline-list"];
    list.replaceChildren();
    const dates = this.dates();
    this.renderWindows(dates);
    if (!dates.ok) {
      this.el["timeline-message"].textContent = dates.reason;
      return;
    }
    this.el["timeline-message"].textContent = `Today is ${dates.todayLabel}.`;
    let next = null;
    for (const step of dates.steps) {
      const item = this.doc.createElement("li");
      item.dataset.key = step.key;
      item.dataset.when = step.daysFromToday < 0 ? "past" : (step.daysFromToday === 0 ? "today" : "future");
      item.dataset.kind = /_due$|_last_day$|_opens$/.test(step.key) ? "deadline" : "event";
      if (next === null && step.daysFromToday >= 0) {
        next = item;
        item.dataset.next = "true";
      }
      const when = this.doc.createElement("strong");
      when.textContent = step.dateLabel;
      const what = this.doc.createElement("span");
      what.className = "timeline-what";
      what.textContent = step.label;
      const note = this.doc.createElement("span");
      note.className = "timeline-note";
      note.textContent = `Section ${step.section}.${step.note ? ` ${step.note}` : ""}`;
      const relative = this.doc.createElement("span");
      relative.className = "timeline-days";
      relative.textContent = DeskPage.relativeDays(step.daysFromToday);
      item.append(when, what, note, relative);
      list.append(item);
    }
    list.dataset.allPast = String(next === null);
  }

  /**
   * Say how far a date is from today.
   *
   * :param days: The date minus today, in days.
   * :return: Such as "in 20 days", "today" or "10 days ago".
   */
  static relativeDays(days) {
    if (days > 0) {
      return `in ${days} day${days === 1 ? "" : "s"}`;
    }
    if (days < 0) {
      return `${-days} day${days === -1 ? "" : "s"} ago`;
    }
    return "today";
  }

  /**
   * Draw the deadlines chart: one bar per time window the Act gives, placed on one time
   * axis from the first date to the last, with a line at today. The list under the chart
   * carries the same dates as text.
   *
   * :param dates: The result of dates().
   */
  renderWindows(dates) {
    const e = this.el;
    e["timeline-chart"].hidden = !dates.ok;
    e["timeline-bands"].replaceChildren();
    if (!dates.ok) {
      return;
    }
    const at = {};
    let first = 0;
    let last = 0;
    for (const step of dates.steps) {
      at[step.key] = step;
      first = Math.min(first, step.daysFromToday);
      last = Math.max(last, step.daysFromToday);
    }
    const span = (last - first) || 1;
    const place = (days) => ((days - first) / span) * 100;
    for (const range of DeskPage.WINDOWS) {
      const end = at[range.end];
      const start = at[range.from.find((key) => at[key])];
      if (!end || !start || end.daysFromToday < start.daysFromToday) {
        continue;
      }
      const row = this.doc.createElement("div");
      row.className = "tl-row";
      const state = end.daysFromToday < 0 ? "closed" : (start.daysFromToday > 0 ? "ahead" : "open");
      row.dataset.state = state;
      const left = place(start.daysFromToday);
      const width = Math.max(place(end.daysFromToday) - left, 0.8);
      const name = this.doc.createElement("span");
      name.className = "tl-name";
      let status = `closed ${DeskPage.relativeDays(end.daysFromToday)}`;
      if (state === "open") {
        status = end.daysFromToday === 0 ? "last day today" : `${end.daysFromToday} day${end.daysFromToday === 1 ? "" : "s"} left`;
      } else if (state === "ahead") {
        status = `opens ${DeskPage.relativeDays(start.daysFromToday)}`;
      }
      name.textContent = `${range.name}: ${status}`;
      const bar = this.doc.createElement("span");
      bar.className = "tl-bar";
      bar.style.left = `${left}%`;
      bar.style.width = `${width}%`;
      bar.title = `${range.name}: ${start.dateLabel} to ${end.dateLabel}`;
      if (state === "open") {
        const gone = this.doc.createElement("span");
        gone.className = "tl-gone";
        const length = end.daysFromToday - start.daysFromToday;
        gone.style.transform = `scaleX(${length ? -start.daysFromToday / length : 1})`;
        bar.append(gone);
      }
      row.append(name, bar);
      e["timeline-bands"].append(row);
    }
    const today = Math.min(place(0), 99.7);
    e["timeline-today"].style.transform = `translateX(${today}%)`;
    e["timeline-today"].dataset.side = today > 60 ? "end" : "start";
    e["timeline-past"].style.transform = `scaleX(${today / 100})`;
    e["timeline-today-label"].textContent = `Today, ${dates.todayLabel.replace(/ \d{4}$/, "")}`;
    e["timeline-start"].textContent = dates.steps.reduce((a, b) => (b.daysFromToday < a.daysFromToday ? b : a)).dateLabel;
    e["timeline-end"].textContent = last > 0
      ? dates.steps.reduce((a, b) => (b.daysFromToday > a.daysFromToday ? b : a)).dateLabel
      : dates.todayLabel;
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
      this.el["export-status"].textContent = this.lastExport.document === "deadlines_calendar"
        ? `Saved ${this.lastExport.fileName}. Open it to add the dates to your calendar.`
        : `Saved ${this.lastExport.fileName}. File it yourself: see "Where to file" above.`;
    }
  }
}

DeskPage.page = new DeskPage(document);
DeskPage.page.restoreCase();
// From here on, fields an operation writes are marked on the page. Loading is not.
DeskPage.page.inkReady = typeof window !== "undefined";
