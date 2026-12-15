"use strict";

const path = require("path");
const http = require("http");
const crypto = require("crypto");
const express = require("express");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  pingInterval: 25000,
  pingTimeout: 20000,
  maxHttpBufferSize: 3 * 1024 * 1024
});

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");

app.disable("x-powered-by");
app.set("trust proxy", 1);

const AGE_GROUPS = ["18-21", "22-25", "26-39", "40+"];
const MESSAGE_COOLDOWN_MS = 1500;
const PHOTO_DELAY_MS = 15000;
const MAX_IMAGE_CHARS = 2.5 * 1024 * 1024;
const REPORTS_TO_BAN = 3;
const BAN_MS = 60 * 60 * 1000;

const bannedIps = new Map();
const reportsAgainst = new Map();

const ipOf = (socket) => socket.handshake.address;

app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws: wss:; font-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
  );
  next();
});

app.use(express.static(PUBLIC_DIR, { etag: true, maxAge: "1h" }));
app.get("/", (_req, res) => res.sendFile(path.join(PUBLIC_DIR, "index.html")));
app.get("/health", (_req, res) => res.status(200).json({ ok: true }));

const waiting = [];
const partnerOf = new Map();
const codeToSocket = new Map();
const codeBySocket = new Map();

function allocateCode(socketId) {
  let code;

  do {
    code = String(10000 + crypto.randomInt(0, 90000));
  } while (codeToSocket.has(code));

  codeToSocket.set(code, socketId);
  codeBySocket.set(socketId, code);

  return code;
}

function releaseCode(socketId) {
  const code = codeBySocket.get(socketId);

  if (code) codeToSocket.delete(code);
  codeBySocket.delete(socketId);
}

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
    if (notifyPartner) io.to(partnerId).emit("partner-left");
  }
}

function accepts(preferences, candidate) {
  if (!preferences || !candidate) return false;

  const profile = candidate;

  const genderOK =
    preferences.gender === "any" ||
    preferences.gender === profile.myGender;

  const ageOK =
    preferences.wantedAge === "any" ||
    preferences.wantedAge === profile.myAge;

  return genderOK && ageOK;
}

function mutuallyCompatible(a, b) {
  return (
    accepts(a.preferences, b.preferences) &&
    accepts(b.preferences, a.preferences)
  );
}

function findPartner(socket, incomingPreferences) {
  removeFromQueue(socket.id);
  endPair(socket.id, false);

  if (incomingPreferences) {
    const p = incomingPreferences;

    const valid =
      ["female", "male"].includes(p.myGender) &&
      AGE_GROUPS.includes(p.myAge) &&
      ["any", "female", "male"].includes(p.gender) &&
      (p.wantedAge === "any" || AGE_GROUPS.includes(p.wantedAge));

    if (!valid) {
      socket.emit("invalid-preferences");
      return;
    }

    socket.data.preferences = {
      myGender: p.myGender,
      myAge: p.myAge,
      gender: p.gender,
      wantedAge: p.wantedAge
    };
  }

  if (!socket.data.preferences) return;

  let partnerId = null;
  const queueLength = waiting.length;

  for (let i = 0; i < queueLength; i++) {
    const candidateId = waiting.shift();
    const candidate = io.sockets.sockets.get(candidateId);

    if (!candidate || partnerOf.has(candidateId)) continue;

    if (!partnerId && mutuallyCompatible(socket.data, candidate.data)) {
      partnerId = candidateId;
    } else {
      waiting.push(candidateId);
    }
  }

  if (!partnerId) {
    waiting.push(socket.id);
    socket.emit("waiting");
    socket.emit("no-compatible-partner");
    emitStats();
    return;
  }

  partnerOf.set(socket.id, partnerId);
  partnerOf.set(partnerId, socket.id);

  const partner = io.sockets.sockets.get(partnerId);
  const startedAt = Date.now();

  socket.data.pairStart = partner.data.pairStart = startedAt;
  socket.data.lastSent = partner.data.lastSent = 0;

  const timing = {
    photoDelayMs: PHOTO_DELAY_MS,
    cooldownMs: MESSAGE_COOLDOWN_MS
  };

  socket.emit("matched", {
    peerCode: partner.data.userCode,
    peerGender: partner.data.preferences.myGender,
    ...timing
  });

  partner.emit("matched", {
    peerCode: socket.data.userCode,
    peerGender: socket.data.preferences.myGender,
    ...timing
  });

  emitStats();
}

io.use((socket, next) => {
  const until = bannedIps.get(ipOf(socket));

  if (until && until > Date.now()) {
    return next(new Error("banned"));
  }

  next();
});

io.on("connection", socket => {
  socket.data.userCode = allocateCode(socket.id);

  socket.emit("identity", {
    code: socket.data.userCode
  });

  emitStats();

  socket.on("find-partner", preferences => {
    findPartner(socket, preferences);
  });

  socket.on("leave-chat", () => {
    removeFromQueue(socket.id);
    endPair(socket.id);
    emitStats();
  });

  socket.on("next-partner", () => {
    findPartner(socket);
  });

  socket.on("send-message", raw => {
    const partnerId = partnerOf.get(socket.id);

    if (!partnerId || typeof raw !== "string") return;

    const message = raw.trim();

    if (!message || message.length > 1000) return;

    const now = Date.now();

    if (
      now - (socket.data.lastSent || 0) <
      MESSAGE_COOLDOWN_MS
    ) {
      socket.emit("rate-limited");
      return;
    }

    socket.data.lastSent = now;

    io.to(partnerId).emit("message", {
      text: message,
      gender: socket.data.preferences?.myGender || null,
      time: new Date().toISOString()
    });
  });

  socket.on("send-image", raw => {
    const partnerId = partnerOf.get(socket.id);

    if (!partnerId || typeof raw !== "string") return;

    const now = Date.now();

    const left =
      PHOTO_DELAY_MS - (now - (socket.data.pairStart || now));

    if (left > 0) {
      socket.emit("image-blocked", {
        reason: "early",
        leftMs: left
      });
      return;
    }

    if (
      now - (socket.data.lastSent || 0) <
      MESSAGE_COOLDOWN_MS
    ) {
      socket.emit("rate-limited");
      return;
    }

    if (
      raw.length > MAX_IMAGE_CHARS ||
      !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(raw)
    ) {
      socket.emit("image-blocked", {
        reason: "invalid"
      });
      return;
    }

    socket.data.lastSent = now;

    io.to(partnerId).emit("image", {
      data: raw,
      gender: socket.data.preferences?.myGender || null
    });
  });

  socket.on("report-partner", () => {
    const partnerId = partnerOf.get(socket.id);
    const partner = partnerId && io.sockets.sockets.get(partnerId);

    if (!partner) return;

    const ip = ipOf(partner);
    const reporters = reportsAgainst.get(ip) || new Set();

    reporters.add(socket.id);
    reportsAgainst.set(ip, reporters);

    console.log(
      `report against ${partner.data.userCode}, total ${reporters.size}`
    );

    if (reporters.size >= REPORTS_TO_BAN) {
      bannedIps.set(ip, Date.now() + BAN_MS);
      reportsAgainst.delete(ip);

      partner.emit("banned");
      partner.disconnect(true);
    }
  });

  socket.on("disconnect", () => {
    removeFromQueue(socket.id);
    endPair(socket.id);
    releaseCode(socket.id);
    emitStats();
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Merrivil is running on port ${PORT}`);
});
