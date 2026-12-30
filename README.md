# LexPrime Legal Group — website

A fast, dependency-free single-page site for a fictional Kasoa, Ghana law firm.
No build step, no CDN calls, no framework: plain HTML, CSS and JavaScript.

```
index.html              markup, metadata, inline SVG icon sprite
assets/css/styles.css   design tokens, layout, components, themes
assets/js/config.js     deployment settings (form endpoint, fallback email)
assets/js/app.js        navigation, dialogs, carousel, form handling
assets/img/*            optimised photography and portraits
```

## Run it locally

Any static file server works:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Deploy by uploading the repository root to any static host (Netlify, Vercel,
GitHub Pages, S3, nginx…). No configuration is required.

## Editing content

| What | Where |
| --- | --- |
| Form endpoint, fallback email | `assets/js/config.js` |
| Firm details, contact info, office hours | `index.html` (topbar, contact section, footer) + the JSON-LD block in `<head>`; keep `config.js` in sync |
| Practice-area copy, attorney bios, stat details | `DETAILS` object in `assets/js/app.js` |
| Colours, spacing, typography | CSS custom properties at the top of `styles.css` |
| Photography | `assets/img/` — `-sm.jpg` variants feed the `srcset` on attorney cards |
| Structured data | `application/ld+json` in `<head>` |

The images in `assets/img/` are AI-generated placeholders, not real people or
premises. Replace them with licensed photography before going live.

## Forms

Both forms validate in the browser and are wired through one transport layer in
`assets/js/app.js` (`CONFIG` at the top of the file).

**Default (no backend):** after validation the visitor's email client is opened
with the whole submission pre-filled, and the UI confirms that this happened.
Nothing is silently discarded and the site never claims a message was delivered
when it wasn't.

**To receive submissions server-side**, set `formEndpoint` in
`assets/js/config.js` — the only file you need to touch:

```js
window.LEXPRIME_CONFIG = {
  // https:// URL or a same-origin path such as '/api/inquiries'
  formEndpoint: 'https://formspree.io/f/your-id',
  fallbackEmail: 'acherstella@gmail.com',
  phone: '+233556413778',
  address: 'Kasoa Ofaakor, Jei-River, CX-209 3146, Ghana',
  requestTimeout: 12000
};
```

An `https://` URL or a same-origin path is accepted; anything else is ignored
with a console warning and the email fallback stays active. Requests are sent as
`application/json` and time out after 12 seconds; non-2xx responses show an
inline error plus a toast, and the form stays filled in.

`fallbackEmail` is used whenever the endpoint is unset or a submission fails.
`phone` and `address` feed the call CTA and calendar files — keep them in sync
with the visible contact details in `index.html`.

Inquiry payload:

```json
{
  "type": "inquiry",
  "name": "Jane Doe",
  "email": "jane@example.com",
  "phone": "+1 555 000 0000",
  "subject": "Commercial lease review",
  "practiceArea": "real-estate",
  "message": "…",
  "consent": true,
  "submittedAt": "2026-01-01T12:00:00.000Z",
  "page": "https://example.com/"
}
```

Consultation payload: same envelope with `"type": "consultation"` and
`area`, `attorney`, `urgency`, `date`, `time`, `mode`, `notes`.

## What's included

- **Design system** with light/dark themes (persisted, system-aware), fluid type,
  and a warm navy/brass palette.
- **Accessible dialogs** built on native `<dialog>`: focus handling, Escape,
  backdrop dismissal, scroll locking, labelled headings.
- **Three-step consultation booking** with per-step validation, past-date and
  Sunday guards, a review summary, and an `.ics` calendar download.
- **Testimonial carousel** with keyboard arrows, pointer swipe, labelled
  controls, and autoplay that pauses on hover, focus, or a hidden tab.
- **Progressive enhancement**: scroll reveals and counters only initialise when
  `IntersectionObserver` exists; content is never left invisible if JavaScript
  fails; the practice-area filter falls back to showing everything.
- **Zero external requests** — icons are an inline SVG sprite and the type stack
  is system-wide, so there is nothing to block or go stale.
- Respects `prefers-reduced-motion`, `prefers-contrast`, and prints cleanly.

## Before launch

1. Keep the address, phone and email in `index.html` and `config.js` in sync when they change.
2. Set `formEndpoint` in `assets/js/config.js` (or remove the promise of a reply
   "within one business day" if mailto-only is intended).
3. Swap the placeholder images for real photography with signed releases.
4. Update `og:image` to an absolute URL on your domain.
5. Add real social profiles and privacy/terms pages if the firm requires them.
