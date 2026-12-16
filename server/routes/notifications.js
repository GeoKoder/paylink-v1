import express from "express";
import { prisma } from "../db.js";

const router = express.Router();

const LIST_LIMIT = 30;

router.get("/notifications", async (req, res) => {
  try {
    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        orderBy: { createdAt: "desc" },
        take: LIST_LIMIT,
      }),
      prisma.notification.count({ where: { read: false } }),
    ]);
    res.json({ success: true, data: { items, unreadCount } });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, error: "Could not load notifications." });
  }
});

router.post("/notifications/read-all", async (req, res) => {
  try {
    await prisma.notification.updateMany({
      where: { read: false },
      data: { read: true },
    });
    res.json({ success: true });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, error: "Could not update notifications." });
  }
});

router.post("/notifications/:id/read", async (req, res) => {
  try {
    await prisma.notification.updateMany({
      where: { id: req.params.id },
      data: { read: true },
    });
    res.json({ success: true });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, error: "Could not update notification." });
  }
});

export default router;
