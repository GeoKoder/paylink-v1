import { prisma } from "../db.js";
import { emitPaymentStatus, paymentStatusPayload } from "../realtime.js";
import { sendEmail } from "./emailService.js";
import { sendSMS } from "./smsService.js";
import { buildPaymentReceiptEmail } from "../emails/paymentReceipt.js";
import { buildSMS } from "../sms/templates.js";

// Runs once a payment leaves "pending": pushes the live update to the payer,
// emails the receipt, and texts the merchant. Failures are logged, never thrown,
// so a mail or SMS outage cannot break the M-Pesa callback.
export async function notifyPaymentOutcome(paymentId) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { paymentLink: true },
  });
  if (!payment) return;

  emitPaymentStatus(payment.id, paymentStatusPayload(payment));
  if (payment.status !== "completed") return;

  const merchantName = process.env.MERCHANT_NAME || "PayLink";
  const description =
    payment.paymentLink?.description || payment.transactionDesc || "Payment";

  if (payment.payerEmail) {
    const { subject, html, text } = buildPaymentReceiptEmail({
      merchantName,
      description,
      amount: payment.amount,
      mpesaReceiptNumber: payment.mpesaReceiptNumber,
      paidAt: payment.paidAt || new Date(),
      paymentId: payment.id,
    });
    sendEmail({ to: payment.payerEmail, subject, html, text }).catch((error) =>
      console.error("Receipt email failed:", error.message),
    );
  }

  if (process.env.MERCHANT_PHONE) {
    const message = buildSMS("paymentReceived", {
      amount: payment.amount,
      phone: payment.phoneNumber,
      mpesaReceipt: payment.mpesaReceiptNumber,
    });
    sendSMS({ to: process.env.MERCHANT_PHONE, message }).catch((error) =>
      console.error("Merchant SMS failed:", error.message),
    );
  }
}
