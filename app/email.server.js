// Transactional email helper powered by Brevo REST API (v3/smtp/email).
// Zero extra dependencies — uses Node's built-in fetch.
//
// Required env vars:
//   BREVO_API_KEY            Brevo transactional API key (xkeysib-...)
//   BREVO_SENDER_EMAIL       Verified sender email address in Brevo
//   BREVO_SENDER_NAME        Optional sender display name (default: WS Diamond Ring Builder)
//   ADMIN_NOTIFICATION_EMAIL Admin inbox for new ticket / app alerts

const BREVO_EMAIL_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
const EMAIL_TIMEOUT_MS = 15000;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getBrevoConfig(env = process.env) {
  const apiKey = typeof env?.BREVO_API_KEY === "string" ? env.BREVO_API_KEY.trim() : "";
  const senderEmail =
    typeof env?.BREVO_SENDER_EMAIL === "string" ? env.BREVO_SENDER_EMAIL.trim() : "";
  const senderName =
    typeof env?.BREVO_SENDER_NAME === "string" && env.BREVO_SENDER_NAME.trim()
      ? env.BREVO_SENDER_NAME.trim()
      : "WS Diamond Ring Builder";
  const adminEmail =
    typeof env?.ADMIN_NOTIFICATION_EMAIL === "string"
      ? env.ADMIN_NOTIFICATION_EMAIL.trim()
      : "";
  const appUrl =
    typeof env?.SHOPIFY_APP_URL === "string"
      ? env.SHOPIFY_APP_URL.trim().replace(/\/+$/, "")
      : "";
  return { apiKey, senderEmail, senderName, adminEmail, appUrl };
}

export function isBrevoConfigured(env = process.env) {
  const { apiKey, senderEmail } = getBrevoConfig(env);
  return Boolean(apiKey && senderEmail);
}

/**
 * Sends a single transactional email via Brevo.
 * Never throws; returns `{ sent: boolean, reason: string }`.
 */
export async function sendBrevoEmail({
  to,
  toName,
  subject,
  htmlContent,
  textContent,
  replyTo,
  env = process.env,
  fetchImpl = fetch,
} = {}) {
  const cfg = getBrevoConfig(env);
  if (!cfg.apiKey) {
    return { sent: false, reason: "brevo-missing-api-key" };
  }
  if (!cfg.senderEmail) {
    return { sent: false, reason: "brevo-missing-sender-email" };
  }
  const recipient = typeof to === "string" ? to.trim() : "";
  if (!recipient) {
    return { sent: false, reason: "brevo-missing-recipient" };
  }

  const body = {
    sender: {
      name: cfg.senderName,
      email: cfg.senderEmail,
    },
    to: [toName ? { email: recipient, name: String(toName).trim() } : { email: recipient }],
    subject: String(subject || "Notification"),
    htmlContent: htmlContent || `<p>${escapeHtml(textContent || "")}</p>`,
    ...(textContent ? { textContent: String(textContent) } : {}),
    ...(replyTo?.email
      ? {
          replyTo: replyTo.name
            ? { email: String(replyTo.email).trim(), name: String(replyTo.name).trim() }
            : { email: String(replyTo.email).trim() },
        }
      : {}),
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EMAIL_TIMEOUT_MS);
  try {
    const response = await fetchImpl(BREVO_EMAIL_ENDPOINT, {
      method: "POST",
      headers: {
        "api-key": cfg.apiKey,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) {
      console.error("[email.server] Brevo rejected email", response.status);
      return { sent: false, reason: `brevo-status-${response.status}` };
    }
    return { sent: true, reason: "brevo-ok" };
  } catch (error) {
    console.error("[email.server] Brevo send failed", error?.message || error);
    return {
      sent: false,
      reason: error?.name === "AbortError" ? "brevo-timeout" : "brevo-error",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendSupportTicketAdminEmail(ticket, env = process.env) {
  const cfg = getBrevoConfig(env);
  if (!cfg.adminEmail) {
    return { sent: false, reason: "brevo-missing-admin-email" };
  }
  const adminUrl = cfg.appUrl ? `${cfg.appUrl}/admin/tickets` : "";
  const subject = `[Ticket ${ticket.ticketId}] New support request from ${ticket.shop}`;
  const textContent = [
    `New support ticket submitted:`,
    `Ticket ID: ${ticket.ticketId}`,
    `Shop: ${ticket.shop}`,
    `From: ${ticket.name} <${ticket.email}>`,
    `Status: ${ticket.status}`,
    ``,
    ticket.message,
    ...(adminUrl ? [``, `Manage in Super Admin: ${adminUrl}`] : []),
  ].join("\n");

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 600px;">
      <h2 style="margin: 0 0 12px;">New Support Ticket · ${escapeHtml(ticket.ticketId)}</h2>
      <p style="margin: 0 0 6px;"><strong>Shop:</strong> ${escapeHtml(ticket.shop)}</p>
      <p style="margin: 0 0 6px;"><strong>Merchant:</strong> ${escapeHtml(ticket.name)} (${escapeHtml(ticket.email)})</p>
      <p style="margin: 0 0 12px;"><strong>Status:</strong> ${escapeHtml(ticket.status)}</p>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; white-space: pre-wrap;">${escapeHtml(ticket.message)}</div>
      ${adminUrl ? `<p style="margin: 16px 0 0;"><a href="${escapeHtml(adminUrl)}" style="background:#111827;color:#ffffff;padding:8px 14px;border-radius:6px;text-decoration:none;font-size:14px;">Open Support Tickets</a></p>` : ""}
    </div>
  `;

  return sendBrevoEmail({
    to: cfg.adminEmail,
    subject,
    htmlContent,
    textContent,
    replyTo: { email: ticket.email, name: ticket.name },
    env,
  });
}

export async function sendSupportTicketUserConfirmation(ticket, env = process.env) {
  const subject = `We received your support request (${ticket.ticketId})`;
  const textContent = [
    `Hi ${ticket.name},`,
    ``,
    `Thank you for contacting WS Diamond Ring Builder support. We have logged your request and our team will reply soon.`,
    ``,
    `Ticket ID: ${ticket.ticketId}`,
    `Store: ${ticket.shop}`,
    `Your message:`,
    ticket.message,
  ].join("\n");

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 600px;">
      <p>Hi ${escapeHtml(ticket.name)},</p>
      <p>Thank you for contacting <strong>WS Diamond Ring Builder</strong> support. We have received your message and our team will get back to you shortly.</p>
      <p style="margin: 12px 0 6px;"><strong>Ticket ID:</strong> ${escapeHtml(ticket.ticketId)}</p>
      <p style="margin: 0 0 12px;"><strong>Store:</strong> ${escapeHtml(ticket.shop)}</p>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; white-space: pre-wrap;">${escapeHtml(ticket.message)}</div>
    </div>
  `;

  return sendBrevoEmail({
    to: ticket.email,
    toName: ticket.name,
    subject,
    htmlContent,
    textContent,
    env,
  });
}

export async function sendAppInstallAdminEmail(
  { shop, name, email, reinstalled = false } = {},
  env = process.env,
) {
  const cfg = getBrevoConfig(env);
  if (!cfg.adminEmail || !shop) {
    return { sent: false, reason: "brevo-missing-admin-email" };
  }
  const eventLabel = reinstalled ? "App Reinstalled" : "New App Install";
  const adminUrl = cfg.appUrl ? `${cfg.appUrl}/admin/shops` : "";
  const subject = `[${eventLabel}] ${shop}`;
  const textContent = [
    `${eventLabel}: ${shop}`,
    ...(name ? [`Store name: ${name}`] : []),
    ...(email ? [`Store email: ${email}`] : []),
    ...(adminUrl ? [``, `View in Super Admin: ${adminUrl}`] : []),
  ].join("\n");

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 600px;">
      <h2 style="margin: 0 0 12px;">${escapeHtml(eventLabel)}</h2>
      <p style="margin: 0 0 6px;"><strong>Shop:</strong> ${escapeHtml(shop)}</p>
      ${name ? `<p style="margin: 0 0 6px;"><strong>Store Name:</strong> ${escapeHtml(name)}</p>` : ""}
      ${email ? `<p style="margin: 0 0 12px;"><strong>Email:</strong> ${escapeHtml(email)}</p>` : ""}
      ${adminUrl ? `<p style="margin: 16px 0 0;"><a href="${escapeHtml(adminUrl)}" style="background:#111827;color:#ffffff;padding:8px 14px;border-radius:6px;text-decoration:none;font-size:14px;">View Installed Stores</a></p>` : ""}
    </div>
  `;

  return sendBrevoEmail({ to: cfg.adminEmail, subject, htmlContent, textContent, env });
}

export async function sendAppUninstallAdminEmail(
  { shop, name, email } = {},
  env = process.env,
) {
  const cfg = getBrevoConfig(env);
  if (!cfg.adminEmail || !shop) {
    return { sent: false, reason: "brevo-missing-admin-email" };
  }
  const adminUrl = cfg.appUrl ? `${cfg.appUrl}/admin/shops` : "";
  const subject = `[App Uninstalled] ${shop}`;
  const textContent = [
    `App uninstalled: ${shop}`,
    ...(name ? [`Store name: ${name}`] : []),
    ...(email ? [`Store email: ${email}`] : []),
    ...(adminUrl ? [``, `View in Super Admin: ${adminUrl}`] : []),
  ].join("\n");

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 600px;">
      <h2 style="margin: 0 0 12px;">App Uninstalled</h2>
      <p style="margin: 0 0 6px;"><strong>Shop:</strong> ${escapeHtml(shop)}</p>
      ${name ? `<p style="margin: 0 0 6px;"><strong>Store Name:</strong> ${escapeHtml(name)}</p>` : ""}
      ${email ? `<p style="margin: 0 0 12px;"><strong>Email:</strong> ${escapeHtml(email)}</p>` : ""}
      ${adminUrl ? `<p style="margin: 16px 0 0;"><a href="${escapeHtml(adminUrl)}" style="background:#111827;color:#ffffff;padding:8px 14px;border-radius:6px;text-decoration:none;font-size:14px;">View Installed Stores</a></p>` : ""}
    </div>
  `;

  return sendBrevoEmail({ to: cfg.adminEmail, subject, htmlContent, textContent, env });
}

export async function sendPlanChangeAdminEmail(
  { shop, planName, status, previousStatus } = {},
  env = process.env,
) {
  const cfg = getBrevoConfig(env);
  if (!cfg.adminEmail || !shop) {
    return { sent: false, reason: "brevo-missing-admin-email" };
  }
  const adminUrl = cfg.appUrl ? `${cfg.appUrl}/admin/shops` : "";
  const subject = `[Plan Update] ${shop} — ${status || "UPDATED"}`;
  const textContent = [
    `Subscription updated for ${shop}`,
    ...(planName ? [`Plan: ${planName}`] : []),
    ...(previousStatus ? [`Previous Status: ${previousStatus}`] : []),
    `New Status: ${status || "UPDATED"}`,
    ...(adminUrl ? [``, `View in Super Admin: ${adminUrl}`] : []),
  ].join("\n");

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 600px;">
      <h2 style="margin: 0 0 12px;">Subscription / Plan Update</h2>
      <p style="margin: 0 0 6px;"><strong>Shop:</strong> ${escapeHtml(shop)}</p>
      ${planName ? `<p style="margin: 0 0 6px;"><strong>Plan:</strong> ${escapeHtml(planName)}</p>` : ""}
      ${previousStatus ? `<p style="margin: 0 0 6px;"><strong>Previous Status:</strong> ${escapeHtml(previousStatus)}</p>` : ""}
      <p style="margin: 0 0 12px;"><strong>New Status:</strong> ${escapeHtml(status || "UPDATED")}</p>
      ${adminUrl ? `<p style="margin: 16px 0 0;"><a href="${escapeHtml(adminUrl)}" style="background:#111827;color:#ffffff;padding:8px 14px;border-radius:6px;text-decoration:none;font-size:14px;">View Stores</a></p>` : ""}
    </div>
  `;

  return sendBrevoEmail({ to: cfg.adminEmail, subject, htmlContent, textContent, env });
}

export async function sendTicketReplyEmail(
  { ticket, replyMessage, staffEmail } = {},
  env = process.env,
) {
  if (!ticket?.email || !replyMessage) {
    return { sent: false, reason: "brevo-missing-reply-data" };
  }
  const subject = `Re: [${ticket.ticketId}] WS Diamond Ring Builder Support`;
  const textContent = [
    `Hi ${ticket.name},`,
    ``,
    replyMessage,
    ``,
    `— WS Diamond Ring Builder Support`,
    `Ticket ID: ${ticket.ticketId}`,
  ].join("\n");

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 600px;">
      <p>Hi ${escapeHtml(ticket.name)},</p>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; white-space: pre-wrap;">${escapeHtml(replyMessage)}</div>
      <p style="color: #475569; font-size: 13px; margin-top: 14px;">— WS Diamond Ring Builder Support · Ticket ${escapeHtml(ticket.ticketId)}</p>
    </div>
  `;

  return sendBrevoEmail({
    to: ticket.email,
    toName: ticket.name,
    subject,
    htmlContent,
    textContent,
    replyTo: staffEmail ? { email: staffEmail } : undefined,
    env,
  });
}


export async function sendAppInstallAdminEmail(
  { shop, name, email, reinstalled = false } = {},
  env = process.env,
) {
  const cfg = getBrevoConfig(env);
  if (!cfg.adminEmail || !shop) {
    return { sent: false, reason: "brevo-missing-admin-email" };
  }
  const eventLabel = reinstalled ? "App Reinstalled" : "New App Install";
  const adminUrl = cfg.appUrl ? `${cfg.appUrl}/admin/shops` : "";
  const subject = `[${eventLabel}] ${shop}`;
  const textContent = [
    `${eventLabel}: ${shop}`,
    ...(name ? [`Store name: ${name}`] : []),
    ...(email ? [`Store email: ${email}`] : []),
    ...(adminUrl ? [``, `View in Super Admin: ${adminUrl}`] : []),
  ].join("\n");

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 600px;">
      <h2 style="margin: 0 0 12px;">${escapeHtml(eventLabel)}</h2>
      <p style="margin: 0 0 6px;"><strong>Shop:</strong> ${escapeHtml(shop)}</p>
      ${name ? `<p style="margin: 0 0 6px;"><strong>Store Name:</strong> ${escapeHtml(name)}</p>` : ""}
      ${email ? `<p style="margin: 0 0 12px;"><strong>Email:</strong> ${escapeHtml(email)}</p>` : ""}
      ${adminUrl ? `<p style="margin: 16px 0 0;"><a href="${escapeHtml(adminUrl)}" style="background:#111827;color:#ffffff;padding:8px 14px;border-radius:6px;text-decoration:none;font-size:14px;">View Installed Stores</a></p>` : ""}
    </div>
  `;

  return sendBrevoEmail({ to: cfg.adminEmail, subject, htmlContent, textContent, env });
}

export async function sendAppUninstallAdminEmail(
  { shop, name, email } = {},
  env = process.env,
) {
  const cfg = getBrevoConfig(env);
  if (!cfg.adminEmail || !shop) {
    return { sent: false, reason: "brevo-missing-admin-email" };
  }
  const adminUrl = cfg.appUrl ? `${cfg.appUrl}/admin/shops` : "";
  const subject = `[App Uninstalled] ${shop}`;
  const textContent = [
    `App uninstalled: ${shop}`,
    ...(name ? [`Store name: ${name}`] : []),
    ...(email ? [`Store email: ${email}`] : []),
    ...(adminUrl ? [``, `View in Super Admin: ${adminUrl}`] : []),
  ].join("\n");

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 600px;">
      <h2 style="margin: 0 0 12px;">App Uninstalled</h2>
      <p style="margin: 0 0 6px;"><strong>Shop:</strong> ${escapeHtml(shop)}</p>
      ${name ? `<p style="margin: 0 0 6px;"><strong>Store Name:</strong> ${escapeHtml(name)}</p>` : ""}
      ${email ? `<p style="margin: 0 0 12px;"><strong>Email:</strong> ${escapeHtml(email)}</p>` : ""}
      ${adminUrl ? `<p style="margin: 16px 0 0;"><a href="${escapeHtml(adminUrl)}" style="background:#111827;color:#ffffff;padding:8px 14px;border-radius:6px;text-decoration:none;font-size:14px;">View Installed Stores</a></p>` : ""}
    </div>
  `;

  return sendBrevoEmail({ to: cfg.adminEmail, subject, htmlContent, textContent, env });
}

export async function sendPlanChangeAdminEmail(
  { shop, planName, status, previousStatus } = {},
  env = process.env,
) {
  const cfg = getBrevoConfig(env);
  if (!cfg.adminEmail || !shop) {
    return { sent: false, reason: "brevo-missing-admin-email" };
  }
  const adminUrl = cfg.appUrl ? `${cfg.appUrl}/admin/shops` : "";
  const subject = `[Plan Update] ${shop} — ${status || "UPDATED"}`;
  const textContent = [
    `Subscription updated for ${shop}`,
    ...(planName ? [`Plan: ${planName}`] : []),
    ...(previousStatus ? [`Previous Status: ${previousStatus}`] : []),
    `New Status: ${status || "UPDATED"}`,
    ...(adminUrl ? [``, `View in Super Admin: ${adminUrl}`] : []),
  ].join("\n");

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 600px;">
      <h2 style="margin: 0 0 12px;">Subscription / Plan Update</h2>
      <p style="margin: 0 0 6px;"><strong>Shop:</strong> ${escapeHtml(shop)}</p>
      ${planName ? `<p style="margin: 0 0 6px;"><strong>Plan:</strong> ${escapeHtml(planName)}</p>` : ""}
      ${previousStatus ? `<p style="margin: 0 0 6px;"><strong>Previous Status:</strong> ${escapeHtml(previousStatus)}</p>` : ""}
      <p style="margin: 0 0 12px;"><strong>New Status:</strong> ${escapeHtml(status || "UPDATED")}</p>
      ${adminUrl ? `<p style="margin: 16px 0 0;"><a href="${escapeHtml(adminUrl)}" style="background:#111827;color:#ffffff;padding:8px 14px;border-radius:6px;text-decoration:none;font-size:14px;">View Stores</a></p>` : ""}
    </div>
  `;

  return sendBrevoEmail({ to: cfg.adminEmail, subject, htmlContent, textContent, env });
}

export async function sendTicketReplyEmail(
  { ticket, replyMessage, staffEmail } = {},
  env = process.env,
) {
  if (!ticket?.email || !replyMessage) {
    return { sent: false, reason: "brevo-missing-reply-data" };
  }
  const subject = `Re: [${ticket.ticketId}] WS Diamond Ring Builder Support`;
  const textContent = [
    `Hi ${ticket.name},`,
    ``,
    replyMessage,
    ``,
    `— WS Diamond Ring Builder Support`,
    `Ticket ID: ${ticket.ticketId}`,
  ].join("\n");

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 600px;">
      <p>Hi ${escapeHtml(ticket.name)},</p>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; white-space: pre-wrap;">${escapeHtml(replyMessage)}</div>
      <p style="color: #475569; font-size: 13px; margin-top: 14px;">— WS Diamond Ring Builder Support · Ticket ${escapeHtml(ticket.ticketId)}</p>
    </div>
  `;

  return sendBrevoEmail({
    to: ticket.email,
    toName: ticket.name,
    subject,
    htmlContent,
    textContent,
    replyTo: staffEmail ? { email: staffEmail } : undefined,
    env,
  });
}

export async function sendTicketStatusUpdateEmail(
  ticket,
  newStatus,
  statusLabel,
  env = process.env,
) {
  const label = statusLabel || newStatus;
  const subject = `Ticket ${ticket.ticketId} updated to ${label}`;
  const textContent = [
    `Hi ${ticket.name},`,
    ``,
    `Your WS Diamond Ring Builder support ticket (${ticket.ticketId}) for ${ticket.shop} has been updated.`,
    `New Status: ${label}`,
    ``,
    `If you have any questions, reply to this email.`,
  ].join("\n");

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 600px;">
      <p>Hi ${escapeHtml(ticket.name)},</p>
      <p>Your support ticket <strong>${escapeHtml(ticket.ticketId)}</strong> for <strong>${escapeHtml(ticket.shop)}</strong> has been updated.</p>
      <p style="margin: 12px 0;"><strong>New Status:</strong> ${escapeHtml(label)}</p>
      <p style="color: #475569; font-size: 13px;">If you have any further questions, simply reply to this email.</p>
    </div>
  `;

  return sendBrevoEmail({
    to: ticket.email,
    toName: ticket.name,
    subject,
    htmlContent,
    textContent,
    env,
  });
}

export async function sendAppInstallAdminEmail(
  { shop, name, email, reinstalled = false } = {},
  env = process.env,
) {
  const cfg = getBrevoConfig(env);
  if (!cfg.adminEmail || !shop) {
    return { sent: false, reason: "brevo-missing-admin-email" };
  }
  const eventLabel = reinstalled ? "App Reinstalled" : "New App Install";
  const adminUrl = cfg.appUrl ? `${cfg.appUrl}/admin/shops` : "";
  const subject = `[${eventLabel}] ${shop}`;
  const textContent = [
    `${eventLabel}: ${shop}`,
    ...(name ? [`Store name: ${name}`] : []),
    ...(email ? [`Store email: ${email}`] : []),
    ...(adminUrl ? [``, `View in Super Admin: ${adminUrl}`] : []),
  ].join("\n");

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 600px;">
      <h2 style="margin: 0 0 12px;">${escapeHtml(eventLabel)}</h2>
      <p style="margin: 0 0 6px;"><strong>Shop:</strong> ${escapeHtml(shop)}</p>
      ${name ? `<p style="margin: 0 0 6px;"><strong>Store Name:</strong> ${escapeHtml(name)}</p>` : ""}
      ${email ? `<p style="margin: 0 0 12px;"><strong>Email:</strong> ${escapeHtml(email)}</p>` : ""}
      ${adminUrl ? `<p style="margin: 16px 0 0;"><a href="${escapeHtml(adminUrl)}" style="background:#111827;color:#ffffff;padding:8px 14px;border-radius:6px;text-decoration:none;font-size:14px;">View Installed Stores</a></p>` : ""}
    </div>
  `;

  return sendBrevoEmail({ to: cfg.adminEmail, subject, htmlContent, textContent, env });
}

export async function sendAppUninstallAdminEmail(
  { shop, name, email } = {},
  env = process.env,
) {
  const cfg = getBrevoConfig(env);
  if (!cfg.adminEmail || !shop) {
    return { sent: false, reason: "brevo-missing-admin-email" };
  }
  const adminUrl = cfg.appUrl ? `${cfg.appUrl}/admin/shops` : "";
  const subject = `[App Uninstalled] ${shop}`;
  const textContent = [
    `App uninstalled: ${shop}`,
    ...(name ? [`Store name: ${name}`] : []),
    ...(email ? [`Store email: ${email}`] : []),
    ...(adminUrl ? [``, `View in Super Admin: ${adminUrl}`] : []),
  ].join("\n");

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 600px;">
      <h2 style="margin: 0 0 12px;">App Uninstalled</h2>
      <p style="margin: 0 0 6px;"><strong>Shop:</strong> ${escapeHtml(shop)}</p>
      ${name ? `<p style="margin: 0 0 6px;"><strong>Store Name:</strong> ${escapeHtml(name)}</p>` : ""}
      ${email ? `<p style="margin: 0 0 12px;"><strong>Email:</strong> ${escapeHtml(email)}</p>` : ""}
      ${adminUrl ? `<p style="margin: 16px 0 0;"><a href="${escapeHtml(adminUrl)}" style="background:#111827;color:#ffffff;padding:8px 14px;border-radius:6px;text-decoration:none;font-size:14px;">View Installed Stores</a></p>` : ""}
    </div>
  `;

  return sendBrevoEmail({ to: cfg.adminEmail, subject, htmlContent, textContent, env });
}

export async function sendPlanChangeAdminEmail(
  { shop, planName, status, previousStatus } = {},
  env = process.env,
) {
  const cfg = getBrevoConfig(env);
  if (!cfg.adminEmail || !shop) {
    return { sent: false, reason: "brevo-missing-admin-email" };
  }
  const adminUrl = cfg.appUrl ? `${cfg.appUrl}/admin/shops` : "";
  const subject = `[Plan Update] ${shop} — ${status || "UPDATED"}`;
  const textContent = [
    `Subscription updated for ${shop}`,
    ...(planName ? [`Plan: ${planName}`] : []),
    ...(previousStatus ? [`Previous Status: ${previousStatus}`] : []),
    `New Status: ${status || "UPDATED"}`,
    ...(adminUrl ? [``, `View in Super Admin: ${adminUrl}`] : []),
  ].join("\n");

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 600px;">
      <h2 style="margin: 0 0 12px;">Subscription / Plan Update</h2>
      <p style="margin: 0 0 6px;"><strong>Shop:</strong> ${escapeHtml(shop)}</p>
      ${planName ? `<p style="margin: 0 0 6px;"><strong>Plan:</strong> ${escapeHtml(planName)}</p>` : ""}
      ${previousStatus ? `<p style="margin: 0 0 6px;"><strong>Previous Status:</strong> ${escapeHtml(previousStatus)}</p>` : ""}
      <p style="margin: 0 0 12px;"><strong>New Status:</strong> ${escapeHtml(status || "UPDATED")}</p>
      ${adminUrl ? `<p style="margin: 16px 0 0;"><a href="${escapeHtml(adminUrl)}" style="background:#111827;color:#ffffff;padding:8px 14px;border-radius:6px;text-decoration:none;font-size:14px;">View Stores</a></p>` : ""}
    </div>
  `;

  return sendBrevoEmail({ to: cfg.adminEmail, subject, htmlContent, textContent, env });
}

export async function sendTicketReplyEmail(
  { ticket, replyMessage, staffEmail } = {},
  env = process.env,
) {
  if (!ticket?.email || !replyMessage) {
    return { sent: false, reason: "brevo-missing-reply-data" };
  }
  const subject = `Re: [${ticket.ticketId}] WS Diamond Ring Builder Support`;
  const textContent = [
    `Hi ${ticket.name},`,
    ``,
    replyMessage,
    ``,
    `— WS Diamond Ring Builder Support`,
    `Ticket ID: ${ticket.ticketId}`,
  ].join("\n");

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 600px;">
      <p>Hi ${escapeHtml(ticket.name)},</p>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; white-space: pre-wrap;">${escapeHtml(replyMessage)}</div>
      <p style="color: #475569; font-size: 13px; margin-top: 14px;">— WS Diamond Ring Builder Support · Ticket ${escapeHtml(ticket.ticketId)}</p>
    </div>
  `;

  return sendBrevoEmail({
    to: ticket.email,
    toName: ticket.name,
    subject,
    htmlContent,
    textContent,
    replyTo: staffEmail ? { email: staffEmail } : undefined,
    env,
  });
}
