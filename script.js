/* ─────────────────────────────────────────────────────────────────────
   EmailJS Contact Form — script.js
   Replace the three placeholders below with your own credentials.
   Get them free at https://www.emailjs.com
   ───────────────────────────────────────────────────────────────────── */

const EMAILJS_PUBLIC_KEY  = "YOUR_PUBLIC_KEY";
const EMAILJS_SERVICE_ID  = "YOUR_SERVICE_ID";
const EMAILJS_TEMPLATE_ID = "YOUR_TEMPLATE_ID";

/* How long to wait for a response before treating the request as failed.
   Without a timeout a hung network connection keeps the button disabled
   indefinitely because the Promise never settles.                       */
const SEND_TIMEOUT_MS = 10_000;

/* ─── EmailJS initialisation ─────────────────────────────────────────── */

/* Wrapped in try/catch so a blocked or unavailable CDN doesn't halt the
   rest of the script — the form stays visible and shows a clear message
   instead of silently doing nothing on submit.                           */
let emailjsReady = false;
try {
  emailjs.init({ publicKey: EMAILJS_PUBLIC_KEY });
  emailjsReady = true;
} catch {
  console.error("[EmailJS] SDK failed to load — is the CDN blocked?");
}

/* Warn immediately if placeholder credentials are still in place so
   the problem is obvious in the console before any send attempt.         */
const CREDENTIAL_PLACEHOLDERS = ["YOUR_PUBLIC_KEY", "YOUR_SERVICE_ID", "YOUR_TEMPLATE_ID"];
if ([EMAILJS_PUBLIC_KEY, EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID]
      .some(v => CREDENTIAL_PLACEHOLDERS.includes(v))) {
  console.warn("[EmailJS] Credentials not configured — replace the placeholder values at the top of script.js.");
}

/* ─── DOM references ─────────────────────────────────────────────────── */
const form         = document.getElementById("contactForm");
const submitBtn    = document.getElementById("submitBtn");
const btnText      = document.getElementById("btnText");
const btnLoading   = document.getElementById("btnLoading");
const charCount    = document.getElementById("charCount");
const charCounter  = document.getElementById("messageCounter");
const toast        = document.getElementById("toast");
const toastIcon    = document.getElementById("toastIcon");
const toastMessage = document.getElementById("toastMessage");
const themeToggle  = document.getElementById("themeToggle");
const messageField = document.getElementById("message");

let toastTimer   = null;
let isSubmitting = false; // blocks concurrent submissions

/* ─── Dark mode ──────────────────────────────────────────────────────── */
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("theme", theme);
}

(function initTheme() {
  const saved  = localStorage.getItem("theme");
  const system = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  applyTheme(saved || system);
})();

themeToggle.addEventListener("click", () => {
  applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
});

/* ─── Character counter ──────────────────────────────────────────────── */
messageField.addEventListener("input", () => {
  const len = messageField.value.length;
  charCount.textContent = len;
  charCounter.classList.toggle("near-limit", len >= 800 && len < 1000);
  charCounter.classList.toggle("at-limit",   len >= 1000);
});

/* ─── Validation ─────────────────────────────────────────────────────── */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function setGroupState(groupId, errorId, errorText) {
  const group = document.getElementById(groupId);
  const span  = document.getElementById(errorId);
  const valid = !errorText;
  group.classList.toggle("invalid", !valid);
  group.classList.toggle("valid",    valid);
  span.textContent = errorText || "";
  return valid;
}

function validateField(id) {
  const val = document.getElementById(id).value.trim();

  if (id === "name") {
    if (!val)           return setGroupState("nameGroup",    "nameError",    "Full name is required.");
    if (val.length < 2) return setGroupState("nameGroup",    "nameError",    "Name must be at least 2 characters.");
    return setGroupState("nameGroup", "nameError", "");
  }
  if (id === "email") {
    if (!val)                return setGroupState("emailGroup", "emailError", "Email address is required.");
    if (!EMAIL_RE.test(val)) return setGroupState("emailGroup", "emailError", "Please enter a valid email address.");
    return setGroupState("emailGroup", "emailError", "");
  }
  if (id === "subject") {
    if (!val)           return setGroupState("subjectGroup", "subjectError", "Subject is required.");
    if (val.length < 3) return setGroupState("subjectGroup", "subjectError", "Subject must be at least 3 characters.");
    return setGroupState("subjectGroup", "subjectError", "");
  }
  if (id === "message") {
    if (!val)            return setGroupState("messageGroup", "messageError", "Message is required.");
    if (val.length < 10) return setGroupState("messageGroup", "messageError", "Message must be at least 10 characters.");
    return setGroupState("messageGroup", "messageError", "");
  }
}

/* Bitwise & (not logical &&) ensures every field is evaluated so all
   errors appear at once rather than stopping at the first failure.       */
function validateAll() {
  return (
    validateField("name")    &
    validateField("email")   &
    validateField("subject") &
    validateField("message")
  );
}

/* Re-validate inline as the user types, but only after the field has
   already been marked invalid (avoids premature red borders).            */
["name", "email", "subject", "message"].forEach((id) => {
  const el      = document.getElementById(id);
  const groupId = id === "message" ? "messageGroup" : `${id}Group`;
  el.addEventListener("blur",  () => validateField(id));
  el.addEventListener("input", () => {
    if (document.getElementById(groupId).classList.contains("invalid")) validateField(id);
  });
});

/* ─── Toast notifications ────────────────────────────────────────────── */
function showToast(type, message) {
  clearTimeout(toastTimer);
  toast.className          = `toast ${type}`;
  toastIcon.textContent    = type === "success" ? "✓" : "✕";
  toastMessage.textContent = message;
  void toast.offsetWidth;  // force reflow so animation restarts on consecutive calls
  toast.classList.add("show");
  toastTimer = setTimeout(hideToast, 5000);
}

function hideToast() { toast.classList.remove("show"); }
toast.addEventListener("click", hideToast);

/* ─── Loading state ──────────────────────────────────────────────────── */
function setLoading(loading) {
  submitBtn.disabled = loading;
  btnText.hidden     = loading;
  btnLoading.hidden  = !loading;
  btnLoading.setAttribute("aria-hidden", String(!loading));
}

/* ─── Send with timeout ──────────────────────────────────────────────── */
/* Races the EmailJS request against a rejection timer so a hung network
   request cannot leave the submit button permanently disabled.           */
function sendWithTimeout(serviceId, templateId, params) {
  return Promise.race([
    emailjs.send(serviceId, templateId, params),
    new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error(`Request timed out after ${SEND_TIMEOUT_MS / 1000}s`)),
        SEND_TIMEOUT_MS
      )
    ),
  ]);
}

/* ─── Form submit ────────────────────────────────────────────────────── */
form.addEventListener("submit", async (e) => {
  e.preventDefault();

  /* Guard against duplicate submissions triggered by fast double-clicks
     or programmatic form.requestSubmit() calls.                         */
  if (isSubmitting) return;

  if (!validateAll()) {
    const firstInvalid = form.querySelector(".form-group.invalid input, .form-group.invalid textarea");
    if (firstInvalid) firstInvalid.focus();
    return;
  }

  if (!emailjsReady) {
    showToast("error", "Email service is unavailable. Please reload the page and try again.");
    return;
  }

  isSubmitting = true;
  setLoading(true);

  const templateParams = {
    from_name:  document.getElementById("name").value.trim(),
    from_email: document.getElementById("email").value.trim(),
    subject:    document.getElementById("subject").value.trim(),
    message:    document.getElementById("message").value.trim(),
    reply_to:   document.getElementById("email").value.trim(),
  };

  try {
    await sendWithTimeout(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, templateParams);
    showToast("success", "Message sent! We'll get back to you shortly.");
    resetForm();
  } catch (err) {
    console.error(
      "[EmailJS] Send failed:",
      err?.status != null ? `HTTP ${err.status} — ${err.text}` : err?.message ?? err
    );
    const userMsg = err?.message?.includes("timed out")
      ? "Request timed out. Check your connection and try again."
      : `Failed to send message (${err?.status ?? "network error"}). Please try again.`;
    showToast("error", userMsg);
  } finally {
    /* Runs unconditionally — on success, error, and timeout — so the
       button always returns to its default state.                       */
    isSubmitting = false;
    setLoading(false);
  }
});

/* ─── Reset ──────────────────────────────────────────────────────────── */
function resetForm() {
  form.reset();
  charCount.textContent = "0";
  charCounter.classList.remove("near-limit", "at-limit");
  ["nameGroup", "emailGroup", "subjectGroup", "messageGroup"].forEach(id =>
    document.getElementById(id).classList.remove("valid", "invalid")
  );
  ["nameError", "emailError", "subjectError", "messageError"].forEach(id =>
    document.getElementById(id).textContent = ""
  );
}
