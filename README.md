# Section Six

An open agentic website for India's Right to Information Act, 2005. A citizen turns a complaint about a public office into an RTI application that asks for records, sees the deadlines the Act sets, and drafts a first appeal if no proper answer comes. An agent network fills in the real form on the page, and any other agentic website can call that network.

- Live site: https://satanrayshe.github.io/section-six/
- Network URL: `https://satanrayshe.github.io/section-six/section_six`
- How it works with other agents, with the spec's checks run live: https://satanrayshe.github.io/section-six/conformance.html

**Not legal advice.** The site drafts documents. The citizen files them on rtionline.gov.in (central public authorities), a State portal, or by post. Nothing is sent to any government office from the site.

![The RTI desk with the assistant beside it](docs/screenshots/desk.png)

## The problem

Any citizen can ask a public authority for information it holds (Section 3). Applications often come back empty or are refused for avoidable reasons:

- they ask the officer to explain ("why was this not done?") instead of asking for the records that hold the answer;
- they leave out a time period, so the officer does not know which records to search;
- they ask for another person's personal information, which Section 8(1)(j) has exempted since 13 Nov 2025;
- the citizen misses the 30-day first appeal window in Section 19(1), or does not know that no reply in 30 days counts as a refusal (Section 7(2)).

Section Six turns those rules into checks a first-time applicant can follow, and gives the drafting to agents that quote the Act instead of paraphrasing it.

## What it does

The page is a working RTI desk. Everything in this list works without an AI key:

1. **Complaint.** Describe the problem, or load the one sample complaint (labelled "Sample complaint" wherever it shows).
2. **Application.** A form for the authority (central or State), the applicant, the questions, Hindi or English headings, the BPL fee exemption and the 48-hour life-or-liberty request. Each question gets live hints, such as a "why" question or a missing time period, each pointing to the provision behind it.
3. **Checks.** Words counted the way rule 3 of the central RTI Rules, 2012 counts them (500, addresses excluded), characters and refused characters for RTI Online's 3000-character box, the fee, and where to file.
4. **Dates.** From the date the office received the application: reply due (30 days, 35 through an Assistant PIO, 48 hours for life or liberty), when a first appeal opens and its last day, the appeal decision date (30 days, 45 at most) and the second appeal's last day (90 days).
5. **First appeal.** Reply details, grounds, and a Section 19(1) appeal that cites Sections 7(2) and 7(6) when the time limit was missed.
6. **The Act.** Word-for-word text of 29 provisions (the Act, the central Rules and RTI Online's rules), each with its source link. The same text is published as open data in `data/rti-act-sections.json`.
7. **Save or print.** Download the application or the appeal as a text file, or print the application.

With an AI key, the assistant beside the form does the drafting:

- "The foot overbridge at my railway station has been shut since June. Turn this into RTI questions that ask for records." The front agent asks `question_framer`, which writes questions, checks them with the site's own `check_questions` action, fixes the hints, and returns them. The assistant puts them in the form when the visitor agrees.
- "My application reached the office 40 days ago and no reply came. What are my deadlines, and can you draft the grounds for a first appeal?" `appeal_writer` works out the dates with `compute_dates`, quotes Sections 7(1), 7(2) and 7(6) with `lookup_section`, and drafts the grounds.
- "My bank froze my account. Can RTI help?" RTI is the wrong route for a private bank, so the assistant asks the Plainly network (another agentic site) where such complaints go, after the visitor allows it on a consent card.
- "Save the application as a text file." The site's own dialog shows what will be saved and asks first.

![Question hints in the application form](docs/screenshots/application-hints.png)

## The agent network

`section_six.hocon` is the source; `section_six.network.json` is the same network resolved to JSON for the browser.

| Agent | Job | Calls |
| --- | --- | --- |
| `rti_clerk` (front) | Talks to the visitor, owns the page's actions, delegates | `question_framer`, `appeal_writer`, Plainly, site actions |
| `question_framer` | Turns a complaint into questions that ask for records, and checks them | `website_check_questions`, `website_lookup_section` |
| `appeal_writer` | Drafts first appeal grounds under Section 19(1) | `website_compute_dates`, `website_lookup_section` |

Site actions (`site-actions.js`, wrapping the page object in `js/desk-page.js`):

| Action | Effect | What it does |
| --- | --- | --- |
| `get_draft` | read | The draft, the page's checks, deadlines, whether each document can be saved, its version, and page facts |
| `lookup_section` | read | Word-for-word text of one provision with its source |
| `compute_dates` | read | Deadlines from a received date |
| `check_questions` | read | Hints on draft questions |
| `fill_form` | write | Sets fields of the visible form |
| `set_questions` | write | Replaces the questions in the visible form |
| `set_appeal_grounds` | write | Replaces the appeal grounds in the visible form |
| `export_draft` | irreversible | Saves the application or appeal as a file, after the site's dialog |

The page's own buttons and fields call the same operations as the actions, so the agents and the visitor follow one set of rules (`js/rti-rules.js`). An operation refuses bad input with `{ok: false, reason}` and changes nothing, and the agent passes the reason on. The export takes the draft's `expectedVersion`, so a visitor never confirms one draft and saves another.

The agents are told to state the law only from `lookup_section`, to take deadlines only from `compute_dates` or `get_draft`, never to invent names, addresses or officers, and never to add reasons to an application (Section 6(2) needs none).

## Open agentic web: how this site conforms

The site follows the [Worldwide Agentic Web MVP spec](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) and is built with the repository's `agentify-website` skill. Its browser runtime is in `runtime/`, copied unchanged.

| Spec section 6 check | Where |
| --- | --- |
| Publish a two-agent HOCON network and a manifest from an ordinary HTTPS host | Three agents in `section_six.hocon`; `agent-manifest.json`, `section_six.network.json` and `links.json` on GitHub Pages |
| Run it in the browser with the site's default router; BYOK if offered | Default router is hosted Otari; the settings panel takes any provider key or Connect with OpenRouter |
| Call an internal agent and a grounded capability | `rti_clerk` delegates to `question_framer`, which calls the registered site action `check_questions` (tested in `tests/network.test.mjs`) |
| Load a named network from a second origin after approval and run it locally | Plainly's `plainly_document_helper`, after the consent card |
| The second site never gets the key or changes the router | The partner runs on the caller's router and key (`selectPeerRouter`) |
| Private context does not reach the peer unless a field is allowed | The network allows no `sly_data` fields downstream; the test checks the partner gets `{}` |
| Visible errors for an invalid network, a cycle, an over-budget request and a denied origin | `conformance.html` runs the runtime's own guards on the published files and shows each result and message |

![The interoperability checks, run in the browser](docs/screenshots/conformance.png)

### Calling this network from another site

Put the network URL in one of your agent's `tools` and give it a label:

```hocon
"tools": ["https://satanrayshe.github.io/section-six/section_six"],
"link_labels": {"https://satanrayshe.github.io/section-six/section_six": "Section Six"}
```

Your visitor sees a consent card first. The network then runs in their browser on their key. The bridge (`bridge/bridge-actions.js`) shares three reads with every origin: `lookup_section`, `compute_dates` and `check_questions`. A calling site gets no access to this page's form or draft. If Section Six asks Plainly during that call, the calling site's visitor also gets a card for Plainly.

### Linked site: Plainly

- Network URL: `https://sainath998.github.io/plainly-agent/plainly_document_helper`, an independent agentic website that explains bank, electricity and rent letters.
- Before any contact, the consent card names Plainly, its host and the first 140 characters of the request. **Always allow** skips the card for that host until the page is reloaded.
- The assistant is told to send one short general question, with no names, emails, phone numbers or booking codes. The runtime does not filter the request, so the visitor checks it on the card.
- Plainly's network runs in this browser on the visitor's key. Plainly's bridge shares no actions with this site, so it answers from its instructions only. A call costs more tokens than the card's estimate.
- If Plainly is down or changes its network, the call fails with a visible error and the assistant says it got no answer.

![The consent card before the Plainly call](docs/screenshots/consent-card.png)

## Run it locally

ES modules need HTTP, not `file://`. From this folder:

```shell
# Any static server works for one site, for example:
npx --yes http-server -p 8080 -c-1 .
# Or the skill's server, which also sends the CORS header (run from the agentic-web repository root):
node skills/agentify-website/scripts/serve_site.mjs <path to section-six> --port 8080
```

Open http://127.0.0.1:8080/. To try the assistant, open **⚙ AI model settings**, select **Connect with OpenRouter** or paste a key for any listed provider, then **Save and start**. On `localhost` and `127.0.0.1` the runtime also keeps saved keys in a cookie that any local site can read, so use a key with a low spending limit. Afterwards select **Delete setup** under **Advanced settings (optional)** and close the tab: the tab keeps using the key until it is closed.

The assistant sends the visitor's messages, and the page data it reads (the draft, including names and addresses typed into the form), to the AI provider the visitor picks. It sends nothing to any government site.

## Tests

Node 22 or newer. No install step.

```shell
node --test "tests/*.test.mjs"
```

41 tests with the real runtime, a DOM stand-in built from `index.html`, and a scripted model. No model, partner or network request is real. They cover every action (refusals, limits, focus, the whole page before and after each read), the save dialog's words and details, the consent card's focus, the export matching the page's own button, delegation to a specialist that uses a site action, the partner call (decline means no contact; allow sends `{}` as private context; a second call is skipped), the bridge, the conformance checks, every deadline rule against dates worked out by hand, and the key words of each quoted provision. One model call sends about 6,800 characters of system prompt and 8,500 of tool definitions; the test fails above 16,000.

To rebuild the network after editing `section_six.hocon` or `agent-manifest.json` (from the agentic-web repository root):

```shell
node skills/agentify-website/scripts/build_network.mjs <path to section-six>/section_six.hocon --manifest <path to section-six>/agent-manifest.json
```

To rebuild the dataset after editing `js/act-text.js`: `node scripts/export-dataset.mjs`.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `styles.css`, `favicon.svg` | The RTI desk page |
| `js/desk-page.js` | The page object: the draft, the form's operations, rendering |
| `js/rti-rules.js` | Deadlines, counts, fee, question hints, and the application and appeal texts |
| `js/act-text.js` | The quoted provisions with their sources |
| `js/read-actions.js` | The three reads shared by the page and the bridge |
| `site-actions.js`, `site.js` | The page's actions, and the assistant's mount and save dialog |
| `section_six.hocon`, `section_six.network.json` | The agent network (source and resolved JSON) |
| `agent-manifest.json`, `links.json`, `agent-mcp.json`, `.well-known/` | Public agent files and discovery copies |
| `bridge/` | The page other sites load to use the shared reads |
| `runtime/` | The agentify-website browser runtime, unchanged |
| `conformance.html`, `js/conformance-*.js` | The live interoperability checks |
| `data/rti-act-sections.json` | The quoted provisions as open data |
| `tests/` | Node tests and the skill's DOM and model stand-ins |

## Sources

- The Right to Information Act, 2005, as on 18 November 2025, English version published by the Department of Personnel and Training: https://rti.dopt.gov.in/Writereaddata/RTI%20Act,%202005%20(Amended)-English%20Version.PDF
- Right to Information Rules, 2012, G.S.R. 603(E), 31 July 2012 (central Rules), as published by NITI Aayog: https://niti.gov.in/sites/default/files/2025-07/RTI%20Rules%20Final%20PDF.pdf
- RTI Online guidelines and FAQ: https://rtionline.gov.in/guidelines.php?request and https://rtionline.gov.in/faq.php

## Limits

- Not legal advice. The question hints are word checks that point to a provision; they are not rulings, and they miss cases.
- Fees and portal rules are for central public authorities. Each State makes its own rules; the site says so and does not list State fees.
- Dates are calendar days from the date the office received the application. The site does not count holidays, and shows the 48-hour limit as the second day after receipt.
- The site has no directory of Public Information Officers or their addresses. The agents are told not to invent them.
- Hindi changes the application's headings; the questions stay in the language they are written in. RTI Online's text box takes only Latin letters, digits and a few signs, so the checks tell the visitor to upload a Hindi application as a PDF instead.
- The drafting quality depends on the model the visitor picks. The tests check the network and the actions with a scripted model, not a live model's answers.
- From the agentify-website runtime: `write` actions run without a dialog (only `irreversible` ones ask), every agent can see every `website_*` tool, a partner that accepts the connection but never answers leaves the chat waiting until the page is reloaded, the consent card shows only the first 140 characters of a request, and the network file, instructions included, is public.
- GitHub Pages cannot set the `Content-Security-Policy` header the skill suggests for `runtime/sandbox-worker.js`. This network uses no coded tools, so the sandbox worker is never started.

## Licence

Apache License 2.0, the same as the runtime in `runtime/`. See `LICENSE`.
