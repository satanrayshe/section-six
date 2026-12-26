// The reads this site shares with other agentic sites, through its action bridge.
// bridge/agent-manifest.json loads this module in a hidden frame on this site's origin,
// which has no RTI form, so it shares only the reads that need no page: quoting the Act,
// working out deadlines, checking questions and reviewing a reply's text. They return public facts and the
// caller's own input, so every site may use them ("*").
import { ReadActions } from "../js/read-actions.js";

/**
 * Shares lookup_section, compute_dates, check_questions and review_reply with any calling site.
 */
class BridgeActions {
  /**
   * Register the shared reads with the bridge's registry.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    const shared = {
      availability: "bridge",
      callerOrigins: ["*"],
    };
    for (const definition of ReadActions.definitions(shared)) {
      actions.register(definition);
    }
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
