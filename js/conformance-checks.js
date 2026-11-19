// Runs the browser runtime's own guards against this site's published files, so anyone
// can watch the spec's section 6 checks pass or stop with a visible error. Nothing here
// calls an AI model or another site: every check uses the runtime functions that a live
// chat uses, with this site's network and manifest.
import { AgentNetwork, allowedDownstreamSly, filterSlyData, validateNetwork } from "../runtime/kernel.js";
import { manifestAllowsPeer, selectPeerRouter } from "../runtime/engine.js";
import { RemoteRegistry } from "../runtime/remote.js";
import { consumeAgentBudget, consumeRemoteBudget } from "../runtime/runner.js";

/**
 * The checks, each returning {id, title, passed, detail}.
 */
export class ConformanceChecks {
  /**
   * The partner this site may call, and an origin it must refuse.
   */
  static PARTNER = "https://sainath998.github.io";
  static STRANGER = "https://not-a-partner.example";

  /**
   * Run every check.
   *
   * :param config: The parsed section_six.network.json.
   * :param manifest: The parsed agent-manifest.json.
   * :return: The results, in spec order.
   */
  static run(config, manifest) {
    const results = [];
    for (const check of [
      ConformanceChecks.publishedNetwork,
      ConformanceChecks.invalidNetwork,
      ConformanceChecks.cycle,
      ConformanceChecks.budget,
      ConformanceChecks.deniedOrigin,
      ConformanceChecks.privateContext,
      ConformanceChecks.callerRouter,
    ]) {
      try {
        results.push(check(config, manifest));
      } catch (error) {
        results.push({id: check.name, title: check.name, passed: false, detail: `The check itself failed: ${error.message}`});
      }
    }
    return results;
  }

  /**
   * The published network validates and has a front agent with internal agents.
   */
  static publishedNetwork(config, manifest) {
    const network = new AgentNetwork(config, manifest.networks[0].name);
    const errors = validateNetwork(network).errors;
    const front = network.findFrontMan();
    const agents = (config.tools || []).map((agent) => agent.name);
    return {
      id: "published",
      title: "The published network loads and validates",
      passed: errors.length === 0 && front === manifest.networks[0].front_man && agents.length >= 2,
      detail: errors.length ? errors.join(" ") : `Front agent ${front}; agents: ${agents.join(", ")}.`,
    };
  }

  /**
   * A network that names an agent it does not define is refused before any model call.
   */
  static invalidNetwork(config, manifest) {
    const broken = JSON.parse(JSON.stringify(config));
    broken.tools[0].tools = [...(broken.tools[0].tools || []), "agent_that_does_not_exist"];
    const errors = validateNetwork(new AgentNetwork(broken, "broken_copy")).errors;
    return {
      id: "invalid",
      title: "An invalid network is stopped",
      passed: errors.length > 0,
      detail: errors.length ? `Runtime error: ${errors[0]}` : "The runtime accepted a network with a missing agent.",
    };
  }

  /**
   * A call chain that returns to a network already in it is stopped.
   */
  static cycle() {
    const registry = new RemoteRegistry({maxDepth: 5});
    const chain = ["https://satanrayshe.github.io::section_six", `${ConformanceChecks.PARTNER}::plainly_document_helper`];
    try {
      registry.checkCycle(chain, "https://satanrayshe.github.io", "section_six");
    } catch (error) {
      return {id: "cycle", title: "A composition cycle is stopped", passed: error.code === "COMPOSITION_CYCLE", detail: `Runtime error: ${error.message}`};
    }
    return {id: "cycle", title: "A composition cycle is stopped", passed: false, detail: "The runtime allowed a cycle."};
  }

  /**
   * Requests over the per-message limits are stopped.
   */
  static budget() {
    const now = Date.now();
    const agents = consumeAgentBudget({deadline: now + 90000, agentCalls: 24, maxAgentCalls: 24}, now);
    const remotes = consumeRemoteBudget({deadline: now + 90000, remoteCalls: 4, maxRemoteCalls: 4, peerCalls: new Map(), maxCallsPerPeer: 1}, "x::y", now);
    const late = consumeAgentBudget({deadline: now - 1, agentCalls: 0, maxAgentCalls: 24}, now);
    return {
      id: "budget",
      title: "An over-budget request is stopped",
      passed: Boolean(agents && remotes && late),
      detail: `Runtime messages: "${agents}"; "${remotes}"; "${late}".`,
    };
  }

  /**
   * The closed peer policy allows the listed partner and refuses any other origin.
   */
  static deniedOrigin(config, manifest) {
    const partner = manifestAllowsPeer(`${ConformanceChecks.PARTNER}/plainly-agent/plainly_document_helper`, manifest);
    const stranger = manifestAllowsPeer(`${ConformanceChecks.STRANGER}/some_network`, manifest);
    const source = manifest.networks[0].name;
    return {
      id: "denied",
      title: "A denied origin is stopped",
      passed: manifest.peer_policy.mode === "closed" && partner && !stranger,
      detail: stranger
        ? "The policy allowed an origin that is not listed."
        : `Runtime policy: ${new URL(ConformanceChecks.STRANGER).host} is not in ${source}'s allowed_peers; refusing to contact it. Allowed: ${(manifest.allowed_peers || []).join(", ")}.`,
    };
  }

  /**
   * Private context (sly_data) does not reach a partner unless a named field is allowed.
   */
  static privateContext(config, manifest) {
    const network = new AgentNetwork(config, manifest.networks[0].name);
    const front = network.getAgentSpec(network.findFrontMan());
    const privateData = {applicant_name: "Sample Applicant", applicant_address: "Sample address"};
    const sent = filterSlyData(privateData, allowedDownstreamSly(front) || []);
    const named = filterSlyData({...privateData, case_ref: "sample-1"}, ["case_ref"]);
    return {
      id: "sly",
      title: "Private context stays out of a partner call",
      passed: Object.keys(sent).length === 0 && Object.keys(named).length === 1 && named.case_ref === "sample-1",
      detail: `This network allows no sly_data fields downstream, so a partner gets ${JSON.stringify(sent)}. A network that names a field, such as case_ref, passes only that field: ${JSON.stringify(named)}.`,
    };
  }

  /**
   * A partner network runs on the caller's router; the partner's own router is ignored.
   */
  static callerRouter(config, manifest) {
    const caller = {baseUrl: manifest.llm_router.byok_router, mock: false};
    const chosen = selectPeerRouter(caller);
    return {
      id: "router",
      title: "A partner runs on the caller's router and key",
      passed: chosen.baseUrl === caller.baseUrl,
      detail: `A partner's network gets the caller's router (${chosen.baseUrl}), whatever its own manifest names. The visitor's key goes only to that router, never to the partner's site.`,
    };
  }
}
