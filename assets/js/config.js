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
   *
   * Note: a static host (GitHub Pages, S3, plain Netlify) cannot receive POST
   * requests. Use a form service or an API you control.
   */
  formEndpoint: '',

  /** Used for the email fallback and every "email us" link. */
  fallbackEmail: 'acherstella@gmail.com',

  /**
   * Used for the phone CTA and for the calendar (.ics) location.
   * Keep these two values in sync with the contact details in index.html.
   */
  phone: '+233556413778',
  address: 'Kasoa Ofaakor, Jei-River, CX-209 3146, Ghana',

  /** Abort a form submission after this many milliseconds. */
  requestTimeout: 12000
};
