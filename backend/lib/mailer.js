// backend/lib/mailer.js
import axios from "axios";

/*
  EmailJS REST API sender.

  We use the HTTP endpoint (port 443) rather than SMTP because Render's
  Free web services block outbound traffic on SMTP ports 25/465/587.
  HTTPS is never blocked, so this works on the Free plan.

  Required env vars on Render:
    EMAILJS_SERVICE_ID   — from EmailJS dashboard → Email Services
    EMAILJS_TEMPLATE_ID  — from EmailJS dashboard → Email Templates
    EMAILJS_PUBLIC_KEY   — from EmailJS dashboard → Account → General
    EMAILJS_PRIVATE_KEY  — optional; only if you enable "Server-side" API
                           access in Account → Security. Without it, the
                           default "Client-side" access still accepts
                           requests that include the public key.
    FRONTEND_URL         — already set; used to build the reset link

  The EmailJS template must have these variables:
    {{to_email}}    — recipient address
    {{name}}        — recipient's first name / full name
    {{reset_link}}  — the full URL the user clicks

  Template subject/body can be anything you like, e.g.:
    Subject: Reset your Emco password
    Body: Hi {{name}}, click here to reset: {{reset_link}}
*/

const EMAILJS_URL = "https://api.emailjs.com/api/v1.0/email/send";

function getConfig() {
  const serviceId = process.env.EMAILJS_SERVICE_ID;
  const templateId = process.env.EMAILJS_TEMPLATE_ID;
  const publicKey = process.env.EMAILJS_PUBLIC_KEY;
  const privateKey = process.env.EMAILJS_PRIVATE_KEY || "";
  return { serviceId, templateId, publicKey, privateKey };
}

export async function sendPasswordResetEmail({ to, fullName, token }) {
  const { serviceId, templateId, publicKey, privateKey } = getConfig();

  const frontend = String(
    process.env.FRONTEND_URL || "https://emcofastpay.online"
  ).replace(/\/$/, "");
  const resetLink = `${frontend}/reset-password?token=${encodeURIComponent(
    token
  )}`;
  const name = fullName?.trim() || "there";

  // If EmailJS isn't configured, log the link instead of throwing —
  // this lets you test the flow on a fresh deploy before adding keys.
  if (!serviceId || !templateId || !publicKey) {
    console.warn(
      "[mailer] EmailJS not configured (EMAILJS_SERVICE_ID / " +
        "EMAILJS_TEMPLATE_ID / EMAILJS_PUBLIC_KEY missing). " +
        "Logging reset link instead of sending."
    );
    console.log("[mailer:fallback] reset link:", resetLink);
    return { ok: true, fallback: true, resetLink };
  }

  const payload = {
    service_id: serviceId,
    template_id: templateId,
    user_id: publicKey,
    template_params: {
      to_email: to,
      name,
      reset_link: resetLink,
    },
  };

  // Private key is only needed when the API access mode is set to
  // "Server-side" or "Hybrid". Including it when present is harmless.
  if (privateKey) payload.accessToken = privateKey;

  try {
    const res = await axios.post(EMAILJS_URL, payload, {
      headers: { "Content-Type": "application/json" },
      timeout: 10000,
    });
    return { ok: true, status: res.status, data: res.data };
  } catch (err) {
    const status = err?.response?.status;
    const text = err?.response?.data;
    console.error(
      "[mailer] EmailJS send failed:",
      status || err.code || "network",
      typeof text === "string" ? text : JSON.stringify(text || err.message)
    );
    // Never throw — the forgot-password route must stay opaque.
    return { ok: false, status, error: text || err.message };
  }
}