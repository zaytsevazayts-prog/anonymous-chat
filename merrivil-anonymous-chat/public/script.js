
(() => {
  const socket = io();

  const intro = document.getElementById("intro");
  const panel = document.getElementById("chatPanel");
  const startBtn = document.getElementById("startBtn");
  const nextBtn = document.getElementById("nextBtn");
  const leaveBtn = document.getElementById("leaveBtn");
  const status = document.getElementById("status");
  const messages = document.getElementById("messages");
  const form = document.getElementById("messageForm");
  const input = document.getElementById("messageInput");
  const sendBtn = document.getElementById("sendBtn");
  const quickGreetings = document.getElementById("quickGreetings");
  const menuBtn = document.getElementById("menuBtn");
  const menuPanel = document.getElementById("menuPanel");

  let isMatched = false;

  document.getElementById("year").textContent = new Date().getFullYear();

  function showChat() {
    intro.classList.add("hidden");
    panel.classList.remove("hidden");
  }

  function addSystem(text) {
    const item = document.createElement("div");
    item.className = "system-message";
    item.textContent = text;
    messages.appendChild(item);
    messages.scrollTop = messages.scrollHeight;
  }

  function addMessage(text, mine) {
    const item = document.createElement("div");
    item.className = `bubble ${mine ? "mine" : "theirs"}`;
    item.textContent = text;
    messages.appendChild(item);
    messages.scrollTop = messages.scrollHeight;
  }

  function setMatched(value) {
    isMatched = value;
    input.disabled = !value;
    sendBtn.disabled = !value;
    nextBtn.disabled = !value;
    quickGreetings.hidden = !value;
    status.textContent = value
      ? "В сети · вы соединены"
      : "Ищем собеседника…";

    if (value) input.focus();
  }

  function sendText(text) {
    const clean = String(text || "").trim();

    if (!clean || !isMatched || clean.length > 1000) return;

    addMessage(clean, true);
    socket.emit("send-message", clean);
    input.value = "";
  }

  function startSearch() {
    showChat();
    messages.innerHTML = "";
    setMatched(false);
    addSystem("Подбираем случайного собеседника…");
    socket.emit("find-partner");
  }

  startBtn.addEventListener("click", startSearch);

  nextBtn.addEventListener("click", () => {
    messages.innerHTML = "";
    setMatched(false);
    addSystem("Ищем следующего собеседника…");
    socket.emit("next-partner");
  });

  leaveBtn.addEventListener("click", () => {
    socket.emit("leave-chat");
    panel.classList.add("hidden");
    intro.classList.remove("hidden");
    messages.innerHTML = "";
    setMatched(false);
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    sendText(input.value);
    input.focus();
  });

  quickGreetings.addEventListener("click", (event) => {
    const button = event.target.closest("[data-greeting]");
    if (button) sendText(button.dataset.greeting);
  });

  menuBtn.addEventListener("click", () => {
    const opening = menuPanel.classList.contains("hidden");
    menuPanel.classList.toggle("hidden", !opening);
    menuBtn.setAttribute("aria-expanded", String(opening));
  });

  socket.on("waiting", () => {
    status.textContent = "Ищем собеседника…";
  });

  socket.on("matched", () => {
    messages.innerHTML = "";
    setMatched(true);
    addSystem("Собеседник найден. Можно поздороваться или написать сообщение.");
  });

  socket.on("message", (data) => {
    if (data && typeof data.text === "string") {
      addMessage(data.text, false);
    }
  });

  socket.on("partner-left", () => {
    setMatched(false);
    addSystem("Собеседник завершил чат. Нажмите «Новый чат», чтобы найти другого.");
    nextBtn.disabled = false;
    status.textContent = "Диалог завершён";
  });

  socket.on("rate-limited", () => {
    addSystem("Слишком часто. Подождите несколько секунд.");
  });

  socket.on("stats", (data) => {
    if (data && Number.isFinite(data.online)) {
      document.getElementById("onlineCount").textContent = data.online;
    }

    if (data && Number.isFinite(data.chats)) {
      document.getElementById("chatCount").textContent = data.chats;
    }
  });

  socket.on("disconnect", () => {
    setMatched(false);
    status.textContent = "Соединение потеряно";

    if (!panel.classList.contains("hidden")) {
      addSystem("Соединение с сервером потеряно. Попробуйте обновить страницу.");
    }
  });
})();
