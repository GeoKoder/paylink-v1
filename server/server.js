import "dotenv/config";
import http from "node:http";
import express from "express";
import { prisma } from "./db.js";
import { setupRealtime } from "./realtime.js";
import paymentRoutes from "./routes/payments.js";
import notificationRoutes from "./routes/notifications.js";
import analyticsRoutes from "./routes/analytics.js";

const app = express();
const port = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "100kb" }));

app.use("/api", paymentRoutes);
app.use("/api", notificationRoutes);
app.use("/api", analyticsRoutes);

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

// Socket.IO shares the HTTP server, so it has to be attached before listening.
const httpServer = http.createServer(app);
const io = setupRealtime(httpServer);

httpServer.listen(port, () => {
  console.log(`PayLink API listening on port ${port}`);
});

async function shutdown() {
  io.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
