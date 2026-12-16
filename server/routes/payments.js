import express from "express";
import { prisma } from "../db.js";
import { initiateSTKPush } from "../mpesa.js";
import { notifyPaymentOutcome } from "../services/paymentOutcome.js";

const router = express.Router();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post("/mpesa/stkpush", async (req, res) => {
  try {
    const { phoneNumber, linkSlug, payerEmail } = req.body;

    if (typeof phoneNumber !== "string" || !phoneNumber.trim()) {
      return res
        .status(400)
        .json({ success: false, error: "Phone number is required." });
    }
    if (typeof linkSlug !== "string" || !linkSlug.trim()) {
      return res
        .status(400)
        .json({ success: false, error: "Payment link is required." });
    }

    // Format phone number
    let formattedPhone = String(phoneNumber).trim();
    if (formattedPhone.startsWith("0"))
      formattedPhone = "254" + formattedPhone.substring(1);
    if (formattedPhone.startsWith("+"))
      formattedPhone = formattedPhone.substring(1);

    if (!/^254[17]\d{8}$/.test(formattedPhone)) {
      return res
        .status(400)
        .json({ success: false, error: "Invalid phone number." });
    }

    const email =
      typeof payerEmail === "string" ? payerEmail.trim() : "";
    if (email && (email.length > 254 || !EMAIL_PATTERN.test(email))) {
      return res
        .status(400)
        .json({ success: false, error: "Invalid email address." });
    }

    const link = await prisma.paymentLink.findUnique({
      where: { slug: linkSlug },
    });
    if (!link) {
      return res
        .status(404)
        .json({ success: false, error: "Payment link not found." });
    }
    if (!link.active) {
      return res
        .status(410)
        .json({
          success: false,
          error: "This payment link is no longer active.",
        });
    }

    const accountReference = link.slug.slice(0, 12);
    const transactionDesc = link.description.slice(0, 13);

    const result = await initiateSTKPush({
      phoneNumber: formattedPhone,
      amount: Math.round(link.amount),
      accountReference,
      transactionDesc,
    });

    const payment = await prisma.payment.create({
      data: {
        checkoutRequestId: result.CheckoutRequestID,
        merchantRequestId: result.MerchantRequestID,
        phoneNumber: formattedPhone,
        amount: link.amount,
        accountReference,
        transactionDesc,
        status: "pending",
        payerEmail: email || null,
        paymentLinkId: link.id,
      },
    });

    res.json({
      success: true,
      message: "STK Push sent. Check your phone.",
      data: {
        paymentId: payment.id,
        checkoutRequestId: result.CheckoutRequestID,
      },
    });
  } catch (error) {
    console.error("STK Push error:", error.message);
    const isConfigError = /not configured|MPESA_ENV|MPESA_CALLBACK_URL/.test(
      error.message,
    );
    res
      .status(isConfigError ? 503 : 502)
      .json({ success: false, error: error.message });
  }
});

// Daraja calls this after the customer completes, cancels, or times out an STK prompt.
router.post("/mpesa/callback", async (req, res) => {
  try {
    const callback = req.body?.Body?.stkCallback;
    if (
      !callback?.CheckoutRequestID ||
      !Number.isInteger(Number(callback.ResultCode))
    ) {
      return res
        .status(400)
        .json({ success: false, error: "Invalid M-Pesa callback payload." });
    }

    const payment = await prisma.payment.findUnique({
      where: { checkoutRequestId: callback.CheckoutRequestID },
    });
    if (!payment) {
      console.warn(
        `Ignoring callback for unknown checkout request ${callback.CheckoutRequestID}`,
      );
      return res.json({ success: true, message: "Callback received." });
    }
    if (payment.status !== "pending") {
      return res.json({
        success: true,
        message: "Callback already processed.",
      });
    }

    const items = callback.CallbackMetadata?.Item || [];
    const metadata = Object.fromEntries(
      items.map(({ Name, Value }) => [Name, Value]),
    );
    const resultCode = Number(callback.ResultCode);
    const callbackAmount =
      metadata.Amount === undefined ? null : Number(metadata.Amount);
    const callbackPhone =
      metadata.PhoneNumber === undefined ? null : String(metadata.PhoneNumber);
    const amountMatches =
      callbackAmount !== null && callbackAmount === payment.amount;
    const phoneMatches =
      callbackPhone === null || callbackPhone === payment.phoneNumber;
    const receipt = metadata.MpesaReceiptNumber
      ? String(metadata.MpesaReceiptNumber)
      : null;
    const completed =
      resultCode === 0 && amountMatches && phoneMatches && Boolean(receipt);
    const failureReason =
      resultCode !== 0
        ? callback.ResultDesc || "Payment was not completed."
        : !amountMatches
          ? "Callback amount did not match the payment amount."
          : !phoneMatches
            ? "Callback phone number did not match the payment phone number."
            : "Successful callback did not include an M-Pesa receipt.";

    const updated = await prisma.payment.updateMany({
      where: { id: payment.id, status: "pending" },
      data: {
        status: completed ? "completed" : "failed",
        resultCode: completed ? resultCode : resultCode === 0 ? -1 : resultCode,
        resultDesc: completed
          ? callback.ResultDesc || "Payment completed."
          : failureReason,
        mpesaReceiptNumber: completed ? receipt : null,
        transactionDate:
          completed && metadata.TransactionDate
            ? String(metadata.TransactionDate)
            : null,
        paidAt: completed ? new Date() : null,
      },
    });

    if (updated.count === 1) {
      notifyPaymentOutcome(payment.id).catch((error) =>
        console.error("Payment outcome error:", error.message),
      );
    }

    return res.json({ success: true, message: "Callback processed." });
  } catch (error) {
    console.error("M-Pesa callback error:", error.message);
    return res
      .status(500)
      .json({ success: false, error: "Could not process M-Pesa callback." });
  }
});

router.get("/payments/:id", async (req, res) => {
  try {
    const payment = await prisma.payment.findUnique({
      where: { id: req.params.id },
      select: {
        id: true,
        status: true,
        resultDesc: true,
        mpesaReceiptNumber: true,
      },
    });
    if (!payment)
      return res
        .status(404)
        .json({ success: false, error: "Payment not found." });
    return res.json({ success: true, data: payment });
  } catch (error) {
    return res
      .status(500)
      .json({ success: false, error: "Could not check payment status." });
  }
});

export default router;
