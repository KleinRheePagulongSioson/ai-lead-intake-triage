# Workflow files

This folder holds the sanitized, reusable parts of the **AI Lead Intake & Triage** build. The live Make scenario and private credentials stay out of this repository.

| File | What it is |
|---|---|
| `apps-script-form-bridge.gs` | Google Apps Script that runs on form submit and POSTs the answers as JSON to a Make webhook. The real webhook URL is redacted. |
| `gemini-prompt.md` | The triage prompt and the six-field response schema. |
| `gemini-response-schema.json` | The response schema on its own, for reference or reuse. |
| `gemini-request-dynamic.json` | The raw HTTP request body used in Make. `{{escapeJSON(1.field)}}` tokens are Make mapping expressions that point at the Webhook module and escape quotes/line breaks before inserting text into JSON. |
| `fallback-email.html` | The Raw HTML body used by the fallback Gmail alert. Bracketed placeholders are mapped from the Webhook in Make. |

## Make scenario shape

**Success route**

1. **Webhooks → Custom webhook**: trigger "Immediately as data arrives" (no polling).
2. **HTTP → Make a request**: `POST https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent`
   - Auth: none (API key goes in the `x-goog-api-key` header, stored privately in Make).
   - Body content type: `application/json`; Body input method: `JSON string`.
   - Request body: `gemini-request-dynamic.json`.
   - Parse response: Yes. Return error if HTTP request fails: Yes. Timeout: 40 seconds.
3. **JSON → Parse JSON**: parses `data.candidates[0].content.parts[0].text` (Make labels the first item `1` in its UI), producing six fields: `category`, `urgency`, `budget_fit`, `needs_review`, `summary`, `suggested_reply`.
4. **Google Sheets → Add a Row**: appends to the `AI Triage` tab with `Status = Ready for review` and the Webhook + JSON fields mapped into columns A–K.
5. **Gmail → Send an Email**: sends the owner an alert with the triage and a clearly labeled draft reply. The draft is **not** sent to the lead.

**Failure route (attached to HTTP module 2 only)**

If the Gemini HTTP call fails, Make runs the error-handler route instead of the normal downstream modules:

6. **Google Sheets → Add a Row**: appends a row with `Status = Needs manual review`, lead contact fields from Webhook, `Needs Review = true`, a static failure summary, and blank AI fields.
7. **Gmail → Send an Email**: sends the owner a separate "Lead needs manual review — AI triage failed" alert with the original form fields and message.

The fallback is intentionally a manual-review queue, not an automatic retry. A human decides what happens to the lead.

## Sheets tabs

- **Form Responses** — created automatically by Google Forms.
- **AI Triage** — 11 headers in row 1: `Status`, `Submitted At`, `Name`, `Email`, `Company`, `Category`, `Urgency`, `Budget Fit`, `Needs Review`, `Summary`, `Suggested Reply`.

## Cost notes

- A successful lead passes through five Make modules: webhook, Gemini HTTP, JSON Parse, Sheets, Gmail. That is five operations on Make Free's 1,000-credit monthly allowance (about 200 successful leads/month), assuming no other scenarios consume credits.
- The webhook costs nothing while idle because it is instant-trigger based, not a 15-minute polling trigger.
- A failed HTTP call skips the normal JSON Parse / Sheets / Gmail path and runs the two-module fallback route instead.

## Privacy notes

- Use fake/sample data only. The demo ran on the Gemini API free tier, whose inputs may be used to improve Google products.
- The Apps Script file in this repo has a placeholder URL. Keep your real webhook URL and API key out of screenshots, commits, and public posts.
- Do not screenshot Make's HTTP **Headers** section or the `WEBHOOK_URL` line in Apps Script.
