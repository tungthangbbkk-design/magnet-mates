/* MAGNET MATES – render.js
 * Art blockout vẽ bằng Canvas 2D. Mỗi hình vẽ tương ứng một mã asset trong Sheet 06.
 */
(function () {
  'use strict';
  const D = window.MM_DATA;
  const T = D.physics.tile;
  const { cx, cy, len } = window.MM_ENGINE;

  // Bảng màu – khớp Sheet 05
  const C = {
    outline: '#1A1B2E',
    nMain: '#FF5A36', nLight: '#FF9A5C', nDark: '#C2321B',
    sMain: '#2EC5FF', sLight: '#8BE6FF', sDark: '#1576C9',
    metal: '#9AA7B8', metalLight: '#D5DEE9', metalDark: '#5E6B7D', iron: '#7D8696',
    accent: '#FFD23F', accentDark: '#C99A12',
    danger: '#FF2E88', dangerDark: '#A0145A',
    ok: '#5BE37D', okDark: '#249447',
    sky1: '#1D1F3A', sky2: '#33325E', sky3: '#5A4A7A',
    far: '#2A2C4E', mid: '#363A63',
    terTop: '#9AA2C2', terBody: '#525A7C', terDark: '#363C58', terLine: '#454C6C',
    white: '#F6F3EA'
  };
  const poleCol = (p) => (p === 'N' ? C.nMain : p === 'S' ? C.sMain : C.metal);
  const poleLight = (p) => (p === 'N' ? C.nLight : p === 'S' ? C.sLight : C.metalLight);

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function fillStroke(ctx, fill, lw) { ctx.fillStyle = fill; ctx.fill(); if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = C.outline; ctx.stroke(); } }

  // ---------------------------------------------------------------- Particles
  class FX {
    constructor() { this.p = []; this.shake = 0; this.flash = 0; }
    add(o) { this.p.push(Object.assign({ t: 0, life: 0.6, vx: 0, vy: 0, g: 0, size: 4, color: '#fff', kind: 'dot' }, o)); }
    burst(x, y, n, color, sp, life, g, size, kind) {
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = sp * (0.4 + Math.random() * 0.6); this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color, life: life * (0.6 + Math.random() * 0.6), g, size: size * (0.6 + Math.random() * 0.7), kind }); }
    }
    update(dt) {
      for (const q of this.p) { q.t += dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.98; }
      this.p = this.p.filter(q => q.t < q.life);
      this.shake = Math.max(0, this.shake - dt * 3); this.flash = Math.max(0, this.flash - dt * 2);
    }
    draw(ctx) {
      for (const q of this.p) {
        const k = 1 - q.t / q.life;
        ctx.globalAlpha = Math.max(0, k);
        if (q.kind === 'ring') {
          ctx.strokeStyle = q.color; ctx.lineWidth = 3 * k + 1;
          ctx.beginPath(); ctx.arc(q.x, q.y, q.size + (1 - k) * q.grow, 0, Math.PI * 2); ctx.stroke();
        } else if (q.kind === 'text') {
          ctx.fillStyle = q.color; ctx.font = `900 ${q.size}px "Baloo 2", system-ui, sans-serif`; ctx.textAlign = 'center';
          ctx.lineWidth = 4; ctx.strokeStyle = C.outline; ctx.strokeText(q.text, q.x, q.y); ctx.fillText(q.text, q.x, q.y);
        } else if (q.kind === 'spark') {
          ctx.strokeStyle = q.color; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 0.04, q.y - q.vy * 0.04); ctx.stroke();
        } else if (q.kind === 'confetti') {
          ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.t * 8 + q.size); ctx.fillStyle = q.color; ctx.fillRect(-q.size / 2, -q.size / 4, q.size, q.size / 2); ctx.restore();
        } else {
          ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(q.x, q.y, q.size * (0.4 + 0.6 * k), 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------- Renderer
  class Renderer {
    constructor(canvas) {
      this.cv = canvas; this.ctx = canvas.getContext('2d');
      this.fx = new FX(); this.camX = 0; this.t = 0; this.showLabels = false; this.showDebug = false;
      this.bgCache = null;
    }

    setWorld(w) {
      this.w = w; this.camX = 0; this.fx = new FX();
      this.tileCanvas = this.prerenderTiles(w);
      this.decor = this.makeDecor(w);
    }

    makeDecor(w) {
      // Trang trí môi trường (AST_ENV_*) – đặt ngẫu nhiên có kiểm soát theo seed màn
      let seed = (w.levelIndex + 1) * 9301;
      const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
      const items = [];
      for (let c = 1; c < w.cols - 1; c++) {
        // tìm mặt nền trên cùng của cột
        for (let r = 1; r < w.rows; r++) {
          if (w.isSolidTile(c, r) && !w.isSolidTile(c, r - 1)) {
            const v = rnd();
            if (v < 0.12) items.push({ k: 'bolt', x: c * T + 8 + rnd() * 24, y: r * T });
            else if (v < 0.2) items.push({ k: 'lamp', x: c * T + 20, y: r * T });
            else if (v < 0.27) items.push({ k: 'coil', x: c * T + 20, y: r * T });
            break;
          }
        }
      }
      return items;
    }

    prerenderTiles(w) {
      const cv = document.createElement('canvas'); cv.width = w.width; cv.height = w.height;
      const g = cv.getContext('2d');
      for (let c = 0; c < w.cols; c++) for (let r = 0; r < w.rows; r++) {
        if (!w.grid[r * w.cols + c]) continue;
        const x = c * T, y = r * T;
        const top = !w.isSolidTile(c, r - 1) && r > 0;
        const left = !w.isSolidTile(c - 1, r), right = !w.isSolidTile(c + 1, r), bottom = r < w.rows - 1 && !w.isSolidTile(c, r + 1);
        // AST_TER_02 – thân khối địa hình
        g.fillStyle = C.terBody; g.fillRect(x, y, T, T);
        g.fillStyle = C.terLine; g.fillRect(x, y + T - 3, T, 3); g.fillRect(x + T - 3, y, 3, T);
        if ((c + r) % 2 === 0) { g.fillStyle = 'rgba(255,255,255,0.03)'; g.fillRect(x + 4, y + 4, T - 8, T - 8); }
        // đinh tán
        g.fillStyle = C.terDark; g.beginPath(); g.arc(x + 7, y + T - 8, 2, 0, 7); g.arc(x + T - 9, y + T - 8, 2, 0, 7); g.fill();
        if (left) { g.fillStyle = C.terDark; g.fillRect(x, y, 4, T); }
        if (right) { g.fillStyle = C.terDark; g.fillRect(x + T - 4, y, 4, T); }
        if (bottom) { g.fillStyle = C.terDark; g.fillRect(x, y + T - 5, T, 5); }
        // AST_TER_01 – mặt trên có viền sáng (đường đi được)
        if (top) {
          g.fillStyle = C.terTop; g.fillRect(x, y, T, 9);
          g.fillStyle = '#C7CDE3'; g.fillRect(x, y, T, 3);
          g.fillStyle = C.terDark; g.fillRect(x, y + 9, T, 2);
          // vạch sơn công nghiệp
          if ((c * 7 + r) % 5 === 0) { g.fillStyle = 'rgba(255,210,63,0.55)'; g.fillRect(x + 6, y + 4, 10, 3); }
        }
      }
      return cv;
    }

    // ------------------------------------------------------------ Background (AST_BG_01..03)
    drawBackground(ctx) {
      const W = 1280, H = 720, t = this.t, cam = this.camX;
      const gr = ctx.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, C.sky1); gr.addColorStop(0.6, C.sky2); gr.addColorStop(1, C.sky3);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      // cực quang từ trường (đường sức lớn trên trời)
      ctx.save(); ctx.globalAlpha = 0.18; ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = i % 2 ? C.sMain : C.nMain;
        ctx.beginPath();
        for (let x = -20; x <= W + 20; x += 20) {
          const y = 90 + i * 26 + Math.sin((x + cam * 0.05) * 0.006 + t * 0.4 + i) * 22;
          x === -20 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
      // AST_BG_02 – xưởng nam châm xa
      ctx.fillStyle = C.far;
      const off2 = -(cam * 0.2) % 320;
      for (let k = -1; k < 6; k++) {
        const bx = off2 + k * 320;
        ctx.fillRect(bx + 20, 380, 120, 340); ctx.fillRect(bx + 150, 330, 70, 390);
        ctx.fillRect(bx + 60, 300, 22, 90); // ống khói
        // nam châm chữ U khổng lồ trên mái
        ctx.lineWidth = 16; ctx.strokeStyle = C.far; ctx.beginPath(); ctx.arc(bx + 250, 360, 34, Math.PI, 0); ctx.stroke();
        ctx.fillRect(bx + 208, 360, 16, 60); ctx.fillRect(bx + 276, 360, 16, 60); ctx.fillRect(bx + 230, 400, 50, 320);
        ctx.fillStyle = 'rgba(255,210,63,0.35)'; ctx.fillRect(bx + 40, 420, 8, 8); ctx.fillRect(bx + 170, 360, 8, 8); ctx.fillStyle = C.far;
      }
      // AST_BG_03 – lớp ống dẫn và giàn thép gần
      ctx.fillStyle = C.mid; ctx.strokeStyle = C.mid;
      const off3 = -(cam * 0.5) % 400;
      for (let k = -1; k < 5; k++) {
        const bx = off3 + k * 400;
        ctx.fillRect(bx, 470, 400, 14);
        ctx.fillRect(bx + 60, 470, 14, 250); ctx.fillRect(bx + 300, 430, 14, 290);
        ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(bx + 74, 484); ctx.lineTo(bx + 160, 600); ctx.moveTo(bx + 160, 484); ctx.lineTo(bx + 74, 600); ctx.stroke();
        ctx.beginPath(); ctx.arc(bx + 230, 520, 24, 0, Math.PI * 2); ctx.fill();
      }
    }

    // ------------------------------------------------------------ World
    draw(w, dt, opts) {
      this.t += dt; this.fx.update(dt);
      const ctx = this.ctx;
      const A = w.chars[w.active];
      const target = Math.max(0, Math.min(w.width - 1280, cx(A) - 640));
      this.camX += (target - this.camX) * Math.min(1, dt * 6);
      if (w.width <= 1280) this.camX = 0;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.drawBackground(ctx);
      let sx = 0, sy = 0;
      if (this.fx.shake > 0) { sx = (Math.random() - 0.5) * 10 * this.fx.shake; sy = (Math.random() - 0.5) * 10 * this.fx.shake; }
      ctx.setTransform(1, 0, 0, 1, Math.round(-this.camX + sx), Math.round(sy));
      this.drawDecorBack(ctx, w);
      this.drawPitMarkers(ctx, w);
      ctx.drawImage(this.tileCanvas, 0, 0);
      this.drawSpikes(ctx, w);
      for (const d of w.devices) this.drawDevice(ctx, d, w);
      for (const o of w.objs) if (!o.lost) this.drawObj(ctx, o, w);
      this.drawField(ctx, w);
      const other = w.active === 'MAG' ? 'NET' : 'MAG';
      this.drawChar(ctx, w.chars[other], w, false);
      this.drawChar(ctx, w.chars[w.active], w, true);
      this.fx.draw(ctx);
      if (this.showDebug) this.drawDebug(ctx, w);
      if (this.showLabels) this.drawLabels(ctx, w);
      // con trỏ nhắm
      if (opts && opts.mouse && w.state === 'play') this.drawCursor(ctx, w, opts.mouse);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (this.fx.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${this.fx.flash * 0.5})`; ctx.fillRect(0, 0, 1280, 720); }
    }

    drawDecorBack(ctx, w) {
      for (const d of this.decor) {
        if (d.k === 'lamp') { // AST_ENV_01 đèn xưởng
          ctx.fillStyle = C.terDark; ctx.fillRect(d.x - 2, d.y - 46, 4, 46);
          ctx.fillStyle = '#2B2E46'; rr(ctx, d.x - 9, d.y - 54, 18, 10, 4); ctx.fill();
          const a = 0.25 + 0.1 * Math.sin(this.t * 3 + d.x);
          ctx.fillStyle = `rgba(255,210,63,${a})`; ctx.beginPath(); ctx.moveTo(d.x - 8, d.y - 44); ctx.lineTo(d.x + 8, d.y - 44); ctx.lineTo(d.x + 22, d.y); ctx.lineTo(d.x - 22, d.y); ctx.fill();
          ctx.fillStyle = C.accent; ctx.fillRect(d.x - 5, d.y - 45, 10, 3);
        } else if (d.k === 'bolt') { // AST_ENV_02 bulông rơi
          ctx.fillStyle = C.metalDark; ctx.fillRect(d.x, d.y - 5, 8, 5); ctx.fillStyle = C.metal; ctx.fillRect(d.x + 1, d.y - 5, 6, 2);
        } else if (d.k === 'coil') { // AST_ENV_03 cuộn dây đồng
          ctx.fillStyle = '#B9763A'; rr(ctx, d.x - 10, d.y - 16, 20, 16, 4); ctx.fill();
          ctx.strokeStyle = '#7A4A20'; ctx.lineWidth = 1.5; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(d.x - 10, d.y - 13 + i * 4); ctx.lineTo(d.x + 10, d.y - 13 + i * 4); ctx.stroke(); }
        }
      }
    }

    // AST_OBS_01 – mép vực có sọc cảnh báo
    drawPitMarkers(ctx, w) {
      for (let c = 0; c < w.cols; c++) {
        for (let r = 1; r < w.rows; r++) {
          if (w.isSolidTile(c, r) && !w.isSolidTile(c, r - 1)) {
            const leftPit = c > 0 && this.isPitCol(w, c - 1, r), rightPit = c < w.cols - 1 && this.isPitCol(w, c + 1, r);
            if (leftPit || rightPit) {
              const x = leftPit ? c * T : c * T + T - 10;
              ctx.save(); ctx.beginPath(); ctx.rect(x, r * T + 9, 10, T - 9); ctx.clip();
              for (let i = -2; i < 8; i++) { ctx.fillStyle = i % 2 ? C.accent : C.outline; ctx.beginPath(); ctx.moveTo(x, r * T + 9 + i * 8); ctx.lineTo(x + 10, r * T + 1 + i * 8); ctx.lineTo(x + 10, r * T + 9 + i * 8); ctx.lineTo(x, r * T + 17 + i * 8); ctx.fill(); }
              ctx.restore();
            }
            break;
          }
        }
      }
    }
    isPitCol(w, c, r) { for (let rr2 = r; rr2 < w.rows; rr2++) if (w.isSolidTile(c, rr2)) return false; return true; }

    // AST_OBS_03 – gai điện
    drawSpikes(ctx, w) {
      for (const s of w.spikes) {
        const x = s.col * T, y = s.row * T;
        ctx.fillStyle = C.terDark; ctx.fillRect(x, y + 30, T, 10);
        for (let i = 0; i < 4; i++) {
          ctx.beginPath(); ctx.moveTo(x + i * 10, y + 32); ctx.lineTo(x + i * 10 + 5, y + 14); ctx.lineTo(x + i * 10 + 10, y + 32); ctx.closePath();
          fillStroke(ctx, i % 2 ? C.danger : '#FF6FB0', 1.5);
        }
        if (Math.random() < 0.04) this.fx.add({ x: x + Math.random() * T, y: y + 16, vx: (Math.random() - 0.5) * 80, vy: -60, color: C.danger, life: 0.25, size: 3, kind: 'spark' });
      }
    }

    // ------------------------------------------------------------ Devices
    drawDevice(ctx, d, w) {
      const t = this.t;
      if (d.type === 'door') { // AST_MEC_05
        const h = d.h * (1 - d.open);
        ctx.fillStyle = C.terDark; ctx.fillRect(d.x - 3, d.y - 6, d.w + 6, 6);
        if (h > 1) {
          rr(ctx, d.x + 4, d.y, d.w - 8, h, 3); fillStroke(ctx, C.metalDark, 2);
          ctx.fillStyle = C.metal; ctx.fillRect(d.x + 8, d.y, d.w - 16, h);
          for (let yy = d.y + 12; yy < d.y + h - 6; yy += 20) { ctx.fillStyle = C.metalLight; ctx.fillRect(d.x + 10, yy, d.w - 20, 3); }
          // đèn khóa
          const on = w.devActive(d.powerBy);
          ctx.fillStyle = on ? C.ok : C.danger; ctx.beginPath(); ctx.arc(d.x + d.w / 2, d.y + Math.max(10, h - 14), 5, 0, 7); ctx.fill();
          ctx.lineWidth = 1.5; ctx.strokeStyle = C.outline; ctx.stroke();
          if (!on) this.drawLockIcon(ctx, d.x + d.w / 2, d.y + Math.max(10, h - 14) - 16);
        }
      } else if (d.type === 'plate') { // AST_MEC_01
        const press = d.active ? 3 : 0;
        ctx.fillStyle = C.terDark; ctx.fillRect(d.x - 4, d.floorY - 3, d.w + 8, 3);
        rr(ctx, d.x, d.floorY - 8 + press, d.w, 8 - press + 2, 3); fillStroke(ctx, d.active ? C.ok : C.accent, 2);
        ctx.fillStyle = C.outline; ctx.font = '800 11px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(d.threshold >= 2 ? '≥2,0' : '≥1,0', d.x + d.w / 2, d.floorY + 14);
        // vạch tải
        const k = Math.min(1, d.load / d.threshold);
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(d.x + 6, d.floorY + 18, d.w - 12, 4);
        ctx.fillStyle = d.active ? C.ok : C.accent; ctx.fillRect(d.x + 6, d.floorY + 18, (d.w - 12) * k, 4);
      } else if (d.type === 'receptor') { // AST_MEC_02
        const x = d.x + d.w / 2, y = d.y + d.h / 2;
        ctx.fillStyle = C.terDark; ctx.fillRect(x - 4, d.y - 6, 8, 8);
        ctx.beginPath(); ctx.arc(x, y, 18, 0, 7); fillStroke(ctx, C.metalDark, 2.5);
        ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); fillStroke(ctx, d.active ? C.ok : C.iron, 2);
        // cuộn dây
        ctx.strokeStyle = '#B9763A'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.stroke();
        const k = d.active ? 1 : Math.min(1, d.charge / D.types.receptor.chargeTime);
        ctx.strokeStyle = d.active ? C.ok : C.accent; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y, 22, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
        if (d.active) { ctx.globalAlpha = 0.3 + 0.2 * Math.sin(t * 5); ctx.fillStyle = C.ok; ctx.beginPath(); ctx.arc(x, y, 28, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
        else { ctx.fillStyle = C.white; ctx.font = '900 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('⚡', x, y + 4); }
      } else if (d.type === 'lever') { // AST_MEC_03
        const bx = d.x + d.w / 2, by = d.y + d.h;
        rr(ctx, bx - 14, by - 10, 28, 10, 3); fillStroke(ctx, C.metalDark, 2);
        const ang = d.active ? 0.6 : -0.6;
        ctx.save(); ctx.translate(bx, by - 8); ctx.rotate(ang);
        ctx.fillStyle = C.metalLight; ctx.fillRect(-2.5, -30, 5, 30); ctx.strokeStyle = C.outline; ctx.lineWidth = 1.5; ctx.strokeRect(-2.5, -30, 5, 30);
        ctx.beginPath(); ctx.arc(0, -32, 6, 0, 7); fillStroke(ctx, d.active ? C.ok : C.danger, 2);
        ctx.restore();
        // gợi ý phím E
        const A = w.chars[w.active];
        if (Math.abs(cx(A) - bx) < 60 && Math.abs(A.y + A.h - by) < 50) this.drawKeyTag(ctx, bx, d.y - 30, 'E');
      } else if (d.type === 'platform') { // AST_MEC_04
        // ray dẫn
        ctx.strokeStyle = 'rgba(255,210,63,0.35)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(d.ax + d.w / 2, d.ay + d.h / 2); ctx.lineTo(d.bx + d.w / 2, d.by + d.h / 2); ctx.stroke(); ctx.setLineDash([]);
        rr(ctx, d.x, d.y, d.w, d.h, 4); fillStroke(ctx, C.metal, 2.5);
        ctx.fillStyle = C.metalLight; ctx.fillRect(d.x + 4, d.y + 3, d.w - 8, 3);
        for (let i = 0; i < d.w - 10; i += 16) { ctx.fillStyle = (Math.floor(i / 16) % 2) ? C.accent : C.outline; ctx.fillRect(d.x + 6 + i, d.y + d.h - 7, 8, 4); }
        ctx.fillStyle = d.moving ? C.ok : C.danger; ctx.beginPath(); ctx.arc(d.x + d.w / 2, d.y + d.h / 2 + 1, 3.5, 0, 7); ctx.fill();
        // động cơ đẩy dưới bệ
        if (d.moving) { ctx.fillStyle = `rgba(91,227,125,${0.4 + 0.3 * Math.sin(t * 20)})`; ctx.beginPath(); ctx.moveTo(d.x + 20, d.y + d.h); ctx.lineTo(d.x + 30, d.y + d.h + 10); ctx.lineTo(d.x + 40, d.y + d.h); ctx.fill(); ctx.beginPath(); ctx.moveTo(d.x + d.w - 40, d.y + d.h); ctx.lineTo(d.x + d.w - 30, d.y + d.h + 10); ctx.lineTo(d.x + d.w - 20, d.y + d.h); ctx.fill(); }
      } else if (d.type === 'roller') { // AST_OBS_02
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(d.minX, d.y + d.h - 4, d.maxX - d.minX, 4);
        const hh = 8 + (d.h - 8) * d.rise;
        const y = d.y + d.h - hh;
        ctx.save(); rr(ctx, d.x, y, d.w, hh, 8); fillStroke(ctx, d.powered ? C.dangerDark : C.metalDark, 2.5);
        ctx.clip();
        for (let i = -2; i < 6; i++) { ctx.fillStyle = d.powered ? C.danger : C.iron; const yy = y + ((i * 14 + d.spin * 10) % (hh + 28)); ctx.fillRect(d.x, yy, d.w, 6); }
        ctx.restore();
        if (d.powered && d.rise > 0.5) {
          for (let i = 0; i < 3; i++) { ctx.fillStyle = '#FFD6EA'; ctx.beginPath(); const yy = y + 6 + i * 16; ctx.moveTo(d.x - 6, yy); ctx.lineTo(d.x, yy + 4); ctx.lineTo(d.x, yy - 4); ctx.fill(); ctx.beginPath(); ctx.moveTo(d.x + d.w + 6, yy); ctx.lineTo(d.x + d.w, yy + 4); ctx.lineTo(d.x + d.w, yy - 4); ctx.fill(); }
          if (Math.random() < 0.3) this.fx.add({ x: d.x + Math.random() * d.w, y: y + Math.random() * hh, vx: (Math.random() - 0.5) * 200, vy: (Math.random() - 0.5) * 200, color: '#FF8AC4', life: 0.15, kind: 'spark' });
        }
      } else if (d.type === 'exit') { // AST_MEC_06
        const x = d.x, y = d.y;
        ctx.save();
        ctx.beginPath(); ctx.ellipse(x + d.w / 2, y + d.h / 2 + 4, 26, 34, 0, 0, 7); ctx.clip();
        const g = ctx.createRadialGradient(x + 40, y + 44, 2, x + 40, y + 44, 40);
        g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.3, '#B7FFD0'); g.addColorStop(1, C.okDark);
        ctx.fillStyle = g; ctx.fillRect(x, y, d.w, d.h);
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + 40, y + 44, 8 + ((this.t * 20 + i * 12) % 36), 0, 7); ctx.stroke(); }
        ctx.restore();
        // khung cổng
        ctx.lineWidth = 10; ctx.strokeStyle = C.outline; ctx.beginPath(); ctx.ellipse(x + d.w / 2, y + d.h / 2 + 4, 30, 38, 0, Math.PI, 0); ctx.stroke();
        ctx.lineWidth = 6; ctx.strokeStyle = C.metal; ctx.stroke();
        ctx.fillStyle = C.metalDark; ctx.fillRect(x + 6, y + 40, 10, 40); ctx.fillRect(x + d.w - 16, y + 40, 10, 40);
        ctx.strokeStyle = C.outline; ctx.lineWidth = 2; ctx.strokeRect(x + 6, y + 40, 10, 40); ctx.strokeRect(x + d.w - 16, y + 40, 10, 40);
        // đèn hai khe: đỏ = Mag, xanh = Net
        this.lamp(ctx, x + 11, y + 50, d.inMag ? C.nMain : '#55304A');
        this.lamp(ctx, x + d.w - 11, y + 50, d.inNet ? C.sMain : '#24405A');
        ctx.fillStyle = C.white; ctx.font = '900 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText('★', x + d.w / 2, y - 2);
      } else if (d.type === 'checkpoint') { // AST_MEC_07
        const x = d.x + d.w / 2, gy = d.y + d.h;
        ctx.fillStyle = C.metalDark; ctx.fillRect(x - 2, d.y, 4, d.h);
        ctx.fillStyle = C.outline; ctx.fillRect(x - 8, gy - 4, 16, 4);
        const fy = d.active ? d.y : d.y + 30;
        ctx.beginPath(); ctx.moveTo(x + 2, fy); ctx.lineTo(x + 22 + Math.sin(this.t * 6) * 2, fy + 8); ctx.lineTo(x + 2, fy + 16); ctx.closePath();
        fillStroke(ctx, d.active ? C.ok : C.metal, 1.5);
      }
    }

    lamp(ctx, x, y, col) { ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = C.outline; ctx.stroke(); }
    drawLockIcon(ctx, x, y) { // AST_ICO_07
      ctx.strokeStyle = C.white; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y - 3, 4, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = C.white; ctx.fillRect(x - 5, y - 3, 10, 7);
    }
    drawKeyTag(ctx, x, y, k) { // AST_UI_14
      const b = 3 * Math.sin(this.t * 6);
      rr(ctx, x - 11, y - 11 + b, 22, 22, 5); fillStroke(ctx, C.white, 2);
      ctx.fillStyle = C.outline; ctx.font = '900 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText(k, x, y + 5 + b);
    }

    // ------------------------------------------------------------ Objects
    drawObj(ctx, o, w) {
      const sh = o.shake ? (Math.random() - 0.5) * 2 * o.shake : 0;
      const x = o.x + sh, y = o.y;
      const glow = o.mag ? poleCol(w.chars[w.active].pole) : null;
      ctx.save();
      if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 16; }
      if (o.type === 'crate') { // AST_MET_01
        rr(ctx, x, y, o.w, o.h, 4); fillStroke(ctx, C.metal, 2.5);
        ctx.shadowBlur = 0;
        ctx.fillStyle = C.metalLight; ctx.fillRect(x + 4, y + 3, o.w - 8, 4);
        ctx.fillStyle = C.metalDark; ctx.fillRect(x + 3, y + o.h - 7, o.w - 6, 4);
        // vạch cực
        ctx.fillStyle = poleCol(o.pole); ctx.fillRect(x + 2, y + 13, o.w - 4, 11);
        ctx.fillStyle = C.white; ctx.font = '900 11px system-ui'; ctx.textAlign = 'center'; ctx.fillText(o.pole, x + o.w / 2, y + 22.5);
        ctx.fillStyle = C.metalDark; [[6, 8], [o.w - 6, 8], [6, o.h - 9], [o.w - 6, o.h - 9]].forEach(p => { ctx.beginPath(); ctx.arc(x + p[0], y + p[1], 1.8, 0, 7); ctx.fill(); });
      } else if (o.type === 'ball') { // AST_MET_02
        const r = o.w / 2, bx = x + r, by = y + r;
        const g = ctx.createRadialGradient(bx - 5, by - 6, 2, bx, by, r);
        g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.35, C.metalLight); g.addColorStop(1, C.iron);
        ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); fillStroke(ctx, g, 2.5);
        ctx.shadowBlur = 0;
        ctx.strokeStyle = C.metalDark; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(bx, by, r * 0.62, o.rot, o.rot + 1.2); ctx.stroke();
        ctx.beginPath(); ctx.arc(bx, by, r * 0.62, o.rot + Math.PI, o.rot + Math.PI + 1.2); ctx.stroke();
      } else if (o.type === 'beam') { // AST_MET_03
        rr(ctx, x, y, o.w, o.h, 3); fillStroke(ctx, C.metal, 2.5);
        ctx.shadowBlur = 0;
        ctx.fillStyle = C.metalLight; ctx.fillRect(x + 3, y + 2, o.w - 6, 3);
        ctx.fillStyle = C.metalDark; ctx.fillRect(x + 3, y + o.h - 5, o.w - 6, 3);
        for (let i = 24; i < o.w - 20; i += 30) { ctx.fillStyle = C.metalDark; ctx.beginPath(); ctx.arc(x + i, y + o.h / 2, 2, 0, 7); ctx.fill(); }
        ctx.fillStyle = poleCol(o.pole); ctx.fillRect(x + 2, y + 2, 18, o.h - 4); ctx.fillRect(x + o.w - 20, y + 2, 18, o.h - 4);
        ctx.fillStyle = C.white; ctx.font = '900 10px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(o.pole, x + 11, y + o.h / 2 + 3.5); ctx.fillText(o.pole, x + o.w - 11, y + o.h / 2 + 3.5);
      } else if (o.type === 'post') { // AST_MET_04
        rr(ctx, x - 4, y + o.h - 10, o.w + 8, 10, 3); fillStroke(ctx, C.terDark, 2);
        rr(ctx, x + 4, y + 6, o.w - 8, o.h - 14, 3); fillStroke(ctx, C.iron, 2.5);
        ctx.beginPath(); ctx.arc(x + o.w / 2, y + 10, 13, 0, 7); fillStroke(ctx, C.metal, 2.5);
        ctx.shadowBlur = 0;
        ctx.fillStyle = C.metalLight; ctx.beginPath(); ctx.arc(x + o.w / 2 - 4, y + 6, 4, 0, 7); ctx.fill();
        ctx.strokeStyle = C.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x + o.w / 2, y + 10, 18 + Math.sin(this.t * 3) * 2, 0, 7); ctx.globalAlpha = 0.5; ctx.stroke(); ctx.globalAlpha = 1;
      }
      ctx.restore();
      if (o.impactT > 0) { ctx.strokeStyle = `rgba(255,255,255,${o.impactT * 3})`; ctx.lineWidth = 2; rr(ctx, o.x - 3, o.y - 3, o.w + 6, o.h + 6, 6); ctx.stroke(); }
    }

    // ------------------------------------------------------------ VFX lực từ (AST_VFX_01..04, AST_VFX_07 dây liên kết)
    drawField(ctx, w) {
      const Cc = w.chars[w.active];
      if (!Cc.casting) return;
      const col = poleCol(Cc.pole), light = poleLight(Cc.pole);
      const x = cx(Cc), y = cy(Cc), R = Cc.def.fieldRange;
      const ang = Math.atan2(Cc.aimY, Cc.aimX), half = D.physics.coneHalfAngleDeg * Math.PI / 180;
      // Vùng tác động
      const g = ctx.createRadialGradient(x, y, 10, x, y, R);
      g.addColorStop(0, col + '55'); g.addColorStop(1, col + '05');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, R, ang - half, ang + half); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = col + '88'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.arc(x, y, R, ang - half, ang + half); ctx.stroke(); ctx.setLineDash([]);
      // Đường sức (cung) – hút: co vào, đẩy: lan ra
      const anyRepel = Cc.fieldTargets && Cc.fieldTargets.some(f => f.attract === false);
      const anyAttract = Cc.fieldTargets && Cc.fieldTargets.some(f => f.attract);
      const dirSign = anyRepel && !anyAttract ? 1 : -1;
      for (let i = 0; i < 4; i++) {
        let k = ((this.t * 1.4 * dirSign) + i / 4) % 1; if (k < 0) k += 1;
        const rad = 20 + k * (R - 20);
        ctx.globalAlpha = 0.65 * (dirSign > 0 ? 1 - k : k) + 0.1;
        ctx.strokeStyle = light; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(x, y, rad, ang - half * 0.9, ang + half * 0.9); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // Hạt từ
      if (Math.random() < 0.6) {
        const a = ang + (Math.random() * 2 - 1) * half, r0 = dirSign < 0 ? R : 24;
        const sp = 260 * (dirSign < 0 ? -1 : 1);
        this.fx.add({ x: x + Math.cos(a) * r0, y: y + Math.sin(a) * r0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color: light, life: (R - 24) / 260, size: 3 });
      }
      // Dây liên kết tới mục tiêu
      for (const f of (Cc.fieldTargets || [])) {
        const t = f.t, tx = t.x + t.w / 2, ty = t.y + t.h / 2;
        const dx = tx - x, dy = ty - y, L = len(dx, dy) || 1, nx = -dy / L, ny = dx / L;
        ctx.strokeStyle = f.attract ? C.accent : light; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.85;
        ctx.beginPath();
        for (let s = 0; s <= 1.001; s += 0.05) {
          const wv = Math.sin(s * 18 - this.t * (f.attract ? -14 : 14)) * 5 * Math.sin(s * Math.PI);
          const px = x + dx * s + nx * wv, py = y + dy * s + ny * wv;
          s === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.stroke(); ctx.globalAlpha = 1;
        // ký hiệu hút/đẩy trên mục tiêu
        const sym = t.kind === 'dev' ? '⚡' : (f.immovable ? '⚓' : f.attract ? '⇄' : '⇆');
        ctx.fillStyle = f.attract ? C.accent : light; ctx.font = '900 14px system-ui'; ctx.textAlign = 'center';
        ctx.lineWidth = 3; ctx.strokeStyle = C.outline; ctx.strokeText(f.attract ? 'HÚT' : 'ĐẨY', tx, t.y - 8); ctx.fillText(f.attract ? 'HÚT' : 'ĐẨY', tx, t.y - 8);
        if (f.immovable) { ctx.font = '900 12px system-ui'; ctx.strokeText('⚓ CỐ ĐỊNH', tx, t.y - 24); ctx.fillStyle = C.white; ctx.fillText('⚓ CỐ ĐỊNH', tx, t.y - 24); }
      }
    }

    drawCursor(ctx, w, m) {
      const Cc = w.chars[w.active];
      const col = poleCol(Cc.pole);
      ctx.strokeStyle = col; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(m.x, m.y, 10, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(m.x - 15, m.y); ctx.lineTo(m.x - 6, m.y); ctx.moveTo(m.x + 6, m.y); ctx.lineTo(m.x + 15, m.y); ctx.moveTo(m.x, m.y - 15); ctx.lineTo(m.x, m.y - 6); ctx.moveTo(m.x, m.y + 6); ctx.lineTo(m.x, m.y + 15); ctx.stroke();
      ctx.fillStyle = col; ctx.font = '900 10px system-ui'; ctx.textAlign = 'center'; ctx.fillText(Cc.pole, m.x, m.y + 3.5);
    }

    // ------------------------------------------------------------ Characters
    drawChar(ctx, c, w, active) {
      const t = this.t, at = c.animT;
      const footX = c.x + c.w / 2, footY = c.y + c.h;
      // Màu thân = màu nhận diện cố định (Mag đỏ cam, Net xanh); cực hiện tại thể hiện ở huy hiệu + vầng sáng
      const idPole = c.key === 'MAG' ? 'N' : 'S';
      const pc = poleCol(idPole), pl = poleLight(idPole), pd = idPole === 'N' ? C.nDark : C.sDark;
      const polC = poleCol(c.pole);
      ctx.save();
      if (c.pole !== idPole) { // AST_VFX_06 – vầng sáng báo đang ở cực đảo
        ctx.strokeStyle = polC; ctx.lineWidth = 3; ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 8);
        ctx.beginPath(); ctx.ellipse(footX, footY - c.h / 2, c.w * 0.85, c.h * 0.72, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      }
      // bóng đổ
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(footX, footY + 1, c.w * 0.55, 4, 0, 0, 7); ctx.fill();
      // vòng chỉ nhân vật đang điều khiển
      if (active && w.state === 'play') {
        ctx.strokeStyle = C.white; ctx.globalAlpha = 0.8; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(footX - 6, c.y - 22 + Math.sin(t * 5) * 2); ctx.lineTo(footX + 6, c.y - 22 + Math.sin(t * 5) * 2); ctx.lineTo(footX, c.y - 14 + Math.sin(t * 5) * 2); ctx.closePath();
        ctx.fillStyle = polC; ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
      }
      // neo chân (AST_VFX_08)
      if (c.anchored) {
        ctx.strokeStyle = C.accent; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(footX, footY, c.w * 0.9 + Math.sin(t * 6) * 2, 6, 0, 0, 7); ctx.stroke();
        ctx.fillStyle = C.accent; ctx.fillRect(footX - c.w / 2 - 6, footY - 5, 6, 5); ctx.fillRect(footX + c.w / 2, footY - 5, 6, 5);
      }
      // biến dạng theo trạng thái
      let sx = 1, sy = 1, rot = 0, bob = 0;
      const a = c.anim;
      if (a === 'idle') { sy = 1 + Math.sin(t * (c.key === 'MAG' ? 6 : 3)) * 0.03; sx = 2 - sy; }
      if (a === 'run') { bob = Math.abs(Math.sin(at * (c.key === 'MAG' ? 16 : 11))) * (c.key === 'MAG' ? 3 : 5); rot = c.key === 'MAG' ? 0.12 * Math.sign(c.vx) : 0.05 * Math.sign(c.vx); if (c.key === 'NET') { sy = 1 - bob * 0.02; sx = 1 + bob * 0.02; } }
      if (a === 'jump') { sy = 1.12; sx = 0.9; }
      if (a === 'fall') { sy = 1.05; sx = 0.96; }
      if (a === 'impact') { sy = 0.8; sx = 1.18; }
      if (a === 'pulled' || a === 'pushed') {
        const m = c.mag || c.magPrev; let fx = 0, fy = 0;
        if (m) { if (m.attract) { fx = m.hx - (c.x + c.w / 2); fy = m.hy - (c.y + c.h / 2); } else { fx = m.fx; fy = m.fy; } }
        const l = len(fx, fy) || 1; rot = Math.atan2(fy, fx) * 0 + (fx / l) * 0.35;
        if (a === 'pulled') { sy = 1 + 0.12 * Math.abs(fy / l); sx = 1 + 0.12 * Math.abs(fx / l); } else { sx = 0.9; sy = 0.9; }
        if (Math.random() < 0.3) this.fx.add({ x: footX - fx / l * 20 + (Math.random() - 0.5) * 20, y: footY - c.h / 2 - fy / l * 20 + (Math.random() - 0.5) * 20, vx: -fx / l * 120, vy: -fy / l * 120, color: pl, life: 0.25, size: 2.5 });
      }
      if (a === 'cast') { sy = 1 + Math.sin(t * 20) * 0.02; }
      if (a === 'anchor') { sy = 0.92; sx = 1.08; }
      if (a === 'win') { bob = Math.abs(Math.sin(at * 8)) * 14; sy = 1.05; }
      if (a === 'lose') { sy = 0.9; sx = 1.06; rot = 0; }
      if (a === 'stun') { rot = Math.sin(at * 10) * 0.2; }
      if (c.squash < 0) { sy *= 1 - c.squash * 0.12; sx *= 1 + c.squash * 0.1; }
      ctx.translate(footX, footY - bob);
      ctx.rotate(rot);
      ctx.scale(sx, sy);
      if (c.key === 'MAG') this.drawMag(ctx, c, pc, pl, pd, a, at);
      else this.drawNet(ctx, c, pc, pl, pd, a, at);
      ctx.restore();
      // biểu tượng choáng
      if (a === 'stun') {
        for (let i = 0; i < 3; i++) { const an = t * 4 + i * 2.1; ctx.fillStyle = C.accent; ctx.font = '900 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('★', footX + Math.cos(an) * 18, c.y - 6 + Math.sin(an) * 5); }
      }
      // thanh năng lượng nhỏ khi đang dùng lực
      if (c.casting || c.overheat > 0 || c.energy < c.def.energyMax - 0.5) {
        const k = c.energy / c.def.energyMax;
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, footX - 18, c.y - 12, 36, 5, 2); ctx.fill();
        ctx.fillStyle = c.overheat > 0 ? C.danger : pc; rr(ctx, footX - 18, c.y - 12, 36 * k, 5, 2); ctx.fill();
      }
    }

    // MAG – AST_CHR_01: thân "viên đạn" gọn, góc cạnh, hai sừng chữ U, mắt to quyết đoán
    drawMag(ctx, c, pc, pl, pd, a, at) {
      const w = 30, h = 38;
      const run = a === 'run', air = a === 'jump' || a === 'fall';
      // chân
      ctx.fillStyle = C.outline;
      const ls = run ? Math.sin(at * 16) * 5 : 0;
      if (a === 'anchor') { rr(ctx, -12, -7, 10, 7, 2); ctx.fill(); rr(ctx, 2, -7, 10, 7, 2); ctx.fill(); }
      else { rr(ctx, -9 + ls, -8 + (air ? -3 : 0), 7, 8, 2); ctx.fill(); rr(ctx, 2 - ls, -8 + (air ? -1 : 0), 7, 8, 2); ctx.fill(); }
      // thân
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 2, -6); ctx.lineTo(-w / 2, -h + 14); ctx.quadraticCurveTo(-w / 2, -h, -w / 2 + 12, -h); ctx.lineTo(w / 2 - 12, -h); ctx.quadraticCurveTo(w / 2, -h, w / 2, -h + 14); ctx.lineTo(w / 2 - 2, -6); ctx.quadraticCurveTo(0, -1, -w / 2 + 2, -6); ctx.closePath();
      fillStroke(ctx, pc, 2.5);
      ctx.save(); ctx.clip();
      ctx.fillStyle = pl; ctx.fillRect(-w / 2, -h, w, 7);
      ctx.fillStyle = pd; ctx.fillRect(-w / 2, -12, w, 12);
      ctx.restore();
      // sừng chữ U (đầu cực nam châm, mũi bạc)
      const hornWig = a === 'cast' ? Math.sin(at * 30) * 1.5 : 0;
      [[-1], [1]].forEach(([s]) => {
        ctx.save(); ctx.translate(s * 9, -h + 1); ctx.rotate(s * (0.35 + hornWig * 0.05));
        rr(ctx, -3.5, -11, 7, 12, 2); fillStroke(ctx, pc, 2);
        rr(ctx, -3.5, -12, 7, 5, 2); fillStroke(ctx, C.metalLight, 2);
        ctx.restore();
      });
      // huy hiệu ngực: nền theo cực hiện tại + chữ N/S
      ctx.beginPath(); ctx.arc(0, -13, 6, 0, 7); fillStroke(ctx, poleCol(c.pole), 1.5);
      ctx.strokeStyle = C.white; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, -13, 4.6, 0, 7); ctx.stroke();
      ctx.fillStyle = C.white; ctx.font = '900 8px system-ui'; ctx.textAlign = 'center'; ctx.fillText(c.pole, 0, -10.2);
      // tay
      ctx.fillStyle = pc; ctx.strokeStyle = C.outline; ctx.lineWidth = 2;
      let armA = run ? Math.sin(at * 16) * 0.8 : 0.2;
      if (a === 'cast') armA = -1.2; if (a === 'interact') armA = -0.8; if (a === 'win' || a === 'fall') armA = -2.4; if (a === 'pulled') armA = -1.6;
      [[-1], [1]].forEach(([s]) => { ctx.save(); ctx.translate(s * (w / 2 - 1), -20); ctx.rotate(s * armA * (s > 0 ? 1 : -1) * (a === 'cast' && s * c.facing < 0 ? 0.3 : 1)); rr(ctx, -3, 0, 6, 10, 3); ctx.fill(); ctx.stroke(); ctx.restore(); });
      this.drawEyes(ctx, c, a, -6.5, -27, 5.5, 6.5, 'mag');
    }

    // NET – AST_CHR_02: thân tròn mềm như bánh mochi, vòng từ quay quanh đầu, kính tròn, mắt điềm tĩnh
    drawNet(ctx, c, pc, pl, pd, a, at) {
      const w = 36, h = 34;
      // chân bọt
      ctx.fillStyle = pd; ctx.strokeStyle = C.outline; ctx.lineWidth = 2;
      const run = a === 'run'; const ls = run ? Math.sin(at * 11) * 3 : 0;
      ctx.beginPath(); ctx.ellipse(-8 + ls, -3, 6, 4, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(8 - ls, -3, 6, 4, 0, 0, 7); ctx.fill(); ctx.stroke();
      // vòng từ phía sau
      const ringT = this.t * (a === 'cast' ? 6 : 1.5);
      ctx.lineWidth = 3; ctx.strokeStyle = C.metalLight;
      ctx.beginPath(); ctx.ellipse(0, -h + 6, 22, 6, Math.sin(ringT) * 0.15, Math.PI, Math.PI * 2); ctx.stroke();
      // thân mochi
      ctx.beginPath();
      ctx.moveTo(-w / 2, -6); ctx.bezierCurveTo(-w / 2 - 2, -h - 2, w / 2 + 2, -h - 2, w / 2, -6); ctx.quadraticCurveTo(0, 0, -w / 2, -6); ctx.closePath();
      fillStroke(ctx, pc, 2.5);
      ctx.save(); ctx.clip();
      ctx.fillStyle = pl; ctx.beginPath(); ctx.ellipse(-6, -h + 4, 12, 6, -0.3, 0, 7); ctx.fill();
      ctx.fillStyle = pd; ctx.fillRect(-w / 2, -11, w, 11);
      ctx.restore();
      // vòng từ phía trước + thẻ S
      ctx.lineWidth = 3; ctx.strokeStyle = C.metalLight;
      ctx.beginPath(); ctx.ellipse(0, -h + 6, 22, 6, Math.sin(ringT) * 0.15, 0, Math.PI); ctx.stroke();
      const tagX = Math.cos(ringT) * 20, tagY = -h + 6 + Math.sin(ringT) * 5;
      ctx.beginPath(); ctx.arc(tagX, tagY, 5.5, 0, 7); fillStroke(ctx, poleCol(c.pole), 1.5);
      ctx.fillStyle = C.white; ctx.font = '900 7px system-ui'; ctx.textAlign = 'center'; ctx.fillText(c.pole, tagX, tagY + 2.5);
      // tay nhỏ
      ctx.fillStyle = pc; ctx.strokeStyle = C.outline; ctx.lineWidth = 2;
      let armA = 0.5; if (a === 'cast' || a === 'interact') armA = -0.9; if (a === 'win' || a === 'fall' || a === 'pulled') armA = -2;
      [[-1], [1]].forEach(([s]) => { ctx.save(); ctx.translate(s * (w / 2 - 2), -14); ctx.rotate(s * -armA * -1 * (s > 0 ? -1 : 1)); ctx.beginPath(); ctx.ellipse(0, 4, 3.5, 5.5, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); });
      this.drawEyes(ctx, c, a, -7, -19, 5, 5, 'net');
      // kính tròn
      ctx.strokeStyle = C.outline; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(-7, -19, 7, 0, 7); ctx.moveTo(14, -19); ctx.arc(7, -19, 7, 0, 7); ctx.moveTo(-1, -19); ctx.lineTo(1, -19); ctx.stroke();
    }

    drawEyes(ctx, c, a, ex, ey, rx, ry, who) {
      const blink = c.blink < 0;
      const lookX = (c.casting ? c.aimX : c.facing * 0.6) * 1.6, lookY = c.casting ? c.aimY * 1.6 : 0;
      ctx.lineWidth = 2; ctx.strokeStyle = C.outline;
      const drawEye = (x) => {
        if (a === 'stun') { ctx.strokeStyle = C.outline; ctx.lineWidth = 1.6; ctx.beginPath(); for (let k = 0; k < 10; k++) { const an = k * 0.9, r = k * 0.45; ctx.lineTo(x + Math.cos(an) * r, ey + Math.sin(an) * r); } ctx.stroke(); return; }
        if (a === 'win') { ctx.beginPath(); ctx.arc(x, ey + 2, rx * 0.8, Math.PI * 1.1, Math.PI * 1.9); ctx.lineWidth = 2.4; ctx.stroke(); return; }
        if (blink || a === 'impact') { ctx.beginPath(); ctx.moveTo(x - rx, ey); ctx.lineTo(x + rx, ey); ctx.lineWidth = 2.2; ctx.stroke(); return; }
        if (a === 'pushed') { ctx.beginPath(); ctx.moveTo(x - rx, ey - 3); ctx.lineTo(x + rx * 0.4, ey); ctx.lineTo(x - rx, ey + 3); ctx.lineWidth = 2.2; ctx.stroke(); return; }
        ctx.fillStyle = C.white; ctx.beginPath(); ctx.ellipse(x, ey, rx, ry, 0, 0, 7); ctx.fill(); ctx.stroke();
        const pr = a === 'pulled' || a === 'fall' ? 1.6 : 2.4;
        ctx.fillStyle = C.outline; ctx.beginPath(); ctx.arc(x + lookX, ey + lookY + (a === 'lose' ? 1.5 : 0), pr, 0, 7); ctx.fill();
        // mí mắt: Net điềm tĩnh (mí nửa), Mag không
        if (who === 'net' && (a === 'idle' || a === 'run' || a === 'cast' || a === 'anchor')) { ctx.fillStyle = C.sMain; ctx.beginPath(); ctx.ellipse(x, ey - ry * 0.55, rx + 0.5, ry * 0.55, 0, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - rx, ey - 1); ctx.lineTo(x + rx, ey - 1); ctx.stroke(); }
      };
      drawEye(ex); drawEye(-ex);
      // lông mày
      ctx.strokeStyle = C.outline; ctx.lineWidth = 2.2;
      const browY = ey - ry - 3;
      if (who === 'mag') {
        const angry = a === 'cast' || a === 'anchor' || a === 'run' ? 2.5 : a === 'lose' ? -2.5 : 0.8;
        ctx.beginPath(); ctx.moveTo(ex - 4, browY - angry * 0.3); ctx.lineTo(ex + 4, browY + angry); ctx.moveTo(-ex + 4, browY - angry * 0.3); ctx.lineTo(-ex - 4, browY + angry); ctx.stroke();
      } else if (a === 'lose' || a === 'pulled') {
        ctx.beginPath(); ctx.moveTo(ex - 4, browY + 2); ctx.lineTo(ex + 4, browY - 1); ctx.moveTo(-ex + 4, browY + 2); ctx.lineTo(-ex - 4, browY - 1); ctx.stroke();
      }
      // miệng
      const my = ey + ry + 4;
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (a === 'win') { ctx.arc(0, my - 1, 4, 0, Math.PI); ctx.fillStyle = C.outline; ctx.fill(); }
      else if (a === 'fall' || a === 'pulled' || a === 'stun') { ctx.ellipse(0, my, 2.5, 3, 0, 0, 7); ctx.fillStyle = C.outline; ctx.fill(); }
      else if (a === 'lose') { ctx.arc(0, my + 3, 3.5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
      else if (a === 'cast' || a === 'anchor' || a === 'pushed') { ctx.moveTo(-3, my); ctx.lineTo(3, my); ctx.stroke(); }
      else if (who === 'mag') { ctx.arc(0, my - 2, 3.5, 0.2, Math.PI - 0.2); ctx.stroke(); }
      else { ctx.arc(0, my - 2, 2.5, 0.3, Math.PI - 0.3); ctx.stroke(); }
    }

    // ------------------------------------------------------------ Overlays
    drawLabels(ctx, w) {
      const items = [];
      for (const k of ['MAG', 'NET']) { const c = w.chars[k]; items.push([c.asset + ' ' + c.def.name, c.x + c.w / 2, c.y - 30]); }
      for (const o of w.objs) if (!o.lost) items.push([o.asset + ' ' + o.name + (o.pole ? ' (' + o.pole + ')' : ' (trung tính)'), o.x + o.w / 2, o.y - 6]);
      for (const d of w.devices) items.push([d.asset + ' ' + d.name, d.x + d.w / 2, (d.type === 'plate' ? d.floorY + 34 : d.y - 8)]);
      if (w.spikes.length) items.push(['AST_OBS_03 Gai điện', w.spikes[0].x + 20, w.spikes[0].y - 6]);
      items.push(['AST_TER_01/02 Khối địa hình', 60, 560 + 70]);
      ctx.font = '700 11px system-ui'; ctx.textAlign = 'center';
      for (const [txt, x, y] of items) {
        const wd = ctx.measureText(txt).width + 10;
        ctx.fillStyle = 'rgba(20,20,40,0.85)'; rr(ctx, x - wd / 2, y - 13, wd, 16, 4); ctx.fill();
        ctx.strokeStyle = C.accent; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = C.accent; ctx.fillText(txt, x, y - 1);
      }
    }

    drawDebug(ctx, w) {
      ctx.lineWidth = 1;
      for (const k of ['MAG', 'NET']) {
        const c = w.chars[k];
        ctx.strokeStyle = k === 'MAG' ? C.nMain : C.sMain; ctx.setLineDash([3, 5]);
        ctx.beginPath(); ctx.arc(cx(c), cy(c), c.def.fieldRange, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = '#0f0'; ctx.strokeRect(c.x, c.y, c.w, c.h);
      }
      for (const o of w.objs) { ctx.strokeStyle = '#0f0'; ctx.strokeRect(o.x, o.y, o.w, o.h); }
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      for (let x = 0; x <= w.width; x += T) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, w.height); ctx.stroke(); }
      for (let y = 0; y <= w.height; y += T) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w.width, y); ctx.stroke(); }
    }

    // ------------------------------------------------------------ Events → VFX
    handleEvents(w, audio) {
      for (const e of w.events) {
        const fx = this.fx;
        switch (e.type) {
          case 'jump': fx.burst(e.x, e.y, 6, '#C7CDE3', 80, 0.3, 200, 4); audio.play('jump', e.who); break;
          case 'land': fx.burst(e.x, e.y, 8, '#C7CDE3', 110, 0.35, 200, 4); audio.play('land'); break;
          case 'impact': fx.burst(e.x, e.y, 10, C.accent, 160, 0.3, 300, 2, 'spark'); fx.shake = Math.min(1, fx.shake + 0.25); audio.play('impact'); break;
          case 'spark': fx.burst(e.x, e.y, 5, '#FF8AC4', 150, 0.2, 0, 2, 'spark'); break;
          case 'flip': fx.add({ x: e.x, y: e.y, size: 10, grow: 40, color: poleCol(e.pole), life: 0.45, kind: 'ring' }); fx.add({ x: e.x, y: e.y - 30, vy: -40, text: e.pole === 'N' ? 'BẮC (N)' : 'NAM (S)', size: 16, color: poleCol(e.pole), life: 0.8, kind: 'text' }); audio.play('flip', e.pole); break;
          case 'anchor': fx.add({ x: e.x, y: e.y, size: 6, grow: 30, color: C.accent, life: 0.4, kind: 'ring' }); fx.add({ x: e.x, y: e.y - 50, vy: -30, text: 'NEO!', size: 15, color: C.accent, life: 0.8, kind: 'text' }); audio.play('anchor'); break;
          case 'unanchor': fx.add({ x: e.x, y: e.y - 50, vy: -30, text: 'Bỏ neo', size: 13, color: C.white, life: 0.6, kind: 'text' }); audio.play('click'); break;
          case 'deny': audio.play('deny'); break;
          case 'switch': fx.add({ x: e.x, y: e.y + 10, size: 8, grow: 22, color: C.white, life: 0.3, kind: 'ring' }); audio.play('switch'); break;
          case 'switchOn': fx.burst(e.x, e.y, e.big ? 18 : 10, C.ok, 140, 0.5, 0, 3); fx.add({ x: e.x, y: e.y, size: 8, grow: 40, color: C.ok, life: 0.5, kind: 'ring' }); audio.play('switchOn'); break;
          case 'switchOff': audio.play('switchOff'); break;
          case 'lever': fx.burst(e.x, e.y, 8, e.on ? C.ok : C.danger, 100, 0.3, 0, 3); audio.play(e.on ? 'switchOn' : 'switchOff'); break;
          case 'doorOpen': audio.play('door'); break;
          case 'doorClose': audio.play('door'); break;
          case 'checkpoint': fx.burst(e.x, e.y, 14, C.ok, 120, 0.5, 100, 3); fx.add({ x: e.x, y: e.y - 14, vy: -30, text: 'Đã lưu điểm kiểm tra', size: 13, color: C.ok, life: 1.1, kind: 'text' }); audio.play('checkpoint'); break;
          case 'overheat': fx.burst(e.x, e.y, 10, '#888', 60, 0.8, -60, 6); fx.add({ x: e.x, y: e.y - 20, vy: -30, text: 'QUÁ NHIỆT!', size: 14, color: C.danger, life: 0.9, kind: 'text' }); audio.play('deny'); break;
          case 'fail': fx.burst(e.x, e.y, 26, C.danger, 260, 0.7, 300, 4, 'spark'); fx.add({ x: e.x, y: e.y, size: 10, grow: 70, color: C.danger, life: 0.5, kind: 'ring' }); fx.shake = 1; fx.flash = 0.6; audio.play('fail'); break;
          case 'win': for (let i = 0; i < 60; i++) fx.add({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 500, vy: -Math.random() * 500, g: 600, color: [C.nMain, C.sMain, C.accent, C.ok][i % 4], life: 1.6, size: 8, kind: 'confetti' }); audio.play('win'); break;
          case 'lost': fx.add({ x: e.x, y: e.y - 60, vy: -30, text: 'Vật thể rơi mất – nhấn R', size: 14, color: C.danger, life: 1.6, kind: 'text' }); break;
          case 'respawn': audio.play('checkpoint'); break;
        }
      }
      w.events.length = 0;
    }
  }

  window.MM_RENDER = { Renderer, COLORS: C, poleCol };
})();
