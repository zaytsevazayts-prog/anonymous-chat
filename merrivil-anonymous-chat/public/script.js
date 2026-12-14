(() => {
  const socket = io();
  const $ = (id) => document.getElementById(id);
  const intro = $('intro'), panel = $('chatPanel'), startBtn = $('startBtn');
  const nextBtn = $('nextBtn'), closeChat = $('closeChat'), status = $('status');
  const messages = $('messages'), form = $('messageForm'), input = $('messageInput');
  const sendBtn = $('sendBtn'), menuBtn = $('menuBtn'), menuPanel = $('menuPanel');
  const ageConfirm = $('ageConfirm');
  let isMatched = false, myGender = null, peerGender = null, myCode = null;

  $('year').textContent = new Date().getFullYear();
  for (let age = 18; age <= 50; age++) {
    $('myAge').add(new Option(String(age), String(age)));
    $('ageFrom').add(new Option(String(age), String(age)));
    $('ageTo').add(new Option(String(age), String(age)));
  }
  $('ageFrom').value = '18'; $('ageTo').value = '50';

  function validateSettings() {
    const valid = $('myGender').value && $('myAge').value && ageConfirm.checked &&
      Number($('ageFrom').value) <= Number($('ageTo').value);
    startBtn.disabled = !valid;
    return Boolean(valid);
  }
  ['myGender','myAge','wantedGender','ageFrom','ageTo'].forEach(id => $(id).addEventListener('change', validateSettings));
  ageConfirm.addEventListener('change', validateSettings);

  function showChat() {
    intro.classList.add('hidden'); $('rulesPreview').classList.add('hidden');
    document.querySelector('.footer').classList.add('hidden');
    $('topbar').classList.add('chat-topbar'); panel.classList.remove('hidden');
    document.body.classList.add('chat-mode');
  }
  function leaveView() {
    socket.emit('leave-chat'); panel.classList.add('hidden'); intro.classList.remove('hidden');
    $('rulesPreview').classList.remove('hidden'); document.querySelector('.footer').classList.remove('hidden');
    $('topbar').classList.remove('chat-topbar'); document.body.classList.remove('chat-mode');
    messages.replaceChildren(); setMatched(false); $('peerCode').textContent = '';
    $('myCode').textContent = myCode || '—'; myGender = null; peerGender = null; applyGender();
  }
  function addSystem(text) {
    const el = document.createElement('div'); el.className = 'system-message';
    el.textContent = text; messages.appendChild(el); messages.scrollTop = messages.scrollHeight;
  }
  function addMessage(text, mine, gender) {
    const el = document.createElement('div');
    const actualGender = gender || (mine ? myGender : peerGender);
    el.className = `bubble ${mine ? 'mine' : 'theirs'} ${actualGender || ''}`;
    el.textContent = text; messages.appendChild(el); messages.scrollTop = messages.scrollHeight;
  }
  function applyGender() {
    panel.dataset.myGender = myGender || ''; panel.dataset.peerGender = peerGender || '';
    $('peerAvatar').className = `avatar ${peerGender || ''}`;
    $('peerAvatar').textContent = peerGender === 'female' ? 'Ж' : peerGender === 'male' ? 'М' : '?';
  }
  function setPresence(online) {
    $('presenceDot').classList.toggle('offline', !online);
    $('presenceDot').classList.toggle('online', online);
  }
  function setMatched(value) {
    isMatched = value; input.disabled = !value; sendBtn.disabled = !value;
    nextBtn.disabled = !value; if (value) { status.textContent = 'В сети · вы соединены'; setPresence(true); input.focus(); }
    else { input.disabled = true; sendBtn.disabled = true; }
  }
  function sendText(text) {
    const clean = String(text || '').trim();
    if (!clean || !isMatched || clean.length > 1000) return;
    addMessage(clean, true, myGender); socket.emit('send-message', clean); input.value = '';
  }
  function startSearch() {
    if (!validateSettings()) return;
    myGender = $('myGender').value; peerGender = null;
    const preferences = { gender: $('wantedGender').value, minAge: Number($('ageFrom').value), maxAge: Number($('ageTo').value), myGender, myAge: Number($('myAge').value) };
    showChat(); messages.replaceChildren(); applyGender();
    $('peerTitle').textContent = 'Случайный собеседник'; $('peerCode').textContent = '';
    setPresence(false); setMatched(false); addSystem('Подбираем собеседника по вашим настройкам…');
    socket.emit('find-partner', preferences);
  }
  startBtn.addEventListener('click', startSearch);
  nextBtn.addEventListener('click', () => {
    messages.replaceChildren(); peerGender = null; applyGender(); $('peerCode').textContent = '';
    setPresence(false); setMatched(false); addSystem('Ищем следующего собеседника…');
    socket.emit('next-partner');
  });
  closeChat.addEventListener('click', leaveView);
  form.addEventListener('submit', event => { event.preventDefault(); sendText(input.value); input.focus(); });
  menuBtn.addEventListener('click', () => {
    const opening = menuPanel.classList.contains('hidden'); menuPanel.classList.toggle('hidden', !opening);
    menuBtn.setAttribute('aria-expanded', String(opening));
  });
  document.addEventListener('click', event => {
    if (!menuPanel.contains(event.target) && !menuBtn.contains(event.target)) {
      menuPanel.classList.add('hidden'); menuBtn.setAttribute('aria-expanded', 'false');
    }
  });

  socket.on('identity', data => { if (data?.code) { myCode = data.code; $('myCode').textContent = myCode; } });
  socket.on('waiting', () => { status.textContent = 'Ищем собеседника…'; setPresence(false); });
  socket.on('matched', data => {
    messages.replaceChildren(); setMatched(true); setPresence(true);
    if (data?.peerCode) $('peerCode').textContent = `Код собеседника: ${data.peerCode}`;
    if (data?.peerGender) { peerGender = data.peerGender; applyGender(); }
    $('peerTitle').textContent = 'Собеседник найден'; addSystem('Собеседник найден. Приятного общения!');
  });
  socket.on('peer-gender', gender => { if (gender === 'female' || gender === 'male') { peerGender = gender; applyGender(); } });
  socket.on('message', data => { if (data && typeof data.text === 'string') addMessage(data.text, false, data.gender || peerGender); });
  socket.on('partner-left', () => {
    setMatched(false); setPresence(false); status.textContent = 'Не в сети';
    $('peerTitle').textContent = 'Собеседник отключился';
    addSystem('Собеседник вышел из сети. Нажмите «Новый собеседник», чтобы продолжить.'); nextBtn.disabled = false;
  });
  socket.on('rate-limited', () => addSystem('Слишком часто. Подождите несколько секунд.'));
  socket.on('no-compatible-partner', () => addSystem('Пока нет собеседника, подходящего под выбранные параметры. Ожидаем подключения…'));
  socket.on('stats', data => {
    if (data && Number.isFinite(data.online)) $('onlineCount').textContent = data.online;
    if (data && Number.isFinite(data.chats)) $('chatCount').textContent = data.chats;
  });
  socket.on('disconnect', () => {
    setMatched(false); setPresence(false); status.textContent = 'Соединение потеряно';
    if (!panel.classList.contains('hidden')) addSystem('Соединение с сервером потеряно. Обновите страницу.');
  });
})();
