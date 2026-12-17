/* MAGNET MATES – main.js
 * Vòng lặp game, điều khiển, giao diện, âm thanh tổng hợp và lưu dữ liệu LocalStorage.
 */
(function () {
  'use strict';
  const D = window.MM_DATA;
  const { World } = window.MM_ENGINE;
  const { Renderer, COLORS } = window.MM_RENDER;
  const $ = (id) => document.getElementById(id);
  const SAVE_KEY = 'magnetmates_save_v1';

  // ---------------------------------------------------------------- Lưu dữ liệu
  const defaultSave = () => ({ unlocked: 1, stars: {}, best: {}, lastLevel: 0, settings: { sound: true, volume: 70, hints: true, labels: false, debug: false }, tutorialSeen: {} });
  let save = defaultSave();
  function loadSave() {
    try { const raw = localStorage.getItem(SAVE_KEY); if (raw) { const s = JSON.parse(raw); save = Object.assign(defaultSave(), s); save.settings = Object.assign(defaultSave().settings, s.settings || {}); } } catch (e) { /* trình duyệt chặn lưu trữ */ }
  }
  function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* bỏ qua */ } }

  // ---------------------------------------------------------------- Âm thanh (Web Audio, không cần file)
  const audio = {
    ctx: null, master: null, hum: null, humGain: null,
    init() {
      if (this.ctx) return;
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
        this.hum = this.ctx.createOscillator(); this.hum.type = 'sawtooth';
        const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600;
        this.humGain = this.ctx.createGain(); this.humGain.gain.value = 0;
        this.hum.connect(f); f.connect(this.humGain); this.humGain.connect(this.master); this.hum.start();
        this.applyVolume();
      } catch (e) { this.ctx = null; }
    },
    applyVolume() { if (this.master) this.master.gain.value = save.settings.sound ? save.settings.volume / 100 * 0.5 : 0; },
    tone(freq, dur, type, vol, slide) {
      if (!this.ctx || !save.settings.sound) return;
      const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
      g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
    },
    play(name, arg) {
      switch (name) {
        case 'jump': this.tone(arg === 'NET' ? 330 : 440, 0.15, 'square', 0.12, 1.8); break;
        case 'land': this.tone(120, 0.08, 'triangle', 0.15, 0.6); break;
        case 'impact': this.tone(90, 0.15, 'square', 0.18, 0.5); break;
        case 'flip': this.tone(arg === 'N' ? 520 : 390, 0.1, 'sine', 0.2, 1.5); setTimeout(() => this.tone(arg === 'N' ? 780 : 585, 0.1, 'sine', 0.15), 70); break;
        case 'anchor': this.tone(160, 0.2, 'square', 0.2, 0.7); break;
        case 'click': this.tone(600, 0.04, 'square', 0.1); break;
        case 'deny': this.tone(140, 0.15, 'sawtooth', 0.12, 0.8); break;
        case 'switch': this.tone(700, 0.05, 'triangle', 0.12); break;
        case 'switchOn': this.tone(660, 0.08, 'square', 0.12); setTimeout(() => this.tone(990, 0.12, 'square', 0.12), 80); break;
        case 'switchOff': this.tone(500, 0.1, 'square', 0.1, 0.6); break;
        case 'door': this.tone(110, 0.35, 'sawtooth', 0.08, 1.4); break;
        case 'checkpoint': this.tone(523, 0.1, 'triangle', 0.15); setTimeout(() => this.tone(784, 0.15, 'triangle', 0.15), 90); break;
        case 'fail': this.tone(300, 0.5, 'sawtooth', 0.2, 0.2); break;
        case 'win': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, 'square', 0.14), i * 110)); break;
        case 'ui': this.tone(820, 0.05, 'triangle', 0.1); break;
      }
    },
    setHum(on, pole, attract) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      this.humGain.gain.setTargetAtTime(on && save.settings.sound ? 0.06 : 0, t, 0.05);
      if (on) this.hum.frequency.setTargetAtTime((pole === 'N' ? 110 : 147) * (attract ? 1 : 1.5), t, 0.05);
    }
  };

  // ---------------------------------------------------------------- Co giãn khung 16:9
  const stage = $('stage');
  function fit() {
    const k = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    stage.style.transform = `scale(${k})`;
  }
  window.addEventListener('resize', fit); fit();

  // ---------------------------------------------------------------- Điều khiển
  const keys = {}; const pressed = new Set();
  const mouse = { x: 640, y: 360, down: false, inside: false };
  const canvas = $('game');
  const renderer = new Renderer(canvas);
  const KEYMAP = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'jump', Space: 'jump', ArrowUp: 'jump', Tab: 'switch', KeyQ: 'flip', KeyS: 'anchor', ArrowDown: 'anchor', KeyE: 'interact', KeyR: 'restart', Escape: 'pause', F2: 'labels', F3: 'debug', KeyH: 'guide', Enter: 'confirm' };
  window.addEventListener('keydown', (e) => {
    const a = KEYMAP[e.code];
    if (!a) return;
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F2', 'F3'].includes(e.code)) e.preventDefault();
    audio.init();
    if (!keys[a]) pressed.add(a);
    keys[a] = true;
    onKeyAction(a, e);
  });
  window.addEventListener('keyup', (e) => { const a = KEYMAP[e.code]; if (a) keys[a] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; });
  function toCanvas(e) { const r = canvas.getBoundingClientRect(); mouse.x = (e.clientX - r.left) / r.width * 1280; mouse.y = (e.clientY - r.top) / r.height * 720; }
  canvas.addEventListener('mousemove', toCanvas);
  canvas.addEventListener('mousedown', (e) => { audio.init(); toCanvas(e); if (e.button === 0) mouse.down = true; if (e.button === 2) pressed.add('flip'); });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mouseenter', () => { mouse.inside = true; });
  canvas.addEventListener('mouseleave', () => { mouse.inside = false; });

  // ---------------------------------------------------------------- Trạng thái game
  let world = null, levelIndex = 0, mode = 'menu', lastHint = '';
  const screens = ['menu', 'levels', 'guide', 'settings', 'pause', 'win', 'fail', 'intro'];
  let returnFromGuide = 'menu', returnFromSettings = 'menu';
  function show(name) {
    for (const s of screens) $('scr-' + s).classList.toggle('hidden', s !== name);
    $('hud').classList.toggle('hidden', !world || name === 'menu' || name === 'levels');
  }
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add('hidden'), 1800); }
  const fmt = (s) => { s = Math.max(0, s); const m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + String(r).padStart(2, '0'); };

  function startLevel(i) {
    levelIndex = i; world = new World(i); renderer.setWorld(world);
    save.lastLevel = i; writeSave();
    const L = world.L;
    $('hud-lvnum').textContent = String(i + 1).padStart(2, '0');
    $('hud-lvname').textContent = L.name; $('hud-obj').textContent = L.objective;
    lastHint = '';
    if (!save.tutorialSeen[L.id]) {
      $('intro-num').textContent = String(i + 1).padStart(2, '0');
      $('intro-title').textContent = L.intro.title; $('intro-text').textContent = L.intro.text;
      $('intro-keys').innerHTML = L.intro.keys.map(k => `<kbd>${k}</kbd>`).join('');
      mode = 'intro'; show('intro');
    } else { mode = 'play'; show(null); }
  }
  function restart() { if (world) { audio.play('ui'); startLevelQuiet(levelIndex); } }
  function startLevelQuiet(i) { const keepSeen = save.tutorialSeen; startLevel(i); }
  function pause() { if (mode !== 'play') return; mode = 'pause'; show('pause'); audio.setHum(false); }
  function resume() { mode = 'play'; show(null); }

  function onKeyAction(a, e) {
    if (a === 'labels') { renderer.showLabels = !renderer.showLabels; save.settings.labels = renderer.showLabels; writeSave(); toast(renderer.showLabels ? 'Đang hiện mã asset' : 'Đã ẩn mã asset'); }
    if (a === 'debug') { renderer.showDebug = !renderer.showDebug; save.settings.debug = renderer.showDebug; writeSave(); }
    if (mode === 'play') {
      if (a === 'pause') pause();
      else if (a === 'restart') restart();
      else if (a === 'guide') { pause(); returnFromGuide = 'pause'; show('guide'); }
    } else if (mode === 'pause') {
      if (a === 'pause') resume();
      else if (a === 'restart') restart();
    } else if (mode === 'fail') {
      if (a === 'jump' || a === 'confirm') doRespawn();
      else if (a === 'restart') restart();
    } else if (mode === 'win') {
      if (a === 'confirm') $('btn-next').click();
      else if (a === 'restart') restart();
    } else if (mode === 'intro') {
      if (a === 'confirm' || a === 'jump') $('btn-intro-ok').click();
    }
  }
  function doRespawn() { if (!world || world.state !== 'fail') return; world.respawn(); mode = 'play'; show(null); }

  // ---------------------------------------------------------------- Giao diện
  function bind(id, fn) { $(id).addEventListener('click', () => { audio.init(); audio.play('ui'); fn(); }); }
  bind('btn-play', () => startLevel(Math.min(save.unlocked - 1, Math.max(0, save.lastLevel))));
  bind('btn-levels', () => { buildLevelGrid(); mode = 'levels'; show('levels'); });
  bind('btn-guide', () => { returnFromGuide = 'menu'; show('guide'); });
  bind('btn-settings', () => { returnFromSettings = 'menu'; openSettings(); });
  document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => { audio.play('ui'); mode = 'menu'; show('menu'); }));
  bind('btn-guide-close', () => { if (returnFromGuide === 'pause') { mode = 'pause'; show('pause'); } else { mode = 'menu'; show('menu'); } });
  bind('btn-settings-close', () => { if (returnFromSettings === 'pause') { mode = 'pause'; show('pause'); } else { mode = 'menu'; show('menu'); } });
  bind('btn-pause', pause);
  bind('btn-restart', restart);
  bind('btn-guide-hud', () => { pause(); returnFromGuide = 'pause'; show('guide'); });
  bind('btn-resume', resume);
  bind('btn-p-restart', restart);
  bind('btn-p-guide', () => { returnFromGuide = 'pause'; show('guide'); });
  bind('btn-p-settings', () => { returnFromSettings = 'pause'; openSettings(); });
  bind('btn-p-levels', () => { world = null; buildLevelGrid(); mode = 'levels'; show('levels'); });
  bind('btn-p-menu', () => { world = null; mode = 'menu'; show('menu'); });
  bind('btn-next', () => { if (levelIndex + 1 < D.levels.length) startLevel(levelIndex + 1); else { world = null; mode = 'menu'; show('menu'); } });
  bind('btn-w-restart', restart);
  bind('btn-w-levels', () => { world = null; buildLevelGrid(); mode = 'levels'; show('levels'); });
  bind('btn-respawn', doRespawn);
  bind('btn-f-restart', restart);
  bind('btn-f-menu', () => { world = null; mode = 'menu'; show('menu'); });
  bind('btn-intro-ok', () => { save.tutorialSeen[world.L.id] = true; writeSave(); mode = 'play'; show(null); });
  bind('btn-reset', () => {
    // Xác nhận 2 bước ngay trong giao diện (không dùng hộp confirm của trình duyệt)
    const btn = $('btn-reset');
    if (!btn.dataset.armed) {
      btn.dataset.armed = '1'; btn.textContent = 'Nhấn lần nữa để XÓA – không hoàn tác được';
      setTimeout(() => { delete btn.dataset.armed; btn.textContent = 'Xóa dữ liệu & chơi lại từ đầu'; }, 4000);
      return;
    }
    delete btn.dataset.armed; btn.textContent = 'Xóa dữ liệu & chơi lại từ đầu';
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { }
    save = defaultSave(); writeSave(); applySettingsUI(); renderer.showLabels = false; renderer.showDebug = false; audio.applyVolume();
    world = null; mode = 'menu'; show('menu'); toast('Đã xóa dữ liệu. Bắt đầu lại từ Màn 01!');
  });

  function openSettings() { applySettingsUI(); mode = mode === 'pause' ? 'pause' : 'settings'; show('settings'); }
  function applySettingsUI() {
    $('set-sound').checked = save.settings.sound; $('set-volume').value = save.settings.volume;
    $('set-hints').checked = save.settings.hints; $('set-labels').checked = renderer.showLabels; $('set-debug').checked = renderer.showDebug;
  }
  $('set-sound').addEventListener('change', (e) => { save.settings.sound = e.target.checked; audio.init(); audio.applyVolume(); writeSave(); });
  $('set-volume').addEventListener('input', (e) => { save.settings.volume = +e.target.value; audio.applyVolume(); writeSave(); });
  $('set-hints').addEventListener('change', (e) => { save.settings.hints = e.target.checked; writeSave(); });
  $('set-labels').addEventListener('change', (e) => { renderer.showLabels = e.target.checked; save.settings.labels = e.target.checked; writeSave(); });
  $('set-debug').addEventListener('change', (e) => { renderer.showDebug = e.target.checked; save.settings.debug = e.target.checked; writeSave(); });

  function buildLevelGrid() {
    const g = $('level-grid'); g.innerHTML = '';
    D.levels.forEach((L, i) => {
      const locked = i >= save.unlocked;
      const st = save.stars[L.id] || 0;
      const b = document.createElement('button');
      b.className = 'lvcard' + (locked ? ' locked' : '');
      b.setAttribute('data-ui', 'UI_02_02');
      b.innerHTML = `<span class="diff">Độ khó ${'●'.repeat(L.difficulty)}${'○'.repeat(4 - L.difficulty)}</span><div class="num">${String(i + 1).padStart(2, '0')}</div><div class="nm">${L.name}</div><div class="mech">${L.newMechanic}</div><div class="st">${'<span>★</span>'.repeat(st)}${'<span class="off">★</span>'.repeat(3 - st)}</div><div class="bt">${save.best[L.id] ? 'Kỷ lục: ' + fmt(save.best[L.id]) : 'Chưa hoàn thành'} • Chuẩn: ${fmt(L.parTime)}</div>`;
      if (!locked) b.addEventListener('click', () => { audio.play('ui'); startLevel(i); });
      g.appendChild(b);
    });
  }

  function onWin() {
    const r = world.result, L = world.L;
    save.stars[L.id] = Math.max(save.stars[L.id] || 0, r.stars);
    if (!save.best[L.id] || r.time < save.best[L.id]) save.best[L.id] = r.time;
    save.unlocked = Math.max(save.unlocked, Math.min(D.levels.length, levelIndex + 2));
    writeSave();
    const last = levelIndex + 1 >= D.levels.length;
    $('win-title').textContent = last ? 'BẠN ĐÃ HOÀN THÀNH MAGNET MATES!' : 'HOÀN THÀNH MÀN ' + String(levelIndex + 1).padStart(2, '0') + '!';
    $('win-stars').innerHTML = [0, 1, 2].map(i => `<span class="${i < r.stars ? 'on' : 'off'}" style="animation-delay:${i * 0.18}s">★</span>`).join('');
    $('win-time').textContent = fmt(r.time); $('win-par').textContent = 'Chuẩn: ' + fmt(L.parTime);
    $('win-fails').textContent = r.fails;
    $('btn-next').textContent = last ? 'Về menu chính' : 'Màn tiếp theo →';
    mode = 'win'; show('win');
  }
  function onFail() {
    const names = { MAG: 'Mag', NET: 'Net' };
    const why = { fall: 'đã rơi xuống vực!', spike: 'chạm phải gai điện!', roller: 'bị con lăn điện va phải!' };
    $('fail-reason').textContent = names[world.failWho] + ' ' + why[world.failReason];
    $('btn-respawn').textContent = world.checkpoint ? 'Hồi sinh tại điểm kiểm tra (Space)' : 'Hồi sinh tại điểm xuất phát (Space)';
    mode = 'fail'; show('fail');
  }

  // ---------------------------------------------------------------- HUD
  function updateHUD() {
    if (!world) return;
    $('hud-time').textContent = fmt(world.time); $('hud-fails').textContent = world.fails;
    for (const k of ['MAG', 'NET']) {
      const c = world.chars[k];
      $('card-' + k).classList.toggle('active', world.active === k);
      const p = $('pole-' + k); p.textContent = c.pole; p.className = 'pole ' + c.pole;
      const e = $('en-' + k); e.style.width = (c.energy / c.def.energyMax * 100) + '%'; e.classList.toggle('hot', c.overheat > 0);
      $('st-' + k).textContent = c.overheat > 0 ? 'Quá nhiệt!' : c.anchored ? '⚓ Đang neo' : c.casting ? (c.fieldTargets && c.fieldTargets.length ? 'Đang tác động lực' : 'Đang phát lực') : 'Tầm ' + c.def.fieldRange;
    }
    // Gợi ý theo vùng
    let hint = '';
    if (save.settings.hints) {
      const A = world.chars[world.active];
      const col = (A.x + A.w / 2) / D.physics.tile, row = (A.y + A.h / 2) / D.physics.tile;
      for (const h of world.L.hints) {
        const z = h.zone;
        if (col >= z[0] && col < z[2] + 1 && row >= z[1] && row < z[3] + 1 && (!h.who || h.who === world.active)) hint = h.text;
      }
      if (!hint) hint = world.L.objective;
    }
    const bar = $('hint-bar');
    bar.classList.toggle('off', !hint);
    if (hint !== lastHint) { $('hint-text').textContent = hint; lastHint = hint; }
  }

  // ---------------------------------------------------------------- Vòng lặp
  let last = performance.now(), acc = 0;
  const STEP = D.physics.fixedStep;
  function frame(now) {
    let dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (world) {
      if (mode === 'play') {
        acc += dt;
        let first = true;
        const camX = renderer.camX;
        while (acc >= STEP) {
          const input = {
            left: keys.left, right: keys.right, jumpHeld: keys.jump,
            jumpPressed: first && pressed.has('jump'), switchPressed: first && pressed.has('switch'),
            flipPressed: first && pressed.has('flip'), anchorPressed: first && pressed.has('anchor'),
            interactPressed: first && pressed.has('interact'),
            cast: mouse.down, aimX: mouse.x + camX, aimY: mouse.y
          };
          world.step(input, STEP);
          first = false; acc -= STEP;
          if (world.state !== 'play') break;
        }
        pressed.clear();
        const A = world.chars[world.active];
        const tgt = A.fieldTargets && A.fieldTargets.find(f => f.t.kind !== 'dev');
        audio.setHum(A.casting, A.pole, tgt ? tgt.attract : true);
        if (world.state === 'win') { audio.setHum(false); setTimeout(onWin, 900); mode = 'winwait'; }
        else if (world.state === 'fail') { audio.setHum(false); setTimeout(onFail, 800); mode = 'failwait'; }
      } else { pressed.clear(); acc = 0; if (mode === 'winwait' || mode === 'failwait') world.step({}, dt); }
      renderer.handleEvents(world, audio);
      renderer.draw(world, mode === 'pause' || mode === 'intro' ? 0 : dt, { mouse: mouse.inside && mode === 'play' ? { x: mouse.x + renderer.camX, y: mouse.y } : null });
      updateHUD();
    } else {
      pressed.clear();
      if (mode === 'gallery') drawGallery(dt); else drawMenuArt(dt);
    }
    requestAnimationFrame(frame);
  }

  // Hình minh họa menu: Mag & Net hút nhau (AST_ILL_01)
  const menuCv = $('menu-art'), mctx = menuCv.getContext('2d');
  const menuR = new Renderer(menuCv);
  let menuT = 0;
  function drawMenuArt(dt) {
    menuT += dt;
    // nền cho canvas chính phía sau menu
    renderer.ctx.setTransform(1, 0, 0, 1, 0, 0); renderer.camX = menuT * 30; renderer.t += dt; renderer.drawBackground(renderer.ctx);
    mctx.clearRect(0, 0, 360, 150);
    const fakeW = { state: 'play', active: 'MAG' };
    const mk = (key, x) => { const c = D.characters[key]; return { key, def: c, x: x - c.w / 2, y: 120 - c.h, w: c.w, h: c.h, pole: c.pole, anim: 'cast', animT: menuT, facing: key === 'MAG' ? 1 : -1, casting: true, aimX: key === 'MAG' ? 1 : -1, aimY: 0, energy: 100, blink: Math.sin(menuT * 2) > 0.97 ? -1 : 1, squash: 0, vx: 0, mag: null }; };
    const off = Math.sin(menuT * 2) * 10;
    const m = mk('MAG', 110 + off), n = mk('NET', 250 - off);
    menuR.t = menuT;
    mctx.save(); mctx.scale(1, 1);
    // đường sức giữa hai nhân vật
    mctx.strokeStyle = COLORS.accent; mctx.lineWidth = 3; mctx.globalAlpha = 0.8;
    mctx.beginPath(); for (let s = 0; s <= 1.001; s += 0.04) { const x = 125 + off + (110 - 2 * off) * s, y = 100 + Math.sin(s * 16 - menuT * 10) * 6 * Math.sin(s * Math.PI); s === 0 ? mctx.moveTo(x, y) : mctx.lineTo(x, y); } mctx.stroke();
    mctx.globalAlpha = 1;
    menuR.drawChar(mctx, m, fakeW, false); menuR.drawChar(mctx, n, fakeW, false);
    mctx.restore();
  }

  // ---------------------------------------------------------------- UI_11 Thư viện asset
  const ANIMS = [['idle', 'Đứng yên'], ['run', 'Chạy'], ['jump', 'Nhảy'], ['fall', 'Rơi'], ['pulled', 'Bị kéo'], ['pushed', 'Bị đẩy'], ['impact', 'Va chạm'], ['cast', 'Kích hoạt lực'], ['anchor', 'Neo chân'], ['interact', 'Tương tác'], ['stun', 'Choáng'], ['win', 'Chiến thắng'], ['lose', 'Thất bại']];
  const galCv = $('gallery'), gctx = galCv.getContext('2d'), galR = new Renderer(galCv);
  let galT = 0;
  function drawGallery(dt) {
    galT += dt; galR.t = galT; galR.fx.update(dt);
    const g = gctx; g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#1D1F3A'; g.fillRect(0, 0, 1280, 720);
    g.fillStyle = COLORS.accent; g.font = '900 24px system-ui'; g.textAlign = 'left';
    g.fillText('THƯ VIỆN ASSET – bản blockout trong prototype (mỗi ô ghi mã asset ở Sheet 06)', 24, 38);
    const label = (txt, x, y, col) => { g.fillStyle = col || '#C9CCE6'; g.font = '700 11px system-ui'; g.textAlign = 'center'; g.fillText(txt, x, y); };
    const fakeW = { state: 'play', active: 'MAG', chars: { MAG: { x: -999, y: -999, w: 1, h: 1, pole: 'N' } }, devActive: (id) => !!galState[id] };
    // Hàng nhân vật
    ['MAG', 'NET'].forEach((k, row) => {
      const c = D.characters[k];
      g.fillStyle = k === 'MAG' ? COLORS.nMain : COLORS.sMain; g.font = '900 15px system-ui'; g.textAlign = 'left';
      g.fillText(k === 'MAG' ? 'MAG – cực Bắc (AST_CHR_01)' : 'NET – cực Nam (AST_CHR_02)', 24, 60 + row * 168);
      ANIMS.forEach(([a, vn], i) => {
        const cxp = 60 + i * 94, base = 180 + row * 168;
        const ch = { key: k, def: c, w: c.w, h: c.h, pole: c.pole, anim: a, animT: galT % 1.2, facing: 1, casting: a === 'cast', aimX: 1, aimY: 0, energy: a === 'cast' ? 70 : 100, blink: 1, squash: 0, vx: a === 'run' ? 100 : 0, vy: 0, anchored: a === 'anchor', dead: false, overheat: 0,
          mag: a === 'pulled' ? { attract: true, hx: 80, hy: -40 } : a === 'pushed' ? { attract: false, fx: -1, fy: 0 } : null };
        g.save(); g.translate(cxp, base); g.scale(2, 2); ch.x = -c.w / 2; ch.y = -c.h; galR.drawChar(g, ch, fakeW, false); g.restore();
        label(vn, cxp, base + 18);
        label('AST_ANI_' + (k === 'MAG' ? 'M' : 'N') + String(i + 1).padStart(2, '0'), cxp, base + 31, COLORS.accent);
      });
    });
    // Hàng vật thể kim loại và trạng thái
    g.fillStyle = COLORS.accent; g.font = '900 15px system-ui'; g.textAlign = 'left';
    g.fillText('VẬT THỂ KIM LOẠI – trạng thái: bình thường / đang chịu lực / đang chuyển động / va chạm (bị khóa & được kích hoạt: xem hàng cơ cấu)', 24, 400);
    const mk = (type, pole, extra) => Object.assign({ kind: 'obj', type, w: D.types[type].w, h: D.types[type].h, pole, rot: galT * 2, shake: 0, impactT: 0 }, extra || {});
    const objs = [
      [mk('crate', 'N'), 'Khối sắt N – bình thường', 'AST_MET_01'],
      [mk('crate', 'S', { mag: {}, shake: 1 }), 'Khối sắt S – chịu lực', 'AST_MET_01'],
      [mk('crate', 'N', { moving: true }), 'Đang chuyển động', 'AST_MET_01'],
      [mk('crate', 'S', { impactT: (galT % 1) * 0.25 }), 'Va chạm', 'AST_MET_01'],
      [mk('ball', null), 'Quả cầu trung tính', 'AST_MET_02'],
      [mk('ball', null, { mag: {}, shake: 1 }), 'Quả cầu – bị hút', 'AST_MET_02'],
      [mk('beam', 'S', { w: 150 }), 'Thanh kim loại S', 'AST_MET_03'],
      [mk('post', null), 'Cọc neo sắt (cố định)', 'AST_MET_04']
    ];
    let ox = 40;
    objs.forEach(([o, vn, id]) => {
      o.x = ox + (o.type === 'beam' ? 0 : 20); o.y = 478 - o.h;
      if (o.moving) { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(o.x - 8 - i * 6, o.y + 10 + i * 9); g.lineTo(o.x - 24 - i * 6, o.y + 10 + i * 9); g.stroke(); } }
      galR.drawObj(g, o, fakeW);
      const mid = o.x + o.w / 2; label(vn, mid, 490); label(id, mid, 503, COLORS.accent);
      ox += o.type === 'beam' ? 190 : 132;
    });
    // Hàng cơ cấu & chướng ngại
    g.fillStyle = COLORS.accent; g.font = '900 15px system-ui'; g.textAlign = 'left';
    g.fillText('CƠ CẤU, CHƯỚNG NGẠI VÀ THIẾT BỊ (bị khóa ↔ được kích hoạt)', 24, 534);
    const blink = Math.floor(galT) % 2 === 0;
    galState.on = true; galState.off = false;
    const dev = (type, extra) => Object.assign({ kind: 'dev', type, w: D.types[type].w, h: D.types[type].h }, extra);
    const devs = [
      [dev('door', { x: 40, y: 580, h: 100, open: 0, powerBy: 'off' }), 'Cửa – khóa', 'AST_MEC_05'],
      [dev('door', { x: 120, y: 580, h: 100, open: 0.75, powerBy: 'on' }), 'Cửa – mở', 'AST_MEC_05'],
      [dev('plate', { x: 180, floorY: 664, threshold: 1, load: 0, active: false, w: 70 }), 'Bàn nhấn – chờ', 'AST_MEC_01'],
      [dev('plate', { x: 280, floorY: 664, threshold: 2, load: 3, active: true, w: 70 }), 'Bàn nhấn – bật', 'AST_MEC_01'],
      [dev('receptor', { x: 400, y: 610, charge: (galT % 1.5) / 3, active: false }), 'Lõi – đang nạp', 'AST_MEC_02'],
      [dev('receptor', { x: 470, y: 610, charge: 1, active: true }), 'Lõi – đã bật', 'AST_MEC_02'],
      [dev('lever', { x: 540, y: 640, active: false }), 'Cần gạt – tắt', 'AST_MEC_03'],
      [dev('lever', { x: 600, y: 640, active: true }), 'Cần gạt – bật', 'AST_MEC_03'],
      [dev('platform', { x: 650, y: 650, ax: 650, ay: 650, bx: 650, by: 650, moving: false }), 'Bệ – dừng', 'AST_MEC_04'],
      [dev('platform', { x: 790, y: 650, ax: 790, ay: 650, bx: 790, by: 650, moving: true }), 'Bệ – chạy', 'AST_MEC_04'],
      [dev('roller', { x: 930, y: 632, minX: 925, maxX: 975, powered: true, rise: 1, spin: galT * 8 }), 'Con lăn – có điện', 'AST_OBS_02'],
      [dev('roller', { x: 995, y: 632, minX: 990, maxX: 1040, powered: false, rise: 0, spin: 0 }), 'Con lăn – ngắt', 'AST_OBS_02'],
      [dev('exit', { x: 1060, y: 600, inMag: blink, inNet: true }), 'Cổng thoát', 'AST_MEC_06'],
      [dev('checkpoint', { x: 1160, y: 620, active: false }), 'Cờ – chưa', 'AST_MEC_07'],
      [dev('checkpoint', { x: 1215, y: 620, active: true }), 'Cờ – đã lưu', 'AST_MEC_07']
    ];
    devs.forEach(([d, vn, id], i) => {
      // Xếp đều 15 ô ngang màn hình
      const slot = 48 + i * 84;
      if (d.type === 'platform') { d.w = 72; d.x = d.ax = d.bx = slot - 36; }
      else d.x = slot - d.w / 2;
      if (d.type === 'roller') { d.minX = d.x - 4; d.maxX = d.x + d.w + 4; }
      galR.drawDevice(g, d, fakeW);
      const mid = d.x + d.w / 2; label(vn, mid, 700); label(id, mid, 713, COLORS.accent);
    });
    galR.fx.draw(g);
  }
  const galState = {};
  bind('btn-gallery', () => { mode = 'gallery'; show('gallery'); });
  bind('btn-gallery-close', () => { mode = 'menu'; show('menu'); });
  screens.push('gallery');

  // ---------------------------------------------------------------- Khởi động
  loadSave();
  renderer.showLabels = !!save.settings.labels; renderer.showDebug = !!save.settings.debug;
  $('ver-label').textContent = 'Phiên bản prototype v' + D.version + ' • Cập nhật ' + D.updated.split('-').reverse().join('/');
  show('menu');
  requestAnimationFrame(frame);

  // Giao diện kiểm thử tự động (QA) – không ảnh hưởng người chơi
  window.MM_GAME = {
    get world() { return world; }, get mode() { return mode; }, startLevel, keys, pressed, mouse, renderer,
    skipIntro() { if (mode === 'intro') $('btn-intro-ok').click(); },
    save: () => save
  };
})();
