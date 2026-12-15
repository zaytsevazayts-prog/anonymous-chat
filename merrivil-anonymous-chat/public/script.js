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
  const sel = { myGender: null, myAge: null, wantedGender: 'any', wantedAge: 'any' };
  ['myGender','myAge','wantedGender','wantedAge'].forEach(id => {
    $(id).addEventListener('click', e => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      $(id).querySelectorAll('.sel').forEach(x => x.classList.remove('sel'));
      b.classList.add('sel'); sel[id] = b.dataset.v; validateSettings();
    });
  });

  const photoInput = $('photoInput'), galleryBtn = $('galleryBtn'), reportBtn = $('reportBtn');
  let photoAt = 0, cooldown = 1500, lastSent = 0, cdTimer = null;

  function validateSettings() {
    const valid = sel.myGender && sel.myAge && ageConfirm.checked;
    startBtn.disabled = !valid;
    return Boolean(valid);
  }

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
    nextBtn.disabled = !value; reportBtn.disabled = !value; galleryBtn.disabled = !value;
    if (!value) stopPhotoTimer();
    if (value) {
      status.textContent = 'В сети · вы соединены'; setPresence(true); input.focus();
    } else {
      input.disabled = true; sendBtn.disabled = true;
    }
  }

  function toast(text) {
    let t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
    t.textContent = text; t.classList.add('on'); clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove('on'), 2200);
  }

  function addImage(src, mine, gender) {
    const el = document.createElement('div');
    const g = gender || (mine ? myGender : peerGender);
    el.className = `bubble image ${mine ? 'mine' : 'theirs'} ${g || ''}${mine ? '' : ' blurred'}`;
    const img = document.createElement('img'); img.alt = 'Фото'; img.src = src; el.appendChild(img);
    if (!mine) el.addEventListener('click', () => el.classList.remove('blurred'));
    img.addEventListener('load', () => { messages.scrollTop = messages.scrollHeight; });
    messages.appendChild(el); messages.scrollTop = messages.scrollHeight;
  }

  function stopPhotoTimer() {
    clearInterval(cdTimer); $('photoCd').textContent = ''; galleryBtn.classList.add('locked');
  }

  function startPhotoTimer() {
    clearInterval(cdTimer);
    const tick = () => {
      const left = Math.ceil((photoAt - Date.now()) / 1000);
      if (left > 0) { galleryBtn.classList.add('locked'); $('photoCd').textContent = left; }
      else { galleryBtn.classList.remove('locked'); $('photoCd').textContent = ''; clearInterval(cdTimer); }
    };
    tick(); cdTimer = setInterval(tick, 250);
  }

  galleryBtn.addEventListener('click', () => {
    if (!isMatched) return;
    const left = Math.ceil((photoAt - Date.now()) / 1000);
    if (left > 0) { toast(`Фото можно отправить через ${left} с`); return; }
    photoInput.click();
  });

  photoInput.addEventListener('change', () => {
    const file = photoInput.files[0]; photoInput.value = '';
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type) || !isMatched) return;
    if (Date.now() - lastSent < cooldown) { toast('Не так быстро'); return; }
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1280 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const data = c.toDataURL('image/jpeg', 0.8);
      lastSent = Date.now(); socket.emit('send-image', data); addImage(data, true, myGender);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  });

  reportBtn.addEventListener('click', () => {
    if (!isMatched) return;
    socket.emit('report-partner'); toast('Жалоба отправлена');
  });

  function sendText(text) {
    const clean = String(text || '').trim();
    if (!clean || !isMatched || clean.length > 1000) return;
    if (Date.now() - lastSent < cooldown) { toast('Не так быстро'); return; }
    lastSent = Date.now();
    addMessage(clean, true, myGender); socket.emit('send-message', clean); input.value = '';
  }

  function startSearch() {
    if (!validateSettings()) return;
    myGender = sel.myGender; peerGender = null;
    const preferences = { gender: sel.wantedGender, wantedAge: sel.wantedAge, myGender, myAge: sel.myAge };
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

  socket.on('identity', data => {
    if (data?.code) { myCode = data.code; $('myCode').textContent = myCode; }
  });

  socket.on('waiting', () => { status.textContent = 'Ищем собеседника…'; setPresence(false); });

  socket.on('matched', data => {
    messages.replaceChildren(); setMatched(true); setPresence(true);
    cooldown = data?.cooldownMs || 1500; lastSent = 0; photoAt = Date.now() + (data?.photoDelayMs || 15000); startPhotoTimer();
    if (data?.peerCode) $('peerCode').textContent = `Код собеседника: ${data.peerCode}`;
    if (data?.peerGender) { peerGender = data.peerGender; applyGender(); }
    $('peerTitle').textContent = 'Собеседник найден'; addSystem('Собеседник найден. Приятного общения!');
  });

  socket.on('peer-gender', gender => {
    if (gender === 'female' || gender === 'male') { peerGender = gender; applyGender(); }
  });

  socket.on('message', data => {
    if (data && typeof data.text === 'string') addMessage(data.text, false, data.gender || peerGender);
  });

  socket.on('partner-left', () => {
    setMatched(false); setPresence(false); status.textContent = 'Не в сети';
    $('peerTitle').textContent = 'Собеседник отключился';
    addSystem('Собеседник вышел из сети. Нажмите «Новый собеседник», чтобы продолжить.'); nextBtn.disabled = false;
  });

  socket.on('rate-limited', () => toast('Не так быстро'));
  socket.on('image', data => {
    if (data && typeof data.data === 'string') addImage(data.data, false, data.gender || peerGender);
  });

  socket.on('image-blocked', d => toast(d?.reason === 'early' ? `Фото можно отправить через ${Math.ceil(d.leftMs / 1000)} с` : 'Фото не отправлено'));
  socket.on('banned', () => { addSystem('Доступ временно ограничен из-за жалоб.'); });
  socket.on('connect_error', () => { status.textContent = 'Нет доступа'; });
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
