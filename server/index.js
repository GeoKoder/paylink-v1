const http = require("http");
const { server } = require("socket.io");

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

const payerSockets = new Map();

const merchantSockets = new Map();

io.on("connection", (socket) => {
  socket.on("watch-payment", (paymentLinkId) => {
    payerSockets.set(paymentLinkId, socket.id);
    socket.paymentLinkId = paymentLinkId;
    console.log(`Payer watching payment: ${paymentLinkId}`);
  });

  socket.on("register-merchant", (userId) => {
    merchantSockets.set(userId, socket.id);
    socket.userId = userId;
    console.log(`Merchant registered: ${userId}`);
  });

  socket.on("disconnect", () => {
    if (socket.paymentLinkId) {
      payerSockets.delete(socket.paymentLinkId);
    }
    if (socket.userId) {
      merchantSockets.delete(socket.userId);
    }
  });
});

app.set("io", io);
app.set("payerSockets", payerSockets);
app.set("merchantSockets", merchantSockets);

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Paylink v2 server running on http://localhost:${PORT}`);
});
