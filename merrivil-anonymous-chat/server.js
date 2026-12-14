"use strict";

const path = require("path");
const http = require("http");
const crypto = require("crypto");
const express = require("express");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { pingInterval: 25000, pingTimeout: 20000, maxHttpBufferSize: 16 * 1024 });
const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");
app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws: wss:; font-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
  next();
});
app.use(express.static(PUBLIC_DIR, { etag: true, maxAge: "1h" }));
app.get("/", (_req, res) => res.sendFile(path.join(PUBLIC_DIR, "index.html")));
app.get("/health", (_req, res) => res.status(200).json({ ok: true }));

const waiting = [];
const partnerOf = new Map();
const messageTimes = new Map();
const codeToSocket = new Map();
const codeBySocket = new Map();

function allocateCode(socketId) {
  let code;
  do { code = String(10000 + crypto.randomInt(0, 90000)); } while (codeToSocket.has(code));
  codeToSocket.set(code, socketId); codeBySocket.set(socketId, code); return code;
}
function releaseCode(socketId) {
  const code = codeBySocket.get(socketId);
  if (code) codeToSocket.delete(code);
  codeBySocket.delete(socketId);
}
function removeFromQueue(id) {
  const index = waiting.indexOf(id); if (index !== -1) waiting.splice(index, 1);
}
function emitStats() {
  io.emit("stats", { online: io.sockets.sockets.size, chats: Math.floor(partnerOf.size / 2) });
}
function endPair(id, notifyPartner = true) {
  const partnerId = partnerOf.get(id); partnerOf.delete(id);
  if (partnerId) { partnerOf.delete(partnerId); if (notifyPartner) io.to(partnerId).emit("partner-left"); }
}
function accepts(preferences, candidate) {
  if (!preferences || !candidate) return false;
  const profile = candidate.preferences;
  if (!profile) return false;
  const genderOK = preferences.gender === "any" || preferences.gender === profile.myGender;
  const ageOK = profile.myAge >= preferences.minAge && profile.myAge <= preferences.maxAge;
  return genderOK && ageOK;
}
function mutuallyCompatible(a, b) {
  return accepts(a.preferences, b.data) && accepts(b.data.preferences, a.data);
}
function findPartner(socket, incomingPreferences) {
  removeFromQueue(socket.id); endPair(socket.id, false);
  if (incomingPreferences) {
    const p = incomingPreferences;
    const valid = ["female", "male"].includes(p.myGender) && Number.isInteger(p.myAge) && p.myAge >= 18 && p.myAge <= 50 &&
      ["any", "female", "male"].includes(p.gender) && Number.isInteger(p.minAge) && Number.isInteger(p.maxAge) &&
      p.minAge >= 18 && p.maxAge <= 50 && p.minAge <= p.maxAge;
    if (!valid) { socket.emit("invalid-preferences"); return; }
    socket.data.preferences = { ...p };
  }
  if (!socket.data.preferences) return;

  let partnerId = null;
  const queueLength = waiting.length;
  for (let i = 0; i < queueLength; i++) {
    const candidateId = waiting.shift();
    const candidate = io.sockets.sockets.get(candidateId);
    if (!candidate || partnerOf.has(candidateId)) continue;
    if (!partnerId && mutuallyCompatible(socket.data, candidate)) partnerId = candidateId;
    else waiting.push(candidateId);
  }
  if (!partnerId) {
    waiting.push(socket.id); socket.emit("waiting"); socket.emit("no-compatible-partner"); emitStats(); return;
  }
  partnerOf.set(socket.id, partnerId); partnerOf.set(partnerId, socket.id);
  const partner = io.sockets.sockets.get(partnerId);
  socket.emit("matched", { peerCode: partner.data.userCode, peerGender: partner.data.preferences.myGender });
  partner.emit("matched", { peerCode: socket.data.userCode, peerGender: socket.data.preferences.myGender });
  emitStats();
}

io.on("connection", socket => {
  socket.data.userCode = allocateCode(socket.id);
  socket.emit("identity", { code: socket.data.userCode }); emitStats();
  socket.on("find-partner", preferences => findPartner(socket, preferences));
  socket.on("leave-chat", () => { removeFromQueue(socket.id); endPair(socket.id); emitStats(); });
  socket.on("next-partner", () => findPartner(socket));
  socket.on("send-message", raw => {
    const partnerId = partnerOf.get(socket.id);
    if (!partnerId || typeof raw !== "string") return;
    const message = raw.trim(); if (!message || message.length > 1000) return;
    const now = Date.now();
    const recent = (messageTimes.get(socket.id) || []).filter(t => now - t < 5000);
    if (recent.length >= 8) { socket.emit("rate-limited"); return; }
    recent.push(now); messageTimes.set(socket.id, recent);
    io.to(partnerId).emit("message", { text: message, gender: socket.data.preferences?.myGender || null, time: new Date().toISOString() });
  });
  socket.on("disconnect", () => {
    removeFromQueue(socket.id); endPair(socket.id); messageTimes.delete(socket.id); releaseCode(socket.id); emitStats();
  });
});

server.listen(PORT, "0.0.0.0", () => console.log(`Merrivil is running on port ${PORT}`));
