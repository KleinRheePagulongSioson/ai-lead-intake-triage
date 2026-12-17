/**
 * Concierge Lead Intake — Google Form → Make webhook bridge
 *
 * Bound to the form "Concierge Lead Intake — Demo".
 * Installable trigger: From form → On form submit → onFormSubmit
 *
 * IMPORTANT: A form-bound submit trigger gives e.response (FormResponse),
 * NOT e.namedValues (that belongs to spreadsheet-bound triggers).
 *
 * The live webhook URL is private and is intentionally redacted here.
 * Replace WEBHOOK_URL with your own Make custom webhook URL before deploying.
 * Do not commit the real webhook URL to a public repository.
 */
const WEBHOOK_URL = 'PASTE_YOUR_MAKE_WEBHOOK_URL_HERE';

function onFormSubmit(e) {
  const answers = {};
  const responses = e && e.response ? e.response.getItemResponses() : [];

  responses.forEach(function (itemResponse) {
    const title = itemResponse.getItem().getTitle();
    answers[title] = itemResponse.getResponse();
  });

  function text(key) {
    const value = answers[key];
    if (value === null || value === undefined) return '';
    return Array.isArray(value) ? value.join(', ').trim() : String(value).trim();
  }

  const data = {
    name: text('Full name'),
    email: text('Email address'),
    company: text('Company or business'),
    message: text('What do you need help with?'),
    budget: text('Budget range'),
    timeline: text('How soon do you need help?'),
    submittedAt: new Date().toISOString()
  };

  try {
    const response = UrlFetchApp.fetch(WEBHOOK_URL, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(data),
      muteHttpExceptions: true
    });
    Logger.log('Webhook %s: %s', response.getResponseCode(), response.getContentText());
  } catch (err) {
    Logger.log('Webhook error: %s', err);
  }
}
