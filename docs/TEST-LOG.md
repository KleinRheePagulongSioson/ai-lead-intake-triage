# Test log — AI Lead Intake & Triage

All submissions used fake names, fake email addresses, and sample messages. Times are local (UTC+8) on December 18, 2026.

## 1. Structured-output check (AI Studio)

Before wiring the API, the prompt was run three times in Google AI Studio with **Structured outputs OFF**.

- The six core fields were always present and classified correctly.
- Extra fields changed each run: one run added `name`, `email`, and `company`; another added `missing_info: []`; another added a nested `contact` object.

With `responseMimeType: "application/json"`, `responseJsonSchema`, and `additionalProperties: false`, the Make HTTP output returned **exactly** the six schema fields and no extras.

**Takeaway:** a prompt asking for JSON is not the same as a schema-enforced contract. The schema is what made the downstream JSON Parse and Sheets mapping stable.

## 2. End-to-end tests through the real Google Form

Each lead below was submitted through the published Google Form, went through Apps Script, Make, Gemini, JSON Parse, Google Sheets, and Gmail, and was checked in the Gmail alert and/or Make output.

| # | Test lead | What it tested | Observed result |
|---|---|---|---|
| 1 | Test Form Lead 4 / Test Form Co 4 | First fully dynamic end-to-end run | Category `Inbox & calendar management`, urgency `High`, budget `Within range`, `needs_review: false`. Summary and draft named the actual form lead, with no leftover placeholder text. |
| 2 | Urgent Support Test / Harbor Dental Clinic | An urgent non-inbox request | Category `Customer support & answering`, urgency `High`, budget `Within range`, `needs_review: false`. Draft asked about expected daily volume and quoted no price. |
| 3 | SEO Growth Team / RankFast Marketing | Spam / sales pitch | Category `Spam / not a fit`, `needs_review: true`, draft reply was an empty string. The lead was still logged and alerted, so a human sees it. |
| 4 | Vague Inquiry Test / Vague Test Co (`I need help with my business.`) | Too little information | Category `Other`, urgency `Low`, budget `Unclear`, `needs_review: true`. Summary invented no details; draft asked what specific tasks they needed help with. |
| 5 | Fallback Test / Fallback Test Co | Forced Gemini HTTP failure (temporarily changed HTTP URL to a nonexistent model) | Normal route skipped. Error route ran: Sheets row with status `Needs manual review`, contact fields from the form, fallback summary; Gmail received **"Lead needs manual review — AI triage failed"** with the original budget, timeline, and message. |
| 6 | Recovery Test / Recovery Test Co | Restored real Gemini URL | Normal route green, fallback skipped, normal Gmail alert and `Ready for review` row. |
| 7 | Escaping Test / Quote & Co | Double quotes inside the message (`Our manager said "please fix this today." ...`) | Normal route succeeded after wrapping the mapped values in Make's `escapeJSON()`. Summary mentioned inbox cleanup and appointment booking. |
| 8 | Live Activation Test / Live Test Co | Scenario active, no manual **Run once** | Scenario toggle showed **Active**. Fresh form submission produced the live Gmail alert at 3:41 AM with the correct summary and draft reply. |

## 3. Bugs found and fixed during the build

| Symptom | Cause | Fix |
|---|---|---|
| Apps Script failed with `TypeError: Cannot read properties of undefined (reading 'Full name')` | The script assumed a spreadsheet-bound trigger (`e.namedValues`), but this was a form-bound trigger. | Read `e.response.getItemResponses()` and map each question title to its answer. |
| Every summary still talked about the original sample lead ("Maria Santos / Bright Dental Studio") after the form was connected | The Gemini request body still contained the static sample lead. | Replaced the six sample values in the request body with mapped Webhook values. |
| Summary said "Bright Dental StudioTest Form Co 3" | One literal `Bright Dental Studio` remained in front of the mapped company field. | Removed the leftover literal and re-ran with a new form lead. |
| Quotes in a message could break the raw JSON request | Mapped values were interpolated directly into a hand-written JSON string. | Wrapped every mapped field with Make's `escapeJSON()` in the request body (`{{escapeJSON(1.name)}}`, etc.). Re-tested with quotes. |
| A failed HTTP call would stop the scenario and lose the lead | No error path existed on the HTTP module. | Added an error-handler route on HTTP: fallback Sheets row (`Needs manual review`) followed by a fallback Gmail alert. Forced an HTTP failure to verify it. |

## 4. What was not tested / limitations

- The error route covers failed HTTP calls from the Gemini request. A hypothetical HTTP 200 with malformed JSON would fail later at JSON Parse, which does not have its own error handler yet; the response schema makes that unlikely but it is not claimed as covered.
- No automatic retry is attempted on failure; the lead goes to manual review.
- The demo was tested with Google Forms, Sheets, Gmail, Make Free, and the Gemini API free tier only. Free-tier limits and quotas may change.
- The form is a demo intake, not a hardened public API endpoint: there is no authentication, CAPTCHA, or rate limiting beyond Make's credit allowance.
