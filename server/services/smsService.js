// Africa's Talking SMS. A username of "sandbox" routes to the sandbox API.
const BASE_URLS = {
  live: "https://api.africastalking.com",
  sandbox: "https://api.sandbox.africastalking.com",
};

// Recipient status codes meaning the message was accepted for delivery (Processed, Sent, Queued).
const ACCEPTED_RECIPIENT_CODES = new Set([100, 101, 102]);

function toE164Kenyan(phone) {
  const digits = String(phone).replace(/\D/g, "");
  if (digits.startsWith("0")) return `+254${digits.slice(1)}`;
  if (digits.startsWith("254")) return `+${digits}`;
  return `+${digits}`;
}

export async function sendSMS({ to, message }) {
  const username = process.env.AT_USERNAME;
  const apiKey = process.env.AT_API_KEY;
  if (!username || !apiKey) {
    console.warn("AT_USERNAME/AT_API_KEY are not set; skipping SMS.");
    return { skipped: true };
  }

  const base = username === "sandbox" ? BASE_URLS.sandbox : BASE_URLS.live;
  const body = new URLSearchParams({
    username,
    to: toE164Kenyan(to),
    message,
  });
  if (process.env.AT_SENDER_ID) body.set("from", process.env.AT_SENDER_ID);

  const response = await fetch(`${base}/version1/messaging`, {
    method: "POST",
    headers: {
      apiKey,
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = result.message || result.errorMessage || "no details returned";
    throw new Error(
      `Africa's Talking rejected the request (HTTP ${response.status}, ${base === BASE_URLS.sandbox ? "sandbox" : "live"} username "${username}"): ${detail}`,
    );
  }

  // A 201 only means the request was accepted; each recipient can still be rejected.
  const recipients = result.SMSMessageData?.Recipients ?? [];
  const rejected = recipients.filter((r) => !ACCEPTED_RECIPIENT_CODES.has(r.statusCode));
  if (recipients.length === 0 || rejected.length > 0) {
    const reasons = rejected.length
      ? rejected.map((r) => `${r.number}: ${r.status} (${r.statusCode})`).join(", ")
      : result.SMSMessageData?.Message || "no recipients in response";
    throw new Error(`Africa's Talking did not accept the message for the recipient: ${reasons}`);
  }
  return result;
}
