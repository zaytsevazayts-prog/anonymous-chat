
"use strict";

const path = require("path");
const http = require("http");
const express = require("express");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  pingInterval: 25000,
  pingTimeout: 20000,
  maxHttpBufferSize: 16 * 1024
});

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");

app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Frame-Options", "DENY");
  next();
});

app.use(express.static(PUBLIC_DIR));
app.get("/", (_req, res) =>
  res.sendFile(path.join(PUBLIC_DIR, "index.html"))
);
app.get("/health", (_req, res) =>
  res.status(200).json({ ok: true })
);

const waiting = [];
const partnerOf = new Map();
const messageTimes = new Map();

function removeFromQueue(id) {
  const index = waiting.indexOf(id);
  if (index !== -1) waiting.splice(index, 1);
}

function emitStats() {
  io.emit("stats", {
    online: io.sockets.sockets.size,
    chats: Math.floor(partnerOf.size / 2)
  });
}

function endPair(id, notifyPartner = true) {
  const partnerId = partnerOf.get(id);
  partnerOf.delete(id);

  if (partnerId) {
    partnerOf.delete(partnerId);
    if (notifyPartner) {
      io.to(partnerId).emit("partner-left");
    }
  }
}

function findPartner(socket) {
  removeFromQueue(socket.id);
  endPair(socket.id, false);

  let partnerId = null;

  while (waiting.length && !partnerId) {
    const candidate = waiting.shift();

    if (
      candidate !== socket.id &&
      io.sockets.sockets.has(candidate) &&
      !partnerOf.has(candidate)
    ) {
      partnerId = candidate;
    }
  }

  if (!partnerId) {
    waiting.push(socket.id);
    socket.emit("waiting");
    emitStats();
    return;
  }

  partnerOf.set(socket.id, partnerId);
  partnerOf.set(partnerId, socket.id);

  io.to(socket.id).emit("matched");
  io.to(partnerId).emit("matched");

  emitStats();
}

io.on("connection", (socket) => {
  socket.emit("connected");
  emitStats();

  socket.on("find-partner", () => findPartner(socket));

  socket.on("leave-chat", () => {
    removeFromQueue(socket.id);
    endPair(socket.id);
    emitStats();
  });

  socket.on("next-partner", () => {
    endPair(socket.id);
    findPartner(socket);
  });

  socket.on("send-message", (raw) => {
    const partnerId = partnerOf.get(socket.id);

    if (!partnerId || typeof raw !== "string") return;

    const message = raw.trim();
    if (!message || message.length > 1000) return;

    const now = Date.now();
    const recent = (messageTimes.get(socket.id) || [])
      .filter(t => now - t < 5000);

    if (recent.length >= 8) {
      socket.emit("rate-limited");
      return;
    }

    recent.push(now);
    messageTimes.set(socket.id, recent);

    io.to(partnerId).emit("message", {
      text: message,
      time: new Date().toISOString()
    });
  });

  socket.on("disconnect", () => {
    removeFromQueue(socket.id);
    endPair(socket.id);
    messageTimes.delete(socket.id);
    emitStats();
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Merrivil is running on port ${PORT}`);
});
