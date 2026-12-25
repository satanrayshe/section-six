// Registers the RTI desk's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
// Each action wraps an operation of the page object in js/desk-page.js, imported by the
// same URL index.html loads it from, so the page and the agents share one draft.
import { DeskPage } from "./js/desk-page.js";
import { ReadActions } from "./js/read-actions.js";

/**
 * Describes the desk's operations as actions the agents can call.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    ReadActions.pageReply = () => DeskPage.page.replyReview();
    actions.register(SiteActions.getDraftAction());
    for (const definition of ReadActions.definitions()) {
      actions.register(definition);
    }
    actions.register(SiteActions.fillFormAction());
    actions.register(SiteActions.setQuestionsAction());
    actions.register(SiteActions.setAppealGroundsAction());
    actions.register(SiteActions.exportDraftAction());
  }

  /**
   * Describe the read of the whole draft and the page's checks.
   *
   * :return: The action definition.
   */
  static getDraftAction() {
    return {
      name: "get_draft",
      description: "Read the RTI draft on this page: form fields, questions, dates, reply, appeal grounds, the page's checks (words, fee, where to file, hints), deadlines, whether each document can be saved, its version, and page facts with the partner link. Call it before answering about the draft, and again in each turn that needs it: the visitor also types in the form.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.getDraft,
    };
  }

  /**
   * Return a fresh copy of the page state.
   *
   * :return: The page state.
   */
  static getDraft() {
    return DeskPage.page.getState();
  }

  /**
   * Describe a text field of the form.
   *
   * :param limit: The most characters it takes.
   * :param description: What goes in it.
   * :return: The schema.
   */
  static textField(limit, description) {
    return {
      type: "string",
      maxLength: limit,
      description: description,
    };
  }

  /**
   * Describe the write that fills single fields of the form.
   *
   * :return: The action definition.
   */
  static fillFormAction() {
    const limits = DeskPage.LIMITS;
    return {
      name: "fill_form",
      description: "Call it only when the visitor asks or agrees. Sets the given form fields and leaves the rest; an empty string clears one. Use only details the visitor gave: never invent names, addresses, officers or dates. Returns the new state, or ok false with a reason.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          authorityLevel: {type: "string", enum: ["central", "state"], description: "Central or State public authority."},
          authorityName: SiteActions.textField(limits.authorityName, "Public authority."),
          authorityAddress: SiteActions.textField(limits.authorityAddress, "PIO's postal address."),
          applicantName: SiteActions.textField(limits.applicantName, "Applicant's name."),
          applicantAddress: SiteActions.textField(limits.applicantAddress, "Applicant's address."),
          email: SiteActions.textField(limits.email, "Applicant's email."),
          phone: SiteActions.textField(limits.phone, "Applicant's phone."),
          language: {type: "string", enum: ["en", "hi"], description: "Headings: English or Hindi."},
          bpl: {type: "boolean", description: "Below the poverty line, with a certificate."},
          lifeOrLiberty: {type: "boolean", description: "Concerns a person's life or liberty."},
          receivedOn: ReadActions.dateField("Date the office received the application."),
          viaApio: {type: "boolean", description: "Given to an Assistant PIO."},
          registrationNo: SiteActions.textField(limits.registrationNo, "Registration number."),
          replyStatus: {type: "string", enum: ["none", "received"], description: "Whether a reply came."},
          replyReceivedOn: ReadActions.dateField("Date the reply came."),
          faaAddress: SiteActions.textField(limits.faaAddress, "First Appellate Authority's address."),
          appealFiledOn: ReadActions.dateField("Date the first appeal was filed."),
          appealDecisionOn: ReadActions.dateField("Date the appeal decision came."),
        },
      },
      execute: SiteActions.fillForm,
    };
  }

  /**
   * Fill fields through the page's own operation.
   *
   * :param args: The validated arguments.
   * :return: The new state or the site's refusal.
   */
  static fillForm(args) {
    return DeskPage.page.fillForm(args);
  }

  /**
   * Describe the write that replaces the questions.
   *
   * :return: The action definition.
   */
  static setQuestionsAction() {
    return {
      name: "set_questions",
      description: "Call it only when the visitor asks or agrees. Replaces all questions in the application with this list, in order. Returns the new state with each question's hints, or ok false with a reason.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["questions"],
        properties: {
          questions: {
            type: "array",
            minItems: 1,
            maxItems: DeskPage.LIMITS.questions,
            items: {type: "string", maxLength: DeskPage.LIMITS.question},
            description: "All the questions, in order.",
          },
        },
      },
      execute: SiteActions.setQuestions,
    };
  }

  /**
   * Replace the questions through the page's own operation.
   *
   * :param args: {questions}.
   * :return: The new state or the site's refusal.
   */
  static setQuestions(args) {
    return DeskPage.page.setQuestions(args);
  }

  /**
   * Describe the write that sets the first appeal's grounds.
   *
   * :return: The action definition.
   */
  static setAppealGroundsAction() {
    return {
      name: "set_appeal_grounds",
      description: "Call it only when the visitor asks or agrees. Replaces the grounds of the first appeal, or of the second appeal, on the page. Returns the new state, or ok false with a reason.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["grounds"],
        properties: {
          grounds: SiteActions.textField(DeskPage.LIMITS.grounds, "The grounds, as numbered plain sentences."),
          appeal: {type: "string", enum: ["first", "second"], description: "Which appeal. Default first."},
        },
      },
      execute: SiteActions.setAppealGrounds,
    };
  }

  /**
   * Set the grounds through the page's own operation.
   *
   * :param args: {grounds}.
   * :return: The new state or the site's refusal.
   */
  static setAppealGrounds(args) {
    return DeskPage.page.setAppealGrounds(args);
  }

  /**
   * Describe the irreversible save of a document.
   *
   * :return: The action definition.
   */
  static exportDraftAction() {
    return {
      name: "export_draft",
      description: "Save the application, the first appeal, the second appeal or the deadlines calendar (.ics) as a file on the visitor's device. It files and sends nothing. In the turn you call it, first call website_get_draft and wait for its result: this needs its current version, and results from earlier turns are not kept. The browser asks the visitor to confirm. The site refuses a stale expectedVersion or missing parts, with the reason.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["document", "expectedVersion"],
        properties: {
          document: {type: "string", enum: DeskPage.DOCUMENTS, description: "Which document to save."},
          expectedVersion: {type: "integer", minimum: 0, description: "version from website_get_draft in this turn, or from a change made after it."},
        },
      },
      execute: SiteActions.exportDraft,
    };
  }

  /**
   * Save through the same operation as the page's own Download buttons.
   *
   * :param args: The visitor-confirmed arguments.
   * :return: The receipt, or {ok: false, reason} when the site refuses.
   */
  static exportDraft(args) {
    return DeskPage.page.exportDraft(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
