# AI Lead Intake & Triage

A working automation that turns a Google Form inquiry into a triaged lead, a spreadsheet row, and a ready-to-review reply draft for a human owner.

Built with **Google Forms + Apps Script + Make.com + Gemini 3.5 Flash Lite + Google Sheets + Gmail** — all on free tiers, with no credit card.

## What it does

1. A prospect submits a demo intake form.
2. A form-bound Apps Script trigger sends the answers as JSON to a Make custom webhook.
3. Make calls the Gemini API with a strict JSON schema.
4. Gemini returns six structured fields: `category`, `urgency`, `budget_fit`, `needs_review`, `summary`, and `suggested_reply`.
5. Make parses the response, appends a row to the **AI Triage** tab in Google Sheets, and emails the owner.
6. The email contains the triage **and a draft reply** — clearly marked as a draft. Nothing is auto-sent to the lead.
7. If the Gemini HTTP call fails, a separate error route logs the lead as **Needs manual review** and emails the owner, so the lead is not silently lost.

## Architecture

```mermaid
flowchart LR
    A["Google Form<br/>(demo data only)"] --> B["Apps Script<br/>onFormSubmit bridge"]
    B -->|"POST JSON"| C["Make Custom Webhook<br/>instant, no polling"]
    C --> D["HTTP request<br/>Gemini 3.5 Flash Lite"]
    D --> E["JSON Parse<br/>6 schema fields"]
    E --> F["Google Sheets<br/>AI Triage row<br/>Ready for review"]
    F --> G["Gmail alert to owner<br/>triage + draft reply"]

    D -. "HTTP call fails" .-> H["Fallback Sheets row<br/>Needs manual review"]
    H --> I["Fallback Gmail alert<br/>review manually"]
```

## Proof from the live build

These are screenshots from the actual test runs on December 18, 2026, using fake names, fake email addresses, and fake messages. No real client data was submitted.

### Demo intake form

The published Google Form has six questions and tells respondents to use sample details only.

<img src="docs/screenshots/11-form-intro-questions.png" alt="Top of the Concierge Lead Intake — Demo Google Form showing the title, sample-data notice, and the name, email, company, and inquiry questions" width="760">

<img src="docs/screenshots/12-form-budget-timeline.png" alt="Bottom of the demo Google Form showing the long-answer inquiry question, budget range choices, and timeline choices" width="760">

### Active scenario in Make

Modules 1–5 are the normal route (Webhook → HTTP → JSON Parse → Sheets → Gmail). Modules 6–7 are the fallback route attached to the HTTP module's error handler. The trigger is **Immediately as data arrives**, not polling.

<img src="docs/screenshots/09-scenario-active.png" alt="Make scenario Concierge Lead Intake — AI Triage toggled Active, showing success route modules 1 to 5 and fallback route modules 6 and 7 below" width="760">

### Normal lead → owner alert

<img src="docs/screenshots/01-normal-lead-email.png" alt="Gmail alert for Test Form Lead 4 with category, urgency, budget fit, summary, and suggested draft reply" width="760">

### Triage log in Google Sheets

Every row in the `AI Triage` tab is a fake test submission, including the one `Needs manual review` row from the forced-failure test. The screenshot is cropped to columns A–I (status and triage fields); columns J–K hold the summary and suggested draft reply.

<img src="docs/screenshots/13-sheet-triage-core.png" alt="Google Sheet AI Triage tab showing Ready for review rows and one Needs manual review row, with category, urgency, budget fit, and needs-review values" width="760">

### Deliberate failure → manual-review alert

The HTTP URL was temporarily pointed at a nonexistent model. The normal route was skipped and the fallback route wrote a `Needs manual review` row and sent this alert.

<img src="docs/screenshots/06-fallback-email.png" alt="Fallback Gmail alert titled Lead needs manual review — AI triage failed, showing the original fake lead details" width="760">

More screenshots: [urgent support lead](docs/screenshots/02-urgent-support-email.png), [spam lead](docs/screenshots/03-spam-lead-email.png), [vague lead](docs/screenshots/04-vague-lead-email.png), [fallback run in Make](docs/screenshots/05-fallback-run.png), [recovery run in Make](docs/screenshots/07-recovery-run.png), [quote-escaping test](docs/screenshots/08-escaping-test-email.png), [live activation lead](docs/screenshots/10-live-activation-email.png).

## What was verified live

Every row below was submitted through the real published Google Form and checked in Make, Gmail, and/or Sheets. Full details are in [`docs/TEST-LOG.md`](docs/TEST-LOG.md).

| Test | Result |
|---|---|
| Normal inquiry (inbox + appointments) | `Inbox & calendar management`, `High`, `Within range`, `needs_review: false`; draft asks a relevant question and quotes no price. |
| Urgent customer-support inquiry | `Customer support & answering`, `High`, `Within range`, `needs_review: false`; draft asks about daily volume. |
| Spam / SEO sales pitch | `Spam / not a fit`, `needs_review: true`, **empty** draft reply; lead still logged and alerted. |
| Vague inquiry (`I need help with my business.`) | `Other`, `Low`, `Unclear`, `needs_review: true`; no invented details; draft asks what tasks they need help with. |
| Forced Gemini failure | Normal route skipped; fallback Sheets row + fallback Gmail alert arrived with the original form details. |
| Restored after failure | Normal route worked again; fallback route skipped. |
| Message containing quotes | Succeeded after adding `escapeJSON()` around the mapped values. |
| Scenario activated | A live form submission produced the normal Gmail alert without clicking **Run once**. |

A separate prompt test in Google AI Studio showed why the schema matters: with **Structured outputs OFF**, the model added different extra fields on every run (`name`/`email`/`company`; `missing_info`; a nested `contact` object). With the JSON schema and `additionalProperties: false`, the API returned exactly the six required fields.

## Build notes: bugs found and fixed

This project was built step by step and tested after each change. The useful lessons came from what broke:

- **Polling vs webhook:** Make's Google Forms polling trigger has a 15-minute minimum on the Free plan — about 2,880 checks a month before doing any useful work. Replacing it with a custom webhook called from a form-bound Apps Script trigger costs nothing while idle and fires immediately.
- **Form-bound trigger gotcha:** the first bridge version assumed `e.namedValues` (which belongs to spreadsheet-bound triggers) and failed with `TypeError: Cannot read properties of undefined (reading 'Full name')`. The working version reads `e.response.getItemResponses()`.
- **Stale sample values:** after connecting the real form, summaries still described the original sample lead because the prompt body still contained static values. The form fields were mapped one by one; a second pass caught one leftover literal company name.
- **Structured output needs a schema:** asking for JSON in the prompt was not enough. The schema plus `additionalProperties: false` made the output stable enough to map reliably.
- **JSON escaping:** mapped values inserted into a hand-written JSON string can break when a message contains quotes or line breaks. Wrapping all six mapped fields in Make's `escapeJSON()` fixed it and was re-tested with a quoted message.
- **Failure handling:** without an error route, a failed Gemini call would stop the scenario and drop the lead. An error-handler route on the HTTP module now logs the lead for manual review and sends a separate alert.

## Cost and constraints

- Successful lead: **5 Make operations** (webhook, Gemini HTTP, JSON Parse, Sheets, Gmail). On Make Free's 1,000-credit monthly allowance that is roughly **200 successful leads/month**, assuming no other scenarios use the account.
- Webhook is instant and idle-cost-free.
- Google Forms, Sheets, Gmail, Apps Script, and the Gemini API are used on free tiers with no credit card.
- The Gemini free tier may use inputs to improve Google products. This demo uses only fake/sample data and should not receive real client information.

## Limitations

- The HTTP error route covers failed Gemini/HTTP calls. A hypothetical HTTP 200 with malformed body text would fail later at JSON Parse, which does not have its own error handler yet; the enforced response schema makes that unlikely but it is not claimed as covered.
- No automatic retries: a failed AI call becomes a manual-review row and alert.
- No authentication, CAPTCHA, or rate limiting on the demo form beyond Make's credit allowance.
- The demo is a portfolio build, not a production client-data system.

## Repository contents

```text
.
├── README.md
├── docs/
│   ├── DEMO-SCRIPT.md          # 60-second walkthrough plan
│   ├── TEST-LOG.md             # verified tests, bugs, limitations
│   └── screenshots/            # redacted proof from the live build
└── workflow/
    ├── README.md               # how the Make scenario is wired
    ├── apps-script-form-bridge.gs   # sanitized bridge (webhook URL redacted)
    ├── fallback-email.html
    ├── gemini-prompt.md
    ├── gemini-request-dynamic.json
    └── gemini-response-schema.json
```

## How to rebuild it

The wiring details are in [`workflow/README.md`](workflow/README.md). At a high level:

1. Create the six-question Google Form and link it to a Google Sheet.
2. In Apps Script, paste `workflow/apps-script-form-bridge.gs`, set your own `WEBHOOK_URL`, and add an **On form submit** trigger for `onFormSubmit`.
3. In Make, build the scenario: Custom webhook → HTTP request to Gemini → JSON Parse → Google Sheets → Gmail, with the raw body from `workflow/gemini-request-dynamic.json`. Keep the API key in the HTTP header and never commit it.
4. Add the `AI Triage` tab headers, map the Sheets columns, and map the Gmail alert fields.
5. Right-click the HTTP module and add the error-handler route for the fallback Sheets row and fallback Gmail alert.
6. Test with normal, urgent, spam, vague, and deliberately failing leads before activating.
