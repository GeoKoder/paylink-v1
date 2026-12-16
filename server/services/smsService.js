// Africa's Talking SMS. A username of "sandbox" routes to the sandbox API.
const BASE_URLS = {
  live: "https://api.africastalking.com",
  sandbox: "https://api.sandbox.africastalking.com",
};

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
  if (!response.ok) {
    throw new Error(`SMS request failed with HTTP ${response.status}.`);
  }
  return response.json();
}
