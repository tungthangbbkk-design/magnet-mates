/* MAGNET MATES – engine.js
 * Hệ thống vật lý, lực từ, vật thể, cơ cấu và luật thắng/thua.
 * Mọi thông số đọc từ window.MM_DATA (js/data.js) – khớp với Sheet 04.
 */
(function () {
  'use strict';
  const D = window.MM_DATA;
  const P = D.physics;
  const T = P.tile;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const len = (x, y) => Math.sqrt(x * x + y * y);
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const cx = (b) => b.x + b.w / 2;
  const cy = (b) => b.y + b.h / 2;

  function nearestPoint(b, px, py) {
    return { x: clamp(px, b.x, b.x + b.w), y: clamp(py, b.y, b.y + b.h) };
  }

  // ---------------------------------------------------------------- Body
  function makeChar(key, x, groundRow) {
    const c = D.characters[key];
    return {
      kind: 'char', key, def: c, id: c.id, asset: c.asset,
      x: x - c.w / 2, y: groundRow * T - c.h, w: c.w, h: c.h,
      vx: 0, vy: 0, mass: c.mass, pole: c.pole,
      onGround: false, groundRef: null, coyote: 0, jumpBuf: 0,
      anchored: false, energy: c.energyMax, overheat: 0, regenWait: 0, flipCd: 0,
      casting: false, aimX: 1, aimY: 0, facing: 1,
      mag: null, magPrev: null, anim: 'idle', animT: 0, squash: 0, blink: 2 + Math.random() * 2,
      landT: 0, hitT: 0, dead: false
    };
  }

  function makeObj(e) {
    const td = D.types[e.type];
    const w = e.w || td.w, h = e.h || td.h;
    let y = e.y;
    if (e.onRow !== undefined) y = e.onRow * T - h;
    return {
      kind: 'obj', type: e.type, eid: e.id, id: td.id, asset: td.asset, name: td.name,
      x: e.x, y, w, h, vx: 0, vy: 0, mass: td.mass || 999,
      pole: td.polarized ? e.pole : null, polarized: !!td.polarized,
      static: !!td.static, friction: td.friction || 1600,
      onGround: false, groundRef: null, mag: null, rot: 0, shake: 0, impactT: 0, lost: false
    };
  }

  // ---------------------------------------------------------------- World
  class World {
    constructor(levelIndex) {
      this.levelIndex = levelIndex;
      this.L = D.levels[levelIndex];
      this.cols = this.L.cols; this.rows = this.L.rows;
      this.width = this.cols * T; this.height = this.rows * T;
      this.grid = new Uint8Array(this.cols * this.rows);
      for (const r of this.L.solids) {
        for (let c = r[0]; c <= r[2]; c++) for (let rr = r[1]; rr <= r[3]; rr++) this.grid[rr * this.cols + c] = 1;
      }
      this.spikes = [];
      for (const s of this.L.spikes) for (let c = s[0]; c <= s[2]; c++) this.spikes.push({ x: c * T, y: s[1] * T + 18, w: T, h: 22, col: c, row: s[1] });
      this.events = [];
      this.time = 0; this.fails = 0; this.respawns = 0; this.state = 'play'; this.failReason = '';
      this.exitHold = 0;
      this.build();
    }

    build() {
      const L = this.L;
      this.chars = { MAG: makeChar('MAG', L.spawn.MAG[0], L.spawn.MAG[1]), NET: makeChar('NET', L.spawn.NET[0], L.spawn.NET[1]) };
      this.objs = []; this.devices = []; this.byId = {};
      for (const e of L.entities) {
        const td = D.types[e.type];
        if (['crate', 'ball', 'beam', 'post'].includes(e.type)) {
          const o = makeObj(e); this.objs.push(o); this.byId[e.id] = o; continue;
        }
        const d = { kind: 'dev', type: e.type, eid: e.id, id: td.id, asset: td.asset, name: td.name, e, active: false };
        if (e.type === 'door') {
          d.x = e.col * T; d.y = e.row * T; d.w = td.w; d.h = td.h; d.open = 0; d.powerBy = e.powerBy;
        } else if (e.type === 'plate') {
          d.w = td.w; d.h = td.h; d.x = e.x; d.floorY = e.onRow * T; d.y = d.floorY - td.h; d.threshold = e.threshold || td.threshold; d.load = 0;
        } else if (e.type === 'receptor') {
          d.x = e.x; d.y = e.y; d.w = td.w; d.h = td.h; d.charge = 0; d.latch = e.latch !== false;
        } else if (e.type === 'lever') {
          d.w = td.w; d.h = td.h; d.x = e.x; d.y = e.onRow * T - td.h;
        } else if (e.type === 'platform') {
          d.w = e.w || td.w; d.h = td.h; d.x = e.x; d.y = e.y; d.ax = e.x; d.ay = e.y; d.bx = e.toX; d.by = e.toY;
          d.dir = 1; d.wait = 0; d.powerBy = e.powerBy; d.dx = 0; d.dy = 0; d.speed = td.speed; d.pause = td.pause;
        } else if (e.type === 'roller') {
          d.w = td.w; d.h = td.h; d.x = e.x; d.y = e.onRow * T - td.h; d.minX = e.minX; d.maxX = e.maxX; d.dir = 1;
          d.powerBy = e.powerBy; d.invert = !!e.invert; d.speed = td.speed; d.rise = 1; d.spin = 0;
        } else if (e.type === 'exit') {
          d.w = td.w; d.h = td.h; d.x = e.col * T; d.y = e.onRow * T - td.h; d.inMag = false; d.inNet = false;
        } else if (e.type === 'checkpoint') {
          d.w = td.w; d.h = td.h; d.x = e.x - td.w / 2; d.y = e.onRow * T - td.h; d.groundY = e.onRow * T;
        }
        this.devices.push(d); this.byId[e.id] = d;
      }
      this.checkpoint = null;
      this.active = 'MAG';
    }

    emit(type, x, y, extra) { this.events.push(Object.assign({ type, x, y }, extra || {})); }

    isSolidTile(c, r) {
      if (c < 0 || c >= this.cols) return true;      // tường biên trái/phải
      if (r < 0 || r >= this.rows) return false;     // trên trời và dưới vực: không chặn
      return this.grid[r * this.cols + c] === 1;
    }

    devActive(id) {
      const d = this.byId[id];
      return d ? !!d.active : false;
    }

    // Tập vật rắn mà một thân thể va chạm (không gồm chính nó)
    solidsFor(b) {
      const list = [];
      for (const o of this.objs) if (o !== b && !o.lost) list.push(o);
      for (const d of this.devices) {
        if (d.type === 'door') { const h = d.h * (1 - d.open); if (h > 1) list.push({ x: d.x, y: d.y, w: d.w, h, dev: d }); }
        else if (d.type === 'platform') list.push(d);
      }
      return list;
    }

    tileRectsOverlapping(b) {
      const out = [];
      const c0 = Math.floor(b.x / T), c1 = Math.floor((b.x + b.w - 0.001) / T);
      const r0 = Math.floor(b.y / T), r1 = Math.floor((b.y + b.h - 0.001) / T);
      for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) if (this.isSolidTile(c, r)) out.push({ x: c * T, y: r * T, w: T, h: T, tile: true });
      return out;
    }

    collidersAt(b, solids) {
      const out = this.tileRectsOverlapping(b);
      for (const s of solids) if (overlap(b, s)) out.push(s);
      return out;
    }

    // Di chuyển có va chạm, tách trục X rồi Y
    moveBody(b, dx, dy, solids) {
      let hitX = null;
      // --- X
      if (dx !== 0) {
        b.x += dx;
        let hits = this.collidersAt(b, solids);
        if (hits.length && b.kind === 'char' && b.onGround) {
          // Bước lên bậc thấp (≤ stepUp)
          let top = Infinity; for (const s of hits) top = Math.min(top, s.y);
          const rise = b.y + b.h - top;
          if (rise > 0 && rise <= P.stepUp) {
            const oy = b.y; b.y = top - b.h;
            if (this.collidersAt(b, solids).length === 0) hits = []; else b.y = oy;
          }
        }
        for (const s of hits) {
          if (!overlap(b, s)) continue;
          if (dx > 0) b.x = s.x - b.w; else b.x = s.x + s.w;
          hitX = s;
        }
        if (hitX) { b.wallDir = Math.sign(dx); b.wallT = 0.15; }
        if (hitX) { if (Math.abs(b.vx) > 220 && b.kind === 'obj') { b.impactT = 0.25; this.emit('impact', dx > 0 ? b.x + b.w : b.x, cy(b), { strength: Math.abs(b.vx) }); } b.vx = 0; }
      }
      // --- Y
      const wasGround = b.onGround;
      b.onGround = false; b.groundRef = null;
      b.y += dy;
      const hits = this.collidersAt(b, solids);
      for (const s of hits) {
        if (!overlap(b, s)) continue;
        if (dy >= 0) {
          b.y = s.y - b.h; b.onGround = true; b.groundRef = s.tile ? null : s;
          if (!wasGround && b.vy > 300) { b.landT = 0.18; this.emit(b.kind === 'char' ? 'land' : 'impact', cx(b), b.y + b.h, { strength: b.vy }); if (b.kind === 'obj') b.impactT = 0.25; }
          b.vy = 0;
        } else {
          b.y = s.y + s.h; if (b.vy < 0) b.vy = 0;
        }
      }
      // Kiểm tra đứng trên nền khi dy = 0 (tiếp đất ổn định)
      if (!b.onGround) {
        const probe = { x: b.x + 1, y: b.y + b.h, w: b.w - 2, h: 1.5 };
        const under = this.collidersAt(probe, solids);
        if (under.length && b.vy >= 0) { b.onGround = true; b.groundRef = under[0].tile ? null : under[0]; }
      }
      // Giới hạn biên ngang của bản đồ
      if (b.x < 0) { b.x = 0; b.vx = Math.max(0, b.vx); }
      if (b.x + b.w > this.width) { b.x = this.width - b.w; b.vx = Math.min(0, b.vx); }
      return hitX;
    }

    // ------------------------------------------------------------ Lực từ
    computeField(input, dt) {
      for (const k in this.chars) { this.chars[k].magPrev = this.chars[k].mag; this.chars[k].mag = null; }
      for (const o of this.objs) o.mag = null;
      const C = this.chars[this.active];
      const def = C.def;
      C.casting = false;
      C.fieldTargets = [];
      if (!input.cast || C.overheat > 0 || C.energy <= 0 || this.state !== 'play') return;
      C.casting = true;
      const ccx = cx(C), ccy = cy(C);
      let ax = input.aimX - ccx, ay = input.aimY - ccy;
      const al = len(ax, ay);
      if (al < 8) { ax = C.facing; ay = 0; } else { ax /= al; ay /= al; }
      C.aimX = ax; C.aimY = ay;
      if (Math.abs(ax) > 0.2) C.facing = ax > 0 ? 1 : -1;
      const R = def.fieldRange, Fmax = def.fieldForce;
      const cosCone = Math.cos(P.coneHalfAngleDeg * Math.PI / 180);
      const rC = Math.max(C.w, C.h) / 2;

      const targets = [];
      const other = this.chars[this.active === 'MAG' ? 'NET' : 'MAG'];
      if (!other.dead) targets.push(other);
      for (const o of this.objs) if (!o.lost) targets.push(o);
      for (const d of this.devices) if (d.type === 'receptor') targets.push(d);

      let reactAX = 0, reactAY = 0, reactHold = null;
      for (const t of targets) {
        const np = nearestPoint(t, ccx, ccy);
        const d = len(np.x - ccx, np.y - ccy);
        if (d > R) continue;
        const tcx = cx(t), tcy = cy(t);
        let ux = tcx - ccx, uy = tcy - ccy; const ul = len(ux, uy) || 1; ux /= ul; uy /= ul;
        // Kiểm tra hình nón nhắm
        let vx = np.x - ccx, vy = np.y - ccy; const vl = len(vx, vy);
        // Bạn đồng hành ở rất gần luôn chịu lực; vật thể phải nằm trong hình nón nhắm
        const inCone = (t.kind === 'char' && d < P.closeRangeAlwaysHit) || (vl > 0 && (vx * ax + vy * ay) / vl >= cosCone) || ((ux * ax + uy * ay) >= cosCone);
        if (!inCone) continue;
        if (t.kind === 'dev') { // lõi cảm ứng
          t.charge = Math.min(t.charge + dt, 9);
          t.beingCharged = true;
          C.fieldTargets.push({ t, attract: true });
          continue;
        }
        const tPole = t.kind === 'char' ? t.pole : (t.polarized ? t.pole : null);
        const attract = tPole === null || tPole !== C.pole;
        const s = 1 - d / R;
        const F = Fmax * (P.forceFloorRatio + (1 - P.forceFloorRatio) * s);
        const fx = attract ? -ux : ux, fy = attract ? -uy : uy; // hướng lực lên mục tiêu
        // Mục tiêu "cố định": cọc tĩnh, nhân vật đang neo, hoặc bị ép thẳng xuống nền
        // (vật thể khi bị HÚT luôn được kéo trượt theo nền, không dội ngược)
        const immovable = t.static || t.anchored || (t.onGround && fy > P.groundBlockDirY && (t.kind === 'char' || !attract));
        C.fieldTargets.push({ t, attract, immovable, strength: s });
        if (!immovable) {
          let hx, hy, dz;
          if (t.kind === 'char') { hx = ccx; hy = ccy; dz = P.charDeadZone; }
          else {
            const hd = rC + (Math.abs(ax) * t.w + Math.abs(ay) * t.h) / 2 + 6;
            hx = ccx + ax * hd; hy = ccy + ay * hd; dz = P.holdDeadZone;
          }
          t.mag = { attract, a: F / t.mass, fx, fy, hx, hy, dz, by: this.active };
        } else {
          const a = F / C.mass;
          if (attract) {
            // Người phát lực bay về phía điểm neo
            let hx = tcx, hy = tcy, dz = P.charDeadZone;
            if (t.kind === 'obj') { dz = rC + Math.min(t.w, t.h) / 2 + 4; }
            reactHold = { attract: true, a, hx, hy, dz };
          } else {
            reactAX += -fx * a; reactAY += -fy * a;
          }
        }
      }
      if (reactHold) C.mag = reactHold;
      else if (reactAX || reactAY) {
        const l = len(reactAX, reactAY); const cap = Fmax / C.mass;
        if (l > cap) { reactAX *= cap / l; reactAY *= cap / l; }
        C.mag = { attract: false, a: l, fx: reactAX / (l || 1), fy: reactAY / (l || 1), self: true };
      }
    }

    // Áp gia tốc lực từ lên vận tốc; trả về hệ số trọng lực
    applyMag(b, dt, cap) {
      const m = b.mag; if (!m) return 1;
      if (m.attract) {
        const dx = m.hx - cx(b), dy = m.hy - cy(b); const dist = len(dx, dy);
        let dvx, dvy;
        if (dist < m.dz) { dvx = 0; dvy = 0; }
        else {
          const sp = Math.min(cap, Math.sqrt(2 * m.a * (dist - m.dz * 0.5)));
          dvx = dx / dist * sp; dvy = dy / dist * sp;
        }
        // Lái vận tốc về vận tốc mong muốn với gia tốc tối đa a (ổn định, không rung)
        // Đang bị vách chặn theo hướng kéo → leo dọc vách để vượt qua mép (không kẹt dưới mép vực)
        b.wallT = (b.wallT || 0) - dt;
        const climbing = b.wallT > 0 && Math.sign(dvx) === b.wallDir;
        if (climbing) dvy = Math.min(dvy, -160);
        let ex = climbing ? 0 : dvx - b.vx, ey = dvy - b.vy;
        const el = len(ex, ey); const maxDv = m.a * dt;
        if (el > maxDv) { ex *= maxDv / el; ey *= maxDv / el; }
        b.vx += ex; b.vy += ey;
      } else {
        b.vx += m.fx * m.a * dt; b.vy += m.fy * m.a * dt;
      }
      const sp = len(b.vx, b.vy); if (sp > cap) { b.vx *= cap / sp; b.vy *= cap / sp; }
      b.shake = 1;
      return b.kind === 'char' ? P.fieldGravityScale : 1;
    }

    // ------------------------------------------------------------ Update
    step(input, dt) {
      if (this.state !== 'play') { this.animChars(dt); return; }
      this.time += dt;
      const A = this.chars[this.active];

      // Chuyển nhân vật
      if (input.switchPressed) {
        this.active = this.active === 'MAG' ? 'NET' : 'MAG';
        this.emit('switch', cx(this.chars[this.active]), this.chars[this.active].y);
      }
      const C = this.chars[this.active];
      // Đổi cực
      if (input.flipPressed && C.flipCd <= 0) {
        C.pole = C.pole === 'N' ? 'S' : 'N'; C.flipCd = C.def.flipCooldown;
        this.emit('flip', cx(C), cy(C), { pole: C.pole, who: C.key });
      }
      // Neo chân
      if (input.anchorPressed) {
        if (C.anchored) { C.anchored = false; this.emit('unanchor', cx(C), C.y + C.h); }
        else if (C.onGround) { C.anchored = true; C.vx = 0; C.vy = 0; this.emit('anchor', cx(C), C.y + C.h); }
        else this.emit('deny', cx(C), C.y);
      }
      // Tương tác E
      if (input.interactPressed) {
        let done = false;
        for (const d of this.devices) if (d.type === 'lever') {
          const zone = { x: d.x - 30, y: d.y - 20, w: d.w + 60, h: d.h + 30 };
          if (overlap(C, zone)) { d.active = !d.active; C.interactT = 0.35; C.facing = cx(d) > cx(C) ? 1 : -1; this.emit('lever', cx(d), d.y, { on: d.active }); done = true; }
        }
        if (!done) this.emit('deny', cx(C), C.y);
      }

      for (const d of this.devices) if (d.type === 'receptor') d.beingCharged = false;
      this.computeField(input, dt);

      // Năng lượng
      for (const k in this.chars) {
        const ch = this.chars[k], df = ch.def;
        ch.flipCd = Math.max(0, ch.flipCd - dt);
        if (ch.overheat > 0) { ch.overheat -= dt; if (ch.overheat <= 0) ch.overheat = 0; }
        if (ch.casting) {
          ch.energy -= df.energyDrain * dt; ch.regenWait = df.regenDelay;
          if (ch.energy <= 0) { ch.energy = 0; ch.overheat = df.overheatTime; ch.casting = false; this.emit('overheat', cx(ch), ch.y); }
        } else {
          if (ch.regenWait > 0) ch.regenWait -= dt; else ch.energy = Math.min(df.energyMax, ch.energy + df.energyRegen * dt);
        }
      }

      this.updateDevicesKinematic(dt);
      this.updateObjects(dt);
      this.updateChars(input, dt);
      this.updateTriggers(input, dt);
      this.animChars(dt);
    }

    updateDevicesKinematic(dt) {
      for (const d of this.devices) {
        if (d.type === 'door') {
          const want = this.devActive(d.powerBy) ? 1 : 0;
          const sp = D.types.door.speed / d.h * dt;
          const prev = d.open;
          if (want > d.open) d.open = Math.min(1, d.open + sp);
          else if (want < d.open) {
            const next = Math.max(0, d.open - sp);
            const rect = { x: d.x, y: d.y, w: d.w, h: d.h * (1 - next) };
            let blocked = false;
            for (const k in this.chars) if (overlap(this.chars[k], rect)) blocked = true;
            for (const o of this.objs) if (!o.lost && overlap(o, rect)) blocked = true;
            if (!blocked) d.open = next;
          }
          if (prev === 0 && d.open > 0) this.emit('doorOpen', d.x + d.w / 2, d.y + d.h / 2);
          if (prev > 0 && d.open === 0) this.emit('doorClose', d.x + d.w / 2, d.y + d.h / 2);
        } else if (d.type === 'platform') {
          d.dx = 0; d.dy = 0;
          d.moving = this.devActive(d.powerBy);
          if (!d.moving) continue;
          if (d.wait > 0) { d.wait -= dt; continue; }
          const tx = d.dir > 0 ? d.bx : d.ax, ty = d.dir > 0 ? d.by : d.ay;
          const ddx = tx - d.x, ddy = ty - d.y; const dist = len(ddx, ddy);
          const stepLen = d.speed * dt;
          if (dist <= stepLen) { d.dx = ddx; d.dy = ddy; d.dir *= -1; d.wait = d.pause; }
          else { d.dx = ddx / dist * stepLen; d.dy = ddy / dist * stepLen; }
          d.x += d.dx; d.y += d.dy;
          // Mang theo vật/nhân vật đứng trên bệ
          const riders = [...this.objs, this.chars.MAG, this.chars.NET];
          for (const r of riders) if (r.groundRef === d && !r.anchored) { r.carryX = (r.carryX || 0) + d.dx; r.carryY = (r.carryY || 0) + d.dy; }
        } else if (d.type === 'roller') {
          const src = this.devActive(d.powerBy);
          d.powered = d.invert ? !src : src;
          if (!d.powered) { d.rise = Math.max(0, d.rise - dt * 2); continue; }
          d.rise = Math.min(1, d.rise + dt * 2);
          const nx = d.x + d.dir * d.speed * dt;
          let bounce = nx < d.minX || nx + d.w > d.maxX;
          const probe = { x: nx, y: d.y + 4, w: d.w, h: d.h - 8 };
          for (const o of this.objs) if (!o.lost && overlap(probe, o)) { bounce = true; o.vx += d.dir * 40; o.impactT = 0.2; this.emit('spark', d.dir > 0 ? d.x + d.w : d.x, cy(d)); }
          if (this.tileRectsOverlapping(probe).length) bounce = true;
          if (bounce) d.dir *= -1; else d.x = nx;
          d.spin += d.dir * d.speed * dt / 20;
        }
      }
    }

    updateObjects(dt) {
      for (const o of this.objs) {
        if (o.lost || o.static) continue;
        // Mang theo khi đứng trên vật khác đang di chuyển
        if (o.groundRef && o.groundRef.kind === 'obj' && o.groundRef.fdx) o.carryX = (o.carryX || 0) + o.groundRef.fdx;
        const ox = o.x;
        const g = this.applyMag(o, dt, P.objMagSpeedCap);
        o.vy = Math.min(P.maxFallSpeed, o.vy + P.gravity * g * dt);
        if (o.onGround && !o.mag) {
          const f = o.friction * dt;
          if (Math.abs(o.vx) <= f) o.vx = 0; else o.vx -= Math.sign(o.vx) * f;
        }
        if (o.impactT > 0) o.impactT -= dt;
        o.shake = o.mag ? 1 : Math.max(0, (o.shake || 0) - dt * 4);
        this.moveBody(o, o.vx * dt + (o.carryX || 0), o.vy * dt + (o.carryY || 0), this.solidsFor(o));
        o.carryX = 0; o.carryY = 0;
        o.fdx = o.x - ox;
        // Vật đang trượt ngang gặp nhân vật → đẩy nhân vật sang ngang (không "cõng" lên đầu)
        if (o.fdx !== 0) for (const k of ['MAG', 'NET']) {
          const c = this.chars[k];
          if (c.anchored || !overlap(c, o) || c.y + c.h <= o.y + 6) continue;
          const push = o.fdx > 0 ? (o.x + o.w) - c.x : o.x - (c.x + c.w);
          c.carryX = (c.carryX || 0) + Math.max(-6, Math.min(6, push));
        }
        if (o.type === 'ball') o.rot += o.fdx / (o.w / 2);
        if (o.y > P.fallKillY) { o.lost = true; this.emit('lost', cx(o), this.height); }
      }
    }

    updateChars(input, dt) {
      for (const k of ['MAG', 'NET']) {
        const c = this.chars[k], df = c.def;
        const isActive = k === this.active;
        if (c.anchored) { c.vx = 0; c.vy = 0; c.mag = null; c.carryX = 0; c.carryY = 0; continue; }
        // Mang theo khi đứng trên bệ/vật
        if (c.groundRef && c.groundRef.kind === 'obj' && c.groundRef.fdx) c.carryX = (c.carryX || 0) + c.groundRef.fdx;
        const g = this.applyMag(c, dt, P.charMagSpeedCap);
        // Điều khiển
        let dir = 0;
        if (isActive) { if (input.left) dir -= 1; if (input.right) dir += 1; }
        let maxSp = df.moveSpeed * (c.casting ? df.castMoveFactor : 1);
        const acc = c.onGround ? df.groundAccel : df.airAccel;
        if (dir !== 0) {
          if (!c.casting) c.facing = dir;
          // Tăng tốc tới tốc độ tối đa; nếu đang nhanh hơn do lực từ thì giữ quán tính
          if (c.vx * dir < maxSp) { c.vx += dir * acc * dt; if (c.vx * dir > maxSp) c.vx = dir * maxSp; }
        } else if (!c.mag) {
          const f = (c.onGround ? df.groundAccel : df.airAccel * 0.35) * dt;
          if (Math.abs(c.vx) <= f) c.vx = 0; else c.vx -= Math.sign(c.vx) * f;
        }
        // Nhảy (có coyote time + bộ đệm nhảy)
        if (c.onGround) c.coyote = P.coyoteTime; else c.coyote -= dt;
        if (isActive && input.jumpPressed) c.jumpBuf = P.jumpBuffer; else c.jumpBuf -= dt;
        if (c.jumpBuf > 0 && c.coyote > 0) {
          c.vy = -df.jumpVelocity; c.coyote = 0; c.jumpBuf = 0; c.squash = -1;
          this.emit('jump', cx(c), c.y + c.h, { who: k });
        }
        if (isActive && !input.jumpHeld && c.vy < -200 && !c.mag) c.vy += P.gravity * 1.2 * dt; // nhả phím sớm → nhảy thấp hơn
        c.vy = Math.min(P.maxFallSpeed, c.vy + P.gravity * g * dt);
        this.moveBody(c, c.vx * dt + (c.carryX || 0), c.vy * dt + (c.carryY || 0), this.solidsFor(c));
        c.carryX = 0; c.carryY = 0;
        if (c.landT > 0) c.landT -= dt;
      }
    }

    updateTriggers(input, dt) {
      const M = this.chars.MAG, N = this.chars.NET;
      // Bàn nhấn
      for (const d of this.devices) if (d.type === 'plate') {
        let load = 0;
        const bodies = [M, N, ...this.objs.filter(o => !o.lost)];
        for (const b of bodies) {
          if (!b.onGround) continue;
          if (Math.abs(b.y + b.h - d.floorY) > 3) continue;
          const ov = Math.min(b.x + b.w, d.x + d.w) - Math.max(b.x, d.x);
          if (ov >= Math.min(b.w, d.w) * 0.3) load += b.mass;
        }
        d.load = load;
        const was = d.active; d.active = load >= d.threshold - 1e-6;
        if (d.active !== was) this.emit(d.active ? 'switchOn' : 'switchOff', d.x + d.w / 2, d.floorY);
      }
      // Lõi cảm ứng
      for (const d of this.devices) if (d.type === 'receptor') {
        if (!d.beingCharged && !d.active) d.charge = Math.max(0, d.charge - dt * 0.5);
        if (!d.active && d.charge >= D.types.receptor.chargeTime) { d.active = true; this.emit('switchOn', d.x + d.w / 2, d.y + d.h / 2, { big: true }); }
      }
      // Điểm kiểm tra
      for (const d of this.devices) if (d.type === 'checkpoint' && !d.active) {
        const A = this.chars[this.active];
        if (overlap(A, { x: d.x - 10, y: d.y, w: d.w + 20, h: d.h })) {
          for (const o of this.devices) if (o.type === 'checkpoint') o.active = false;
          d.active = true; this.checkpoint = { x: d.x + d.w / 2, groundY: d.groundY };
          this.emit('checkpoint', d.x + d.w / 2, d.y);
        }
      }
      // Nguy hiểm
      for (const k of ['MAG', 'NET']) {
        const c = this.chars[k];
        if (c.y > P.fallKillY) return this.fail(k, 'fall');
        for (const s of this.spikes) if (overlap(c, s)) return this.fail(k, 'spike');
        for (const d of this.devices) if (d.type === 'roller' && d.powered && d.rise > 0.5) {
          const hz = { x: d.x + 4, y: d.y + 6, w: d.w - 8, h: d.h - 6 };
          if (overlap(c, hz)) return this.fail(k, 'roller');
        }
      }
      // Cổng thoát
      for (const d of this.devices) if (d.type === 'exit') {
        const inside = (c) => cx(c) > d.x && cx(c) < d.x + d.w && cy(c) > d.y - 10 && cy(c) < d.y + d.h;
        d.inMag = inside(M); d.inNet = inside(N);
        if (d.inMag && d.inNet) { this.exitHold += dt; if (this.exitHold >= D.types.exit.holdTime) this.win(); }
        else this.exitHold = 0;
      }
    }

    fail(who, reason) {
      if (this.state !== 'play') return;
      this.state = 'fail'; this.failWho = who; this.failReason = reason; this.fails++;
      const c = this.chars[who]; c.dead = true; c.hitT = 1;
      const o = this.chars[who === 'MAG' ? 'NET' : 'MAG']; o.anim = 'lose';
      this.emit('fail', cx(c), Math.min(cy(c), this.height - 20), { who, reason });
    }

    win() {
      if (this.state !== 'play') return;
      this.state = 'win';
      const stars = 1 + (this.time <= this.L.parTime ? 1 : 0) + (this.fails === 0 ? 1 : 0);
      this.result = { time: this.time, fails: this.fails, stars };
      const ex = this.devices.find(d => d.type === 'exit');
      this.emit('win', ex.x + ex.w / 2, ex.y + ex.h / 2);
    }

    respawn() {
      const cp = this.checkpoint;
      const sp = this.L.spawn;
      for (const k of ['MAG', 'NET']) {
        const c = this.chars[k];
        const x = cp ? cp.x + (k === 'MAG' ? -22 : 22) : sp[k][0];
        const gy = cp ? cp.groundY : sp[k][1] * T;
        Object.assign(c, { x: x - c.w / 2, y: gy - c.h, vx: 0, vy: 0, anchored: false, dead: false, hitT: 0, energy: c.def.energyMax, overheat: 0, mag: null, anim: 'idle' });
      }
      this.state = 'play'; this.respawns++; this.exitHold = 0;
      this.emit('respawn', cx(this.chars.MAG), this.chars.MAG.y);
    }

    // Trạng thái animation cho renderer
    animChars(dt) {
      for (const k of ['MAG', 'NET']) {
        const c = this.chars[k];
        c.animT += dt;
        c.blink -= dt; if (c.blink < -0.12) c.blink = 2 + Math.random() * 3;
        c.squash *= Math.pow(0.001, dt);
        if (c.hitT > 0) c.hitT -= dt * 0.5;
        let a;
        if (this.state === 'win') a = 'win';
        else if (c.dead) a = 'stun';
        else if (this.state === 'fail') a = 'lose';
        else if (c.interactT > 0) { c.interactT -= dt; a = 'interact'; }
        else if (c.anchored) a = 'anchor';
        else if (c.mag && !c.mag.self && c.mag.attract) a = 'pulled';
        else if (c.mag && !c.mag.self && !c.mag.attract) a = 'pushed';
        else if (c.mag && c.mag.self) a = c.mag.attract ? 'pulled' : 'pushed';
        else if (c.landT > 0.08) a = 'impact';
        else if (!c.onGround) a = c.vy < 0 ? 'jump' : 'fall';
        else if (c.casting) a = 'cast';
        else if (Math.abs(c.vx) > 20) a = 'run';
        else a = 'idle';
        if (c.casting && a !== 'pulled' && a !== 'pushed') a = c.onGround ? 'cast' : a;
        if (a !== c.anim) { c.anim = a; c.animT = 0; }
      }
    }
  }

  window.MM_ENGINE = { World, clamp, len, overlap, cx, cy };
})();
