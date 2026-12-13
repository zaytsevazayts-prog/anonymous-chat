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
    status.textContent = value ? "В сети · вы соединены" : "Ищем собеседника…";
    if (value) input.focus();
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
    socket.disconnect();
    panel.classList.add("hidden");
    intro.classList.remove("hidden");
    messages.innerHTML = "";
    setMatched(false);
    socket.connect();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || !isMatched) return;
    addMessage(text, true);
    socket.emit("send-message", text);
    input.value = "";
    input.focus();
  });

  socket.on("connected", () => {});
  socket.on("waiting", () => {
    status.textContent = "Ищем собеседника…";
  });
  socket.on("matched", () => {
    messages.innerHTML = "";
    setMatched(true);
    addSystem("Собеседник найден. Начните разговор.");
  });
  socket.on("message", (data) => {
    if (data && typeof data.text === "string") addMessage(data.text, false);
  });
  socket.on("partner-left", () => {
    setMatched(false);
    addSystem("Собеседник отключился. Нажмите «Следующий», чтобы найти другого.");
    nextBtn.disabled = false;
    status.textContent = "Собеседник отключился";
  });
  socket.on("rate-limited", () => addSystem("Слишком часто. Подождите несколько секунд."));
  socket.on("disconnect", () => {
    setMatched(false);
    status.textContent = "Соединение потеряно";
    addSystem("Соединение с сервером потеряно. Обновите страницу.");
  });
})();
