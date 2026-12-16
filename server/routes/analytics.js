import express from "express";
import { prisma } from "../db.js";

const router = express.Router();

const DAY_MS = 24 * 60 * 60 * 1000;
const TIME_ZONE = "Africa/Nairobi";

// Day buckets follow Nairobi time, so a payment at 23:30 EAT lands on that day, not the next UTC day.
const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const dayKey = (date) => dayFormatter.format(date);

router.get("/analytics", async (req, res) => {
  try {
    const now = Date.now();
    const keys = Array.from({ length: 7 }, (_, i) =>
      dayKey(new Date(now - (6 - i) * DAY_MS)),
    );

    // Nairobi has no DST, so start-of-day is a fixed UTC+3 offset.
    const windowStart = new Date(`${keys[0]}T00:00:00+03:00`);

    const [totals, recentPayments] = await Promise.all([
      prisma.payment.aggregate({
        where: { status: "completed" },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.payment.findMany({
        where: { status: "completed", paidAt: { gte: windowStart } },
        select: { amount: true, paidAt: true },
      }),
    ]);

    const totalsByDay = Object.fromEntries(keys.map((key) => [key, 0]));
    for (const payment of recentPayments) {
      const key = dayKey(payment.paidAt);
      if (key in totalsByDay) totalsByDay[key] += payment.amount;
    }

    const chartData = keys.map((date) => ({
      date,
      label: new Date(`${date}T12:00:00+03:00`).toLocaleDateString("en-KE", {
        weekday: "short",
        timeZone: TIME_ZONE,
      }),
      total: totalsByDay[date],
    }));

    res.json({
      success: true,
      data: {
        totalReceived: totals._sum.amount || 0,
        totalPayments: totals._count.id || 0,
        chartData,
      },
    });
  } catch (error) {
    console.error("Analytics error:", error.message);
    res
      .status(500)
      .json({ success: false, error: "Failed to load analytics." });
  }
});

export default router;
