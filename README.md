# Responsive Contact Form with EmailJS Integration

A fully client-side contact form I designed and built using HTML, CSS, and vanilla JavaScript. It delivers emails directly from the browser through the EmailJS API — no backend server, no Node.js, no PHP. Just clean front-end code that works.

---

## About This Project

I built this project to solve a real problem I kept running into on small client sites: they needed a working contact form, but setting up a mail server or backend just to forward a message felt like massive overkill. EmailJS gave me a way to send email entirely from the browser, and I designed the whole integration from scratch — the validation logic, the loading state management, the timeout handling, and the UX feedback system.

Everything in this project — the layout, the component structure, the JavaScript architecture, the dark mode system, the error handling — I wrote and debugged myself.

---

## Live Features

- **Zero-backend email delivery** — EmailJS SDK sends directly from the browser
- **Real-time field validation** — errors appear field-by-field as the user interacts, not all at once on submit
- **Animated toast notifications** — slide-in success and error messages with auto-dismiss
- **Robust loading state** — button disables and shows a spinner while sending; always resets correctly on success, failure, or timeout
- **10-second request timeout** — a hung network connection can never permanently lock the submit button
- **Duplicate submission guard** — fast double-clicks and programmatic re-submissions are blocked
- **Dark / Light mode** — auto-detects `prefers-color-scheme`, toggles manually, persists in `localStorage`
- **Character counter** — live count with colour warnings at 800 and 1000 characters
- **Accessible markup** — `aria-required`, `role="alert"` live regions, `aria-describedby` on every input, full keyboard navigation
- **CDN failure handling** — if the EmailJS SDK fails to load, the form shows a clear error instead of silently breaking
- **Fully responsive** — mobile-first layout, tested down to 320 px

---

## Technical Challenges I Solved

### 1. Submit button stuck in "Sending…" state
The original naive implementation called `emailjs.send()` and relied on the Promise resolving or rejecting. On a slow or dropped connection the Promise never settled — leaving the button disabled forever. I solved this by wrapping the send call in `Promise.race()` against a 10-second rejection timer so the `finally` block always executes.

### 2. CSS overriding the HTML `hidden` attribute
I used the `hidden` boolean attribute to toggle the button's text and spinner spans. The `.btn-loading { display: flex }` CSS rule has higher specificity than the browser's default `[hidden] { display: none }`, causing the spinner to be visible on page load. I fixed this by reinforcing the attribute in the CSS reset with `[hidden] { display: none !important }` — the same pattern used by normalize.css.

### 3. Showing all validation errors simultaneously
Using logical `&&` to combine field validators short-circuits — only the first failing field gets marked. I used bitwise `&` instead, which evaluates every operand without short-circuiting, so all invalid fields are highlighted at once.

### 4. CDN failure silent crash
The original EmailJS init was a bare IIFE. If the CDN was blocked (ad blocker, network error) the script halted on the `emailjs.init()` call, the submit listener was never attached, and the form appeared to work but sent nothing. I wrapped init in `try/catch` and track an `emailjsReady` flag — the handler checks it before attempting to send and shows a clear user message if the SDK is unavailable.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Markup | HTML5 (semantic, accessible) |
| Styles | CSS3 (custom properties, flexbox, CSS animations) |
| Logic | Vanilla JavaScript (ES2020+, async/await) |
| Email | EmailJS Browser SDK v4 |
| Hosting | Any static host (GitHub Pages, Netlify, Vercel) |

---

## Project Structure

```
emailjs-contact-form/
├── index.html    — semantic markup, inline SVG icons, SDK script tag
├── style.css     — design tokens, dark mode, animations, responsive layout
├── script.js     — validation, EmailJS integration, UX logic
└── README.md
```

---

## Setup

### 1. Create a free EmailJS account
Sign up at [emailjs.com](https://www.emailjs.com).

### 2. Connect an email service
Dashboard → **Email Services** → **Add New Service** → choose Gmail, Outlook, etc.
Copy the **Service ID** (format: `service_xxxxxxx`).

### 3. Create an email template
Dashboard → **Email Templates** → **Create New Template**.

Use these exact variable names so the form data maps correctly:

| Template variable | Value sent |
|---|---|
| `{{from_name}}` | Sender's full name |
| `{{from_email}}` | Sender's email address |
| `{{subject}}` | Message subject |
| `{{message}}` | Message body |
| `{{reply_to}}` | Reply-to address |

Copy the **Template ID** (format: `template_xxxxxxx`).

### 4. Get your Public Key
Dashboard → **Account** → **General** → copy the **Public Key**.

### 5. Add your credentials to `script.js`

Open `script.js` and replace the three lines at the top:

```js
const EMAILJS_PUBLIC_KEY  = "YOUR_PUBLIC_KEY";
const EMAILJS_SERVICE_ID  = "YOUR_SERVICE_ID";
const EMAILJS_TEMPLATE_ID = "YOUR_TEMPLATE_ID";
```

### 6. Open in a browser

No build step needed:

```bash
# Python 3
python -m http.server 8080

# Node
npx serve .
```

Or open `index.html` directly from the file system.

---

## Screenshots

> Add screenshots here after deploying.
> Recommended: one light mode, one dark mode, one mobile viewport, one with validation errors visible.

| Light mode | Dark mode |
|---|---|
| *(screenshot)* | *(screenshot)* |

---

## EmailJS Free Tier

| | Free plan |
|---|---|
| Emails / month | 200 |
| Email services | 2 |
| Templates | 2 |

Upgrade at [emailjs.com/pricing](https://www.emailjs.com/pricing/) for higher volume.

---

## Customisation

**Change the accent colour** — edit `--primary` in `style.css`:
```css
:root {
  --primary: #4f46e5; /* swap for any hex value */
}
```

**Adjust the character limit** — update `maxlength` in `index.html` and the thresholds in `script.js`:
```js
charCounter.classList.toggle("near-limit", len >= 800 && len < 1000);
charCounter.classList.toggle("at-limit",   len >= 1000);
```

---

## Future Improvements

- [ ] Honeypot field for basic spam protection
- [ ] Rate limiting on the client side (e.g. one submission per 60 seconds)
- [ ] reCAPTCHA v3 integration
- [ ] Success confirmation page / redirect
- [ ] File attachment support via EmailJS

---

## License

MIT — free to use, modify, and deploy for personal or commercial projects.
