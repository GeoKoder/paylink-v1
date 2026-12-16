import { Server } from "socket.io";
import { prisma } from "./db.js";

// Payers join a room per payment, so each checkout only hears about its own payment.
// The merchant dashboard joins one shared room for workspace-wide events.
const MERCHANT_ROOM = "merchants";
const paymentRoom = (paymentId) => `payment:${paymentId}`;

let io = null;

export function paymentStatusPayload(payment) {
  if (payment.status === "completed") {
    return {
      status: "completed",
      mpesaReceiptNumber: payment.mpesaReceiptNumber,
      amount: payment.amount,
    };
  }
  return {
    status: "failed",
    reason: payment.resultDesc || "Payment was not completed.",
  };
}

export function setupRealtime(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || "http://localhost:5173",
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket) => {
    socket.on("watch-payment", async (paymentId) => {
      try {
        if (typeof paymentId !== "string" || !paymentId) return;
        socket.join(paymentRoom(paymentId));

        // The callback may have landed before this socket joined the room.
        // Send the current status so the payer never waits on a missed event.
        const payment = await prisma.payment.findUnique({
          where: { id: paymentId },
        });
        if (payment && payment.status !== "pending") {
          socket.emit("payment-status", paymentStatusPayload(payment));
        }
      } catch (error) {
        console.error("watch-payment error:", error.message);
      }
    });

    socket.on("watch-merchant", () => {
      socket.join(MERCHANT_ROOM);
    });
  });

  return io;
}

export function emitPaymentStatus(paymentId, payload) {
  io?.to(paymentRoom(paymentId)).emit("payment-status", payload);
}

export function emitMerchantEvent(event, payload) {
  io?.to(MERCHANT_ROOM).emit(event, payload);
}
