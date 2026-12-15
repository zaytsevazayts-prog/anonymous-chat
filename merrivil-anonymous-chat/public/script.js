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
  // ===== Параметры поиска (интерфейс собирается здесь, стили подключаются отсюда же) =====
  const SX_CSS = `
.sx{text-align:left;color:#2b231d}
.sx-title{font-size:20px;font-weight:800;letter-spacing:-.4px;margin:0 0 14px 2px}
.sx-tabs{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px}
.sx-sum{display:flex;align-items:center;gap:10px;min-width:0;padding:12px 12px;border-radius:18px;border:2px solid transparent;background:#f6eedf;box-shadow:inset 0 0 0 1px #eadfcb;color:inherit;text-align:left;cursor:pointer;font:inherit;transition:border-color .15s,background .15s,box-shadow .15s}
.sx-sum.active{border-color:#6d2bb0;background:#fffaf2;box-shadow:0 6px 18px #6d16a822}
.sx-sum .sx-ico{width:30px;height:30px;flex:none;display:grid;place-items:center}
.sx-sum svg{width:28px;height:28px;fill:none;stroke-width:2.3;stroke-linecap:round;stroke-linejoin:round}
.sx-sum span{min-width:0;display:grid;gap:1px}
.sx-sum small{font-size:10px;font-weight:800;letter-spacing:1px;color:#8d8276}
.sx-sum b{font-size:15px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sx-sum em{font-style:normal;font-size:11px;color:#8d8276;white-space:nowrap}
.sx-tiles{display:grid;gap:10px}
.sx-tiles.two{grid-template-columns:1fr 1fr}
.sx-tiles.three{grid-template-columns:repeat(3,1fr)}
.sx-tile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:104px;padding:14px 6px 12px;border-radius:20px;border:2px solid transparent;background:linear-gradient(180deg,#fffaf0,#f6edde);box-shadow:inset 0 0 0 1px #eadfcb;color:inherit;font:inherit;cursor:pointer;transition:border-color .15s,box-shadow .15s,transform .15s}
.sx-tile:active{transform:scale(.98)}
.sx-tile svg{width:44px;height:44px;fill:none;stroke-width:2.3;stroke-linecap:round;stroke-linejoin:round}
.sx-tile span{font-size:14px;font-weight:700;color:#5b5047}
.sx-tile.sel{border-color:#6d2bb0;background:#fffaf2;box-shadow:0 8px 20px #6d16a822}
.sx-tile.sel span{color:#3d0f66}
.sx-label{display:flex;justify-content:space-between;align-items:center;margin:20px 4px 10px;font-size:11px;font-weight:800;letter-spacing:1px;color:#6e6358}
.sx-label b{font-size:12px;letter-spacing:0;color:#a05ab8}
.sx-chips{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.sx-chip{padding:12px 0;border-radius:999px;border:2px solid transparent;background:#f6eedf;box-shadow:inset 0 0 0 1px #eadfcb;color:#6b6055;font:inherit;font-size:13px;font-weight:700;cursor:pointer;transition:all .15s}
.sx-chip.sel{border-color:#6d2bb0;background:linear-gradient(135deg,#6d16a8,#9b2bc4);box-shadow:0 6px 16px #6d16a833;color:#fff}
.sx-range{position:relative;height:40px;margin:4px 14px 0}
.sx-track,.sx-fill{position:absolute;top:17px;height:6px;border-radius:3px}
.sx-track{left:0;right:0;background:#ead9ee}
.sx-fill{background:linear-gradient(90deg,#c27ad6,#7417a9)}
.sx-range input{position:absolute;left:-13px;top:0;width:calc(100% + 26px);height:40px;margin:0;background:none;pointer-events:none;-webkit-appearance:none;appearance:none;outline:none}
.sx-range input::-webkit-slider-runnable-track{height:40px;background:none}
.sx-range input::-moz-range-track{height:40px;background:none}
.sx-range input::-webkit-slider-thumb{-webkit-appearance:none;pointer-events:auto;width:26px;height:26px;margin-top:7px;border-radius:50%;background:#fffaf2;border:3px solid #b45cc9;box-shadow:0 2px 8px #4a1a6a33;cursor:grab}
.sx-range input::-moz-range-thumb{pointer-events:auto;width:20px;height:20px;border-radius:50%;background:#fffaf2;border:3px solid #b45cc9;box-shadow:0 2px 8px #4a1a6a33;cursor:grab}
.sx-range input:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 4px #8c1bc533}
.sx-ticks{position:relative;height:20px;margin:2px 14px 0}
.sx-ticks i{position:absolute;top:0;transform:translateX(-50%);font-style:normal;font-size:11px;color:#8d8276}
.sx-tile:focus-visible,.sx-chip:focus-visible,.sx-sum:focus-visible{outline:3px solid #8c1bc533;outline-offset:2px}
@media(max-width:420px){.sx-tile{min-height:94px}.sx-tile svg{width:38px;height:38px}.sx-sum b{font-size:14px}}
/* галерея, фото, жалоба, уведомление */
.gallery-btn{position:relative;width:44px;height:44px;flex:none;border:0;border-radius:50%;background:#efe5f7;color:#6d16a8;display:grid;place-items:center;cursor:pointer;padding:0}
.gallery-btn svg,.report-btn svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.composer .gallery-btn{background:#efe5f7;color:#6d16a8;font-size:inherit}
.gallery-btn.locked{opacity:.5}
.gallery-btn:disabled{opacity:.3;cursor:not-allowed}
.photo-cd{position:absolute;right:-3px;top:-3px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#bd315f;color:#fff;font-size:11px;font-style:normal;display:none;place-items:center}
.gallery-btn.locked .photo-cd:not(:empty){display:grid}
.report-btn{margin-right:8px;display:grid;place-items:center}
.report-btn:disabled{opacity:.35;cursor:not-allowed}
.chat-head{gap:8px}.chat-head .peer{flex:1}
.bubble.image{padding:4px;position:relative;overflow:hidden;max-width:min(78%,360px)}
.bubble.image img{display:block;width:100%;max-height:360px;object-fit:cover;border-radius:14px}
.bubble.image.blurred{cursor:pointer}
.bubble.image.blurred img{filter:blur(26px)}
.bubble.image.blurred::after{content:"Нажмите, чтобы открыть";position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-size:12px;font-weight:700;text-shadow:0 1px 6px #000a}
#toast{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);padding:10px 16px;border-radius:999px;background:#2b2230ee;color:#fff;font-size:12px;opacity:0;pointer-events:none;transition:opacity .2s;z-index:50}
#toast.on{opacity:1}
`;
  const styleEl = document.createElement('style'); styleEl.textContent = SX_CSS; document.head.appendChild(styleEl);

  const AGE_STOPS = [18, 21, 25, 30, 40, 50], AGE_LABELS = ['18', '21', '25', '30', '40', '50+'];
  const ICON = {
    male: '<svg viewBox="0 0 24 24" stroke="#4d86d8"><circle cx="10" cy="14" r="5"/><path d="M14 10l6-6M15 4h5v5"/></svg>',
    female: '<svg viewBox="0 0 24 24" stroke="#e0508c"><circle cx="12" cy="9" r="5"/><path d="M12 14v8M9 18h6"/></svg>',
    any: '<svg viewBox="0 0 24 24" stroke="url(#sxq)"><path d="M7.5 8.5a4.5 4.5 0 1 1 7.2 3.6c-1.6 1.1-2.7 1.9-2.7 3.9"/><path d="M12 20.4v.2"/></svg>'
  };
  const sel = { myGender: null, myAge: null, wantedGender: 'any', lo: 0, hi: AGE_STOPS.length - 1 };
  let advanced = false;
  const box = document.querySelector('.search-settings');
  box.innerHTML = `
<div class="sx">
  <svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="sxq" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4d86d8"/><stop offset="1" stop-color="#e0508c"/></linearGradient></defs></svg>
  <div class="sx-title">Параметры поиска</div>
  <div class="sx-tabs">
    <button type="button" class="sx-sum active" data-tab="me"><i class="sx-ico" id="sumMeIco">${ICON.any}</i><span><small>ТЫ</small><b id="sumMeVal">Выбери</b><em id="sumMeSub">пол и возраст</em></span></button>
    <button type="button" class="sx-sum" data-tab="seek"><i class="sx-ico" id="sumSeekIco">${ICON.any}</i><span><small>ИЩЕШЬ</small><b id="sumSeekVal">Любого</b><em id="sumSeekSub">любой возраст</em></span></button>
  </div>
  <div data-pane="me">
    <div class="sx-tiles two" id="meGender">
      <button type="button" class="sx-tile" data-v="male">${ICON.male}<span>Я парень</span></button>
      <button type="button" class="sx-tile" data-v="female">${ICON.female}<span>Я девушка</span></button>
    </div>
    <div class="sx-label">МОЙ ВОЗРАСТ</div>
    <div class="sx-chips" id="meAge">
      <button type="button" class="sx-chip" data-v="18-21">18–21</button><button type="button" class="sx-chip" data-v="22-25">22–25</button><button type="button" class="sx-chip" data-v="26-39">26–39</button><button type="button" class="sx-chip" data-v="40+">40+</button>
    </div>
  </div>
  <div data-pane="seek" class="hidden">
    <div class="sx-tiles three" id="seekGender">
      <button type="button" class="sx-tile" data-v="male">${ICON.male}<span>Парня</span></button>
      <button type="button" class="sx-tile sel" data-v="any">${ICON.any}<span>Неважно</span></button>
      <button type="button" class="sx-tile" data-v="female">${ICON.female}<span>Девушку</span></button>
    </div>
    <div class="sx-label"><span>ВОЗРАСТ СОБЕСЕДНИКА</span><b id="rangeVal">Любой</b></div>
    <div class="sx-range">
      <div class="sx-track"></div><div class="sx-fill" id="rangeFill"></div>
      <input type="range" id="rangeLo" min="0" max="${AGE_STOPS.length - 1}" step="1" value="0" aria-label="Возраст собеседника от">
      <input type="range" id="rangeHi" min="0" max="${AGE_STOPS.length - 1}" step="1" value="${AGE_STOPS.length - 1}" aria-label="Возраст собеседника до">
    </div>
    <div class="sx-ticks">${AGE_LABELS.map((t, i) => `<i style="left:${i / (AGE_LABELS.length - 1) * 100}%">${t}</i>`).join('')}</div>
  </div>
</div>`;

  const GENDER_WORD = { male: 'Парень', female: 'Девушка' }, SEEK_WORD = { male: 'Парня', female: 'Девушку', any: 'Любого' };
  const rangeText = () => {
    const last = AGE_STOPS.length - 1;
    if (sel.lo === 0 && sel.hi === last) return 'Любой';
    if (sel.lo === sel.hi) return AGE_LABELS[sel.lo];
    return `${AGE_LABELS[sel.lo]}–${AGE_LABELS[sel.hi]}`;
  };
  function showPane(name) {
    box.querySelectorAll('[data-pane]').forEach(p => p.classList.toggle('hidden', p.dataset.pane !== name));
    box.querySelectorAll('.sx-sum').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  }
  function refreshSummary() {
    $('sumMeVal').textContent = sel.myGender ? GENDER_WORD[sel.myGender] : 'Выбери';
    $('sumMeSub').textContent = sel.myAge ? `${sel.myAge.replace('-', '–')} лет` : 'пол и возраст';
    $('sumMeIco').innerHTML = sel.myGender ? ICON[sel.myGender] : ICON.any;
    $('sumSeekVal').textContent = SEEK_WORD[sel.wantedGender];
    $('sumSeekSub').textContent = rangeText() === 'Любой' ? 'любой возраст' : `${rangeText()} лет`;
    $('sumSeekIco').innerHTML = ICON[sel.wantedGender];
    $('rangeVal').textContent = rangeText();
  }
  function refreshRange() {
    const last = AGE_STOPS.length - 1;
    $('rangeLo').value = sel.lo; $('rangeHi').value = sel.hi;
    $('rangeFill').style.left = `${sel.lo / last * 100}%`;
    $('rangeFill').style.width = `${(sel.hi - sel.lo) / last * 100}%`;
    $('rangeLo').style.zIndex = sel.lo > last / 2 ? 3 : 1; $('rangeHi').style.zIndex = 2;
    refreshSummary();
  }
  function pickIn(containerId, onPick) {
    const c = $(containerId);
    c.addEventListener('click', e => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      c.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel');
      onPick(b.dataset.v);
    });
  }
  pickIn('meGender', v => { sel.myGender = v; afterMe(); });
  pickIn('meAge', v => { sel.myAge = v; afterMe(); });
  pickIn('seekGender', v => { sel.wantedGender = v; refreshSummary(); });
  function afterMe() {
    refreshSummary(); validateSettings();
    if (sel.myGender && sel.myAge && !advanced) { advanced = true; setTimeout(() => showPane('seek'), 250); }
  }
  box.querySelectorAll('.sx-sum').forEach(b => b.addEventListener('click', () => showPane(b.dataset.tab)));
  $('rangeLo').addEventListener('input', e => { sel.lo = Math.min(Number(e.target.value), sel.hi); refreshRange(); });
  $('rangeHi').addEventListener('input', e => { sel.hi = Math.max(Number(e.target.value), sel.lo); refreshRange(); });
  refreshRange();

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
    nextBtn.disabled = !value; reportBtn.disabled = !value; galleryBtn.disabled = !value; if (!value) stopPhotoTimer(); if (value) { status.textContent = 'В сети · вы соединены'; setPresence(true); input.focus(); }
    else { input.disabled = true; sendBtn.disabled = true; }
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
    const preferences = { gender: sel.wantedGender, minAge: AGE_STOPS[sel.lo], maxAge: sel.hi === AGE_STOPS.length - 1 ? 100 : AGE_STOPS[sel.hi], myGender, myAge: sel.myAge };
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
    cooldown = data?.cooldownMs || 1500; lastSent = 0; photoAt = Date.now() + (data?.photoDelayMs || 15000); startPhotoTimer();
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
  socket.on('rate-limited', () => toast('Не так быстро'));
  socket.on('image', data => { if (data && typeof data.data === 'string') addImage(data.data, false, data.gender || peerGender); });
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
