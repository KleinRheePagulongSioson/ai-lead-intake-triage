# 60-second demo script

**Goal:** show the working flow, the human-in-the-loop rule, and the failure fallback without exposing keys, the webhook URL, or real personal data.

**Before recording**

- Close unrelated tabs and notifications.
- Have the published demo form, the Make scenario canvas, the Google Sheet `AI Triage` tab, and Gmail open.
- Use fake data only. Do not open Make's HTTP **Headers** section or Apps Script code.
- The scenario is live, so submitting the form will add a real row and send a real alert to the owner inbox. That is the point of the demo.

## Script and shots

| Time | Show on screen | Say |
|---|---|---|
| 0–8s | Form page | "A small service business gets inquiries like this one. Someone has to read each lead, classify it, log it, tell the owner, and draft a reply." |
| 8–18s | Fill and submit the form with a fake lead | "This demo form is connected to a Make scenario through a small Apps Script webhook bridge. I'll submit a fake lead who needs inbox help and wants to start next week." |
| 18–28s | Make canvas, active scenario | "The webhook fires immediately — no polling. Make calls Gemini 3.5 Flash Lite with a strict JSON schema, parses the response, adds a row to Google Sheets, and emails me." |
| 28–40s | Gmail alert, then Sheet row | "Here's the alert. It classified the lead, checked budget fit and urgency, summarized the request, and drafted a suggested reply. The draft is only for me to review — nothing is auto-sent to the lead." |
| 40–50s | Spam or vague email screenshot, then fallback screenshot | "I tested spam, vague requests, and an urgent support request. Spam and vague leads get flagged for review; spam gets no draft. If the AI call itself fails, a separate error route logs the lead as Needs manual review and emails me instead of losing it." |
| 50–60s | README architecture diagram / closing card | "The useful part isn't just the happy path. It's the strict schema, the fallback when the model call fails, and keeping a human between the AI and the customer." |

## Backup if the live form is slow or unavailable

If the form or API does not respond during recording, use the saved screenshots in `docs/screenshots/` and say: "Here is the verified run from the live test." Do not claim a live result that did not happen on camera.
