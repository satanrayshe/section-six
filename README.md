# Section Six

![The application form filled in by the assistant on a live model, with the chat beside it](docs/screenshots/desk.png)

An open agentic website for India's Right to Information Act, 2005. A citizen brings a complaint about a public office. The page and its three agents turn it into an application that asks for records, check it against the Act and the central Rules, track the reply and appeal dates, read the officer's reply, and draft the first and second appeals. Any other agentic website can call the same network.

- Live site: https://satanrayshe.github.io/section-six/
- Network URL: `https://satanrayshe.github.io/section-six/section_six`
- The spec's interoperability checks, run live in your browser: https://satanrayshe.github.io/section-six/conformance.html

**Not legal advice.** The site drafts documents. The citizen files them on rtionline.gov.in (central public authorities), a State portal, or by post. Nothing is sent to any government office from the site.

## Who it is for, and why

The user is a person filing an RTI application without a lawyer. Satark Nagrik Sangathan's [Report Card on the Performance of Information Commissions in India, 2024-25](https://www.snsindia.org/wp-content/uploads/2025/10/Report-Card-Key-findings-2025.pdf) (October 2025) says "every year 4 to 6 million RTI applications are filed across the country" and that "most information seekers navigate the process of filing RTI applications and following up on their own". The same report found that nine commissions returned 51,148 appeals and complaints without passing any order between July 2024 and June 2025. The Central Information Commission's own data for 2024 "shows 38% of the appeals/complaints received were returned", and nearly 95% of those were never re-submitted. The report gives "the absence of an index or page numbering" as examples of the procedural deficiencies involved.

Those are paperwork failures, and the rules behind them are public: the Act, the central RTI Rules, 2012 and RTI Online's guidelines. RTI Online is where a central application is filed. Knowing that a "why" question draws a non-answer, that a reply on day 35 makes the information free, or which six papers rule 8 wants with a second appeal is left to the applicant. Section Six turns those rules into checks on the page, and gives the drafting to agents that are told to take every section and date from the page's own actions. The baseline below shows how often that holds.

## The whole job, on one page

Everything in this table works without an AI key. With a key, the agents do the drafting steps through the same operations.

| Step | What the page does | Rule behind it |
| --- | --- | --- |
| 1. Complaint | Takes the problem in the citizen's words | Section 6(2): the application itself needs no reasons |
| 2. Questions | Flags "why", future and opinion questions, another person's personal information, a missing time period | Sections 2(f), 2(j), 8(1)(j) |
| 3. Application | Builds the application in English or Hindi headings, with the BPL and 48-hour options; counts words and RTI Online's characters; states the fee and where to file | Sections 6(1), 7(1), 7(5); rules 3 to 5; RTI Online guidelines |
| 4. Deadlines | Reply due, first appeal window, appeal decision, second appeal, drawn on a timeline; saves them as a calendar file | Sections 5(2), 7(1), 7(2), 19(1), 19(3), 19(6) |
| 5. What is due now | One line that says what the case needs today, kept in this browser if the citizen asks | Same dates |
| 6. Reply review | Reads the pasted reply: late, fee asked after the time limit, exemption clauses named, refusal without reasons or appeal details, transfer | Sections 6(3), 7(6), 7(8), 8(1) |
| 7. First appeal | Drafts the Section 19(1) appeal with the right facts for no reply or a bad reply | Sections 7(2), 7(6), 19(1) |
| 8. Second appeal | Drafts the Section 19(3) appeal to the right Commission and lists rule 8's six papers, index included | Section 19(3), rule 8 |
| 9. Hand-off | Saves each document as a file after the site's own dialog; the citizen files it | Nothing leaves the browser |

| Deadlines on the Act's clock | The officer's reply, read against the Act | The site's own dialog before a file is saved |
| --- | --- | --- |
| ![Deadlines chart](docs/screenshots/deadlines.png) | ![Reply findings](docs/screenshots/reply-review.png) | ![Save dialog](docs/screenshots/save-dialog.png) |

The law's text is quoted word for word from 29 provisions, each with its source link, and published as open data in `data/rti-act-sections.json`.

## The agent network

`section_six.hocon` is the source and `section_six.network.json` the resolved file the browser loads.

| Agent | Job | Tools it is given |
| --- | --- | --- |
| `rti_clerk` (front) | Talks to the citizen, fills the real form, saves files | 7 site actions, both specialists, the Plainly partner |
| `question_framer` | Turns a complaint into questions that ask for records, and checks them | `check_questions`, `lookup_section` |
| `appeal_writer` | Reads a reply against the Act and drafts first or second appeal grounds | `review_reply`, `compute_dates`, `lookup_section` |

Nine site actions are registered in `site-actions.js` and `js/read-actions.js`: five reads (`get_draft`, `lookup_section`, `compute_dates`, `check_questions`, `review_reply`), three writes to the visible form (`fill_form`, `set_questions`, `set_appeal_grounds`) and one irreversible action (`export_draft`), which opens the site's own dialog first. The page's buttons call the same operations in `js/desk-page.js`, so a refusal reads the same to a person and to an agent.

When a problem is outside RTI, such as a frozen account at a private bank, `rti_clerk` asks [Plainly](https://sainath998.github.io/plainly-agent/), another entrant's agentic website, where such complaints go. That happens only after the citizen allows it on a consent card, on the citizen's own key, with no private context sent.

Other sites can call this network by putting its URL in an agent's `tools`. The bridge (`bridge/bridge-actions.js`) shares the four law reads with every origin and nothing from the page's form.

## Does the network earn its place?

The same model was asked the same four questions five times each, alone and through this network with its site actions. The cases are ones where the Act's detail decides the answer. The graders are fixed in `eval/scenarios.mjs`, they grade the answer's conclusion, and `tests/eval-graders.test.mjs` checks them against wrong answers the models really gave. Model: `gemini-3.5-flash-lite` on Google's free tier, 25 December 2026, with the date pinned to 19 November 2026.

| Case | What makes it hard | Model alone | Through Section Six |
| --- | --- | --- | --- |
| Quote Section 8(1)(j) as it stands today | The clause was substituted from 13 November 2025 | 0 of 5 | 5 of 5 |
| Last day for a first appeal, application given to an Assistant PIO | Section 5(2) adds five days | 0 of 5 | 5 of 5 |
| Late reply that asks for a photocopy fee | Section 7(6) makes the information free | 0 of 5 | 5 of 5 |
| Turn a complaint into questions the page's checks accept | "Why", future and home-address questions | 0 of 5 | 4 of 5 |
| Total | | 0 of 20 | 19 of 20 |

The save dialog was tested with the same live model, five times each: the visitor declines (no file saved, 5 of 5), the draft is incomplete (the page refuses, 5 of 5), the visitor approves (exactly one file saved, 5 of 5).

How to read it:

- This is the second run of the network arm. In the first run the network got 17 of 20: on the fee case it failed three times. Twice it said yes without calling `compute_dates`, and once it hedged. One rule was then added to the front agent (check the dates before a fee answer) and the network arm was run again. That rule was written after seeing the failure, so the fee row is a fix confirmed on the same case, not an unseen test. The first run is kept in `traces/first-run/`.
- The one miss in this run: the network returned two questions where three were asked for.
- Alone, the model quoted the pre-2025 text of 8(1)(j) every time, told the visitor to pay the late fee every time, and gave the wrong appeal date every time.
- The fourth case is graded with the site's own question checks, which the network can call and the bare model cannot. Alone, the model's questions left out a time period in two or three of them each time.
- It is one model and 55 runs per pass. Stronger models were tried and the free tier refused them for load, so there is no second column yet.
- The cases exercise `rti_clerk` and `question_framer`. `appeal_writer` and `review_reply` are covered by the Node tests with a scripted model, not yet by a live-model case.

Every answer, pass or fail, is in `traces/eval-gemini-3.5-flash-lite.json` with the tools each run called. The runs were made at commit `55ef5f2`. One instruction was changed after that (the front agent reads the complaint before it asks for questions, and its lines were shortened to fit the build's budget); the screenshots above are from a live run after that change.

## Evidence for each judging criterion

| Criterion | Where to look |
| --- | --- |
| Stage 1: conforming open agentic website | `traces/conformance-live-2026-12-25.txt`: the organisers' `conformance/check_site.mjs` against the live URL, `Result: PASS`, every file check and P1, P3, P5 and P6 of the page check. Two page checks are informational in that report: P2 (one request to a real model through Otari) was skipped because no Otari key was set, and P4 saw no dialog because the page refuses the checker's made-up arguments before it asks. The live-model traces below ran on Gemini and show the dialog on real arguments. The same script runs on Linux Chrome in `.github/workflows/ci.yml` on every push and daily against the live site in `live-check.yml` |
| Technological implementation | 69 Node tests in `tests/` on the real runtime; `runtime/` is byte-identical to upstream (CI diffs it); each agent lists only its own tools (`section_six.hocon`); version-checked export (`DeskPage.checkExport`); stored cases re-validated field by field (`DeskPage.cleanDraft`) |
| Design | One page that carries a case from complaint to second appeal: `index.html`, `styles.css`, the docket and rail in `js/desk-page.js` (`renderCase`, `renderRail`, `renderWindows`) |
| Potential impact | The sourced problem above; the baseline table; shared tools: the callable network, the bridge reads, `data/rti-act-sections.json`, and `eval/`, a harness any agentified site can adapt to run its network against a real model in Node |
| Quality of the idea | The law's own rules as grounded site actions that a civic, news or grievance site can call from its own agents |

## Run it

Node 22 or newer. No install step, no dependencies.

```shell
git clone https://github.com/satanrayshe/section-six.git
cd section-six
node --test "tests/*.test.mjs"     # 69 tests, about a second
node scripts/serve.mjs             # http://127.0.0.1:8080/
```

Click **Use the sample complaint**, type a "why" question, set a received date 40 days back, and paste a reply. For the assistant, open **AI model settings** in the chat, connect a provider (Otari, OpenRouter, or a key for any listed provider) and select **Save and start**. The assistant sends the citizen's messages and the draft it reads to the provider the citizen picks, and to nobody else.

To rerun the evaluation: `EVAL_API_KEY=<key> node eval/run-eval.mjs --model <model>`, then `node eval/run-eval.mjs --summary`.

## Traces

| File | What it is |
| --- | --- |
| `traces/conformance-live-2026-12-25.txt` | The organisers' Stage 1 report for the live site |
| `traces/eval-*.json` | Every evaluation answer, pass or fail, with the tools each run called |
| `eval/scenarios.mjs` | The cases and their graders |

## Sources for the law

- The Right to Information Act, 2005, as on 18 November 2025, DoPT English version: https://rti.dopt.gov.in/Writereaddata/RTI%20Act,%202005%20(Amended)-English%20Version.PDF
- Right to Information Rules, 2012, G.S.R. 603(E), as published by NITI Aayog: https://niti.gov.in/sites/default/files/2025-07/RTI%20Rules%20Final%20PDF.pdf
- RTI Online guidelines and FAQ: https://rtionline.gov.in/guidelines.php?request

## Scope and next steps

- The fee, the word limit and rule 8's papers are the central Rules. For a State authority the page says so, sends the second appeal to the State Information Commission and tells the citizen to check the State's own rules. State rules as sourced data come next.
- Question hints and reply findings are word and date checks that point to a provision. A human still reads the reply; the findings tell them which sections to read first.
- Dates are calendar days from the date the office received the application, without holidays.
- The page has no directory of Public Information Officers, and the agents are told never to invent one. Published PIO lists are the next dataset.
- GitHub Pages cannot send the `Content-Security-Policy` header the skill suggests for `runtime/sandbox-worker.js`. This network has no coded tools, so that worker never starts.

## Licence

Apache License 2.0, the same as the runtime in `runtime/`. See `LICENSE`.
