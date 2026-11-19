// The three reads that need no page: quote a provision, work out deadlines and check
// questions. site-actions.js offers them to this page's agents, and
// bridge/bridge-actions.js shares the same definitions with other agentic sites.
import { ActText } from "./act-text.js";
import { RtiRules } from "./rti-rules.js";

/**
 * Builds the read actions from the site's own rules and quoted text.
 */
export class ReadActions {
  /**
   * Describe every read, ready for actions.register().
   *
   * :param extra: Fields to add to each definition, such as availability and
   *   callerOrigins for the bridge.
   * :return: The action definitions.
   */
  static definitions(extra = {}) {
    return [
      {
        name: "lookup_section",
        description: "Quote one provision word for word with its source: the RTI Act 2005 (as on 18 Nov 2025), the central RTI Rules 2012 or the RTI Online rules. Call it before you state what the law says. Changes nothing.",
        effect: "read",
        inputSchema: {
          type: "object",
          additionalProperties: false,
          required: ["id"],
          properties: {
            id: {
              type: "string",
              enum: ActText.ids(),
              description: "Provision id.",
            },
          },
        },
        execute: ReadActions.lookupSection,
        ...extra,
      },
      {
        name: "compute_dates",
        description: "Work out RTI deadlines from the date the office received the application: reply due (7(1), 5(2)), first appeal (19(1)), appeal decision (19(6)) and second appeal (19(3)). Changes nothing. Returns ok false with a reason for impossible dates.",
        effect: "read",
        inputSchema: {
          type: "object",
          additionalProperties: false,
          required: ["receivedOn"],
          properties: {
            receivedOn: ReadActions.dateField("Date the office received the application."),
            viaApio: {type: "boolean", description: "Given to an Assistant PIO."},
            lifeOrLiberty: {type: "boolean", description: "Concerns a person's life or liberty."},
            replyReceivedOn: ReadActions.dateField("Date the reply came."),
            firstAppealFiledOn: ReadActions.dateField("Date the first appeal was filed."),
            firstAppealDecisionOn: ReadActions.dateField("Date the appeal decision came."),
          },
        },
        execute: ReadActions.computeDates,
        ...extra,
      },
      {
        name: "check_questions",
        description: "Check draft RTI questions without changing anything: hints for why, future or opinion questions, personal information (8(1)(j)), no time period, unfilled [brackets] and long questions. Hints are word checks, not rulings.",
        effect: "read",
        inputSchema: {
          type: "object",
          additionalProperties: false,
          required: ["questions"],
          properties: {
            questions: {
              type: "array",
              minItems: 1,
              maxItems: 20,
              items: {type: "string", maxLength: 1000},
              description: "The questions, in order.",
            },
          },
        },
        execute: ReadActions.checkQuestions,
        ...extra,
      },
    ];
  }

  /**
   * Describe a date argument.
   *
   * :param description: What the date is.
   * :return: The schema.
   */
  static dateField(description) {
    return {
      type: "string",
      maxLength: 10,
      description: `${description} YYYY-MM-DD.`,
    };
  }

  /**
   * Quote one provision.
   *
   * :param args: {id}.
   * :return: The provision with its source, or {ok: false, reason}.
   */
  static lookupSection(args) {
    const entry = ActText.find(args.id);
    if (!entry) {
      return {ok: false, reason: `No quoted provision has the id ${args.id}.`, field: "id"};
    }
    return {ok: true, ...entry};
  }

  /**
   * Work out deadlines.
   *
   * :param args: The compute_dates arguments.
   * :return: The result of RtiRules.computeDates.
   */
  static computeDates(args) {
    return RtiRules.computeDates(args);
  }

  /**
   * Check questions.
   *
   * :param args: {questions}.
   * :return: {ok: true, questions}: each question's number, text, words and hints.
   */
  static checkQuestions(args) {
    return {ok: true, questions: RtiRules.checkQuestions(args.questions)};
  }
}
