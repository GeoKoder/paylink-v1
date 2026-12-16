import "dotenv/config";
import express from "express";
import { PrismaClient } from "@prisma/client";
import { initiateSTKPush } from "./mpesa.js";

const app = express();
const prisma = new PrismaClient();
const port = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "100kb" }));

// Create a payment link
app.post("/api/links", async (req, res) => {
  try {
    const { amount, description, slug } = req.body;

    if (!Number.isSafeInteger(Number(amount)) || Number(amount) < 1) {
      return res
        .status(400)
        .json({ success: false, error: "Amount must be at least 1 KES." });
    }
    if (typeof description !== "string" || description.trim().length === 0) {
      return res
        .status(400)
        .json({ success: false, error: "Description is required." });
    }

    // Generate or validate slug
    let finalSlug = slug
      ? slug
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, "-")
          .replace(/-+/g, "-")
          .replace(/^-|-$/g, "")
      : generateRandomSlug();

    // Check if slug is already taken
    const existing = await prisma.paymentLink.findUnique({
      where: { slug: finalSlug },
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        error: `The slug "${finalSlug}" is already taken. Try a different one.`,
      });
    }

    const link = await prisma.paymentLink.create({
      data: {
        slug: finalSlug,
        amount: parseFloat(amount),
        description: description.trim(),
      },
    });

    res.json({
      success: true,
      data: {
        id: link.id,
        slug: link.slug,
        amount: link.amount,
        description: link.description,
        url: `/pay/${link.slug}`,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post("/api/mpesa/stkpush", async (req, res) => {
  try {
    const { phoneNumber, linkSlug } = req.body;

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
app.post("/api/mpesa/callback", async (req, res) => {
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

    await prisma.payment.updateMany({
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
      },
    });

    return res.json({ success: true, message: "Callback processed." });
  } catch (error) {
    console.error("M-Pesa callback error:", error.message);
    return res
      .status(500)
      .json({ success: false, error: "Could not process M-Pesa callback." });
  }
});

app.get("/api/payments/:id", async (req, res) => {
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

// Get a payment link by slug
app.get("/api/links/:slug", async (req, res) => {
  try {
    const link = await prisma.paymentLink.findUnique({
      where: { slug: req.params.slug },
      include: {
        payments: {
          where: { status: "completed" },
          select: { amount: true, createdAt: true },
        },
      },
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

    res.json({
      success: true,
      data: {
        slug: link.slug,
        amount: link.amount,
        description: link.description,
        totalPayments: link.payments.length,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// List all payment links with stats
app.get("/api/links", async (req, res) => {
  try {
    const links = await prisma.paymentLink.findMany({
      include: {
        payments: {
          where: { status: "completed" },
          select: { amount: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const data = links.map((link) => ({
      id: link.id,
      slug: link.slug,
      amount: link.amount,
      description: link.description,
      active: link.active,
      totalPayments: link.payments.length,
      totalCollected: link.payments.reduce((sum, p) => sum + p.amount, 0),
      url: `/pay/${link.slug}`,
      createdAt: link.createdAt,
    }));

    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Helper: generate a random slug
function generateRandomSlug() {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let slug = "";
  for (let i = 0; i < 8; i++) {
    slug += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return slug;
}

const server = app.listen(port, () => {
  console.log(`PayLink API listening on port ${port}`);
});

async function shutdown() {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
