/* ==========================================================================
   LexPrime Legal Group — site configuration
   --------------------------------------------------------------------------
   This is the only file you need to edit to change where form submissions
   go. It must load before assets/js/app.js (it already does).
   ========================================================================== */
window.LEXPRIME_CONFIG = {
  /**
   * Where the contact and consultation forms POST their JSON payload.
   * Accepted values:
   *   'https://formspree.io/f/your-id'      – hosted form service
   *   'https://api.yourfirm.com/inquiries'  – your own API
   *   '/api/inquiries'                      – same-origin serverless function
   *
   * Leave empty ('') to fall back to a pre-filled email draft.
   * Plain http:// URLs are rejected; use https or a same-origin path.
   */
  formEndpoint: '',

  /** Used for the email fallback and every "email us" link. */
  fallbackEmail: 'info@lexprimelegal.com',

  /**
   * Used for the phone CTA and for the calendar (.ics) location.
   * Keep these two values in sync with the contact details in index.html.
   */
  phone: '0556413778',
  address: '123 Park Avenue, Suite 500, New York, NY 10017',

  /** Abort a form submission after this many milliseconds. */
  requestTimeout: 12000
};
