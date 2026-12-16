// Email palette matches the web app: ink background, panel card, lime accent.
const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);

export function buildPaymentReceiptEmail({
  merchantName,
  description,
  amount,
  mpesaReceiptNumber,
  paidAt,
  paymentId,
}) {
  const amountText = `KES ${Number(amount).toLocaleString("en-KE")}`;
  const dateText = new Date(paidAt).toLocaleString("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Nairobi",
  });

  const subject = `Payment receipt - ${amountText}`;

  const text = [
    `Payment receipt from ${merchantName}`,
    "",
    `Amount: ${amountText}`,
    `For: ${description}`,
    `M-Pesa receipt: ${mpesaReceiptNumber}`,
    `Date: ${dateText}`,
    `Reference: ${paymentId}`,
  ].join("\n");

  const row = (label, value) => `
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #2a3140;color:#9299a8;font-size:14px;">${escapeHtml(label)}</td>
            <td style="padding:10px 0;border-bottom:1px solid #2a3140;color:#ffffff;font-size:14px;text-align:right;">${escapeHtml(value)}</td>
          </tr>`;

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:32px 16px;background:#0c1019;font-family:Inter,system-ui,-apple-system,'Segoe UI',sans-serif;color:#ffffff;">
    <table role="presentation" width="100%" style="max-width:480px;margin:0 auto;background:#171c27;border-radius:20px;border:1px solid #2a3140;">
      <tr>
        <td style="padding:28px 28px 8px;">
          <p style="margin:0 0 6px;font-size:13px;color:#9299a8;">Payment receipt</p>
          <h1 style="margin:0;font-size:22px;font-weight:600;">${escapeHtml(merchantName)}</h1>
          <p style="margin:24px 0 4px;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#9299a8;">Amount paid</p>
          <p style="margin:0;font-size:34px;font-weight:600;color:#a5f329;">${escapeHtml(amountText)}</p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px 28px;">
          <table role="presentation" width="100%" style="border-collapse:collapse;">${row("For", description)}${row("M-Pesa receipt", mpesaReceiptNumber)}${row("Date", dateText)}${row("Reference", paymentId)}
          </table>
          <p style="margin:24px 0 0;font-size:12px;line-height:1.5;color:#9299a8;">Keep this email as proof of payment. Your payment was processed securely through M-Pesa.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}
