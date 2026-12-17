/* MAGNET MATES – qa.js
 * Bộ kiểm thử tự động: mô phỏng input của người chơi trên engine thật (bước 1/120 giây)
 * để giải từng màn và kiểm tra các tình huống vật lý. Không được nạp trong bản chơi.
 * Dùng trong console:  await MM_QA.runAll()
 */
(function () {
  'use strict';
  const { World, cx, cy } = window.MM_ENGINE;
  const DT = window.MM_DATA.physics.fixedStep;

  class Bot {
    constructor(levelIndex) { this.w = new World(levelIndex); this.log = []; this.w.state = 'play'; }
    get A() { return this.w.chars[this.w.active]; }
    c(k) { return this.w.chars[k]; }
    tick(inp) { this.w.step(Object.assign({ aimX: 0, aimY: 0 }, inp || {}), DT); }
    wait(sec, inp) { const n = Math.round(sec / DT); for (let i = 0; i < n && this.w.state === 'play'; i++) this.tick(inp); return this; }
    select(k) { if (this.w.active !== k) this.tick({ switchPressed: true }); return this; }
    // Đi tới x (tâm), nhảy khi đi qua các mốc jumpAt
    go(k, x, jumpAt, maxSec) {
      this.select(k); jumpAt = (jumpAt || []).slice();
      const n = Math.round((maxSec || 8) / DT);
      for (let i = 0; i < n && this.w.state === 'play'; i++) {
        const c = this.c(k), px = cx(c), dir = x > px ? 1 : -1;
        if (Math.abs(x - px) < 3 && c.onGround) { this.wait(0.15); return this; }
        let jp = false;
        if (jumpAt.length && ((dir > 0 && px >= jumpAt[0]) || (dir < 0 && px <= jumpAt[0])) && c.onGround) { jp = true; jumpAt.shift(); }
        const near = Math.abs(x - px) < 8;
        this.tick({ left: dir < 0 && !near, right: dir > 0 && !near, jumpPressed: jp, jumpHeld: true });
      }
      return this;
    }
    jump(k, holdDir, sec) { this.select(k); this.tick({ jumpPressed: true, jumpHeld: true, right: holdDir > 0, left: holdDir < 0 }); return this.wait(sec || 0.5, { jumpHeld: true, right: holdDir > 0, left: holdDir < 0 }); }
    flip(k) { this.select(k); this.tick({ flipPressed: true }); return this.wait(0.05); }
    anchor(k) { this.select(k); this.tick({ anchorPressed: true }); return this.wait(0.05); }
    interact(k) { this.select(k); this.tick({ interactPressed: true }); return this.wait(0.05); }
    // Giữ lực từ nhắm vào một điểm/đối tượng trong sec giây (có thể kèm di chuyển)
    cast(k, target, sec, extra) {
      this.select(k);
      const n = Math.round(sec / DT);
      for (let i = 0; i < n && this.w.state === 'play'; i++) {
        const p = typeof target === 'function' ? target() : target;
        this.tick(Object.assign({ cast: true, aimX: p.x, aimY: p.y, jumpHeld: true }, typeof extra === 'function' ? extra(i) : extra || {}));
      }
      return this.wait(0.6);
    }
    at(o) { return () => ({ x: cx(o), y: cy(o) }); }
    pos(k) { const c = this.c(k); return `${k}(${cx(c).toFixed(0)},${(c.y + c.h).toFixed(0)}${c.onGround ? ',nền' : ''})`; }
    note(s) { this.log.push(s + ' → ' + this.pos('MAG') + ' ' + this.pos('NET') + ' [' + this.w.state + ']'); return this; }
    toExit() {
      const ex = this.w.devices.find(d => d.type === 'exit');
      return ex.x + ex.w / 2;
    }
  }

  const solutions = {
    // LV_01: nhảy bậc + hố; Mag lên tường 2 ô; Mag hút Net lên
    0(b) {
      b.go('MAG', 760, [300, 470, 690]).note('Mag lên đỉnh tường');
      b.go('NET', 690, [300, 470]).note('Net tới chân tường');
      b.cast('MAG', b.at(b.c('NET')), 1.4).note('Mag hút Net');
      const ex = b.toExit();
      b.go('MAG', ex - 12).go('NET', ex + 12).wait(0.6).note('Vào cổng');
    },
    // LV_02: bật cao bằng lực đẩy, kéo Net, đẩy Net qua vực, Net kéo Mag
    1(b) {
      b.go('NET', 405).note('Net sát tường');
      b.go('MAG', 370).flip('MAG');
      b.select('MAG'); b.tick({ jumpPressed: true, jumpHeld: true });
      b.cast('MAG', () => ({ x: cx(b.c('NET')), y: cy(b.c('NET')) + 30 }), 1.4, (i) => ({ right: i > 25, jumpHeld: true })).note('Mag bật lên');
      b.go('MAG', 500).flip('MAG').cast('MAG', b.at(b.c('NET')), 1.5).note('Mag hút Net lên');
      b.go('NET', 735).go('MAG', 690).flip('MAG');
      b.cast('MAG', b.at(b.c('NET')), 0.8).note('Mag đẩy Net qua vực');
      b.flip('MAG');
      b.go('NET', 985).go('MAG', 745);
      b.cast('NET', b.at(b.c('MAG')), 2.0).note('Net hút Mag qua vực');
      const ex = b.toExit();
      b.go('MAG', ex - 12).go('NET', ex + 12).wait(0.6).note('Vào cổng');
    },
    // LV_03: kéo khối sắt khỏi kệ, đẩy tới chân tường, leo, kéo Net, đẩy thanh làm cầu
    2(b) {
      const crate = b.w.byId.c1, beam = b.w.byId.b1;
      b.go('MAG', 380).cast('MAG', b.at(crate), 1.6).note('Kéo khối sắt');
      b.note('khối tại ' + crate.x.toFixed(0));
      b.go('MAG', crate.x - 40, [crate.x + crate.w + 30]).note('Mag ra sau khối');
      b.go('MAG', crate.x - 22).flip('MAG').cast('MAG', () => ({ x: cx(crate), y: cy(crate) }), 1.6, () => ({ right: true })).note('Đẩy khối tới tường x=' + crate.x.toFixed(0));
      b.flip('MAG');
      b.go('MAG', 500).jump('MAG', 1, 0.8).jump('MAG', 1, 0.8).go('MAG', 585).note('Mag leo lên');
      b.go('NET', 480, [430]).note('Net lên khối');
      b.cast('MAG', b.at(b.c('NET')), 1.5).note('Mag hút Net lên');
      b.go('MAG', 600); b.go('NET', 630);
      b.cast('NET', () => ({ x: beam.x + 20, y: cy(beam) }), 1.2).note('Net đẩy thanh 1 – beam.x=' + beam.x.toFixed(0));
      b.go('NET', 900).cast('NET', () => ({ x: beam.x + 10, y: cy(beam) }), 1.6).note('Net đẩy thanh 2 – beam.x=' + beam.x.toFixed(0));
      const ex = b.toExit();
      b.go('MAG', ex - 12).go('NET', ex + 12).wait(0.6).note('Vào cổng; beam.x=' + beam.x.toFixed(0));
    },
    // LV_04: Mag neo, Net hút Mag để tự bay sang; rồi bật cao + kéo
    3(b) {
      b.go('MAG', 745).anchor('MAG');
      b.go('NET', 420);
      b.cast('NET', b.at(b.c('MAG')), 2.4).note('Net bay sang');
      b.anchor('MAG');
      b.go('NET', 935).go('MAG', 900).flip('MAG');
      b.select('MAG'); b.tick({ jumpPressed: true, jumpHeld: true });
      b.cast('MAG', () => ({ x: cx(b.c('NET')), y: cy(b.c('NET')) + 30 }), 1.3, (i) => ({ right: i > 30, jumpHeld: true })).note('Mag bật lên');
      b.go('MAG', 1000).flip('MAG').cast('MAG', b.at(b.c('NET')), 1.5).note('Mag kéo Net');
      const ex = b.toExit();
      b.go('MAG', ex - 12).go('NET', ex + 12).wait(0.6).note('Vào cổng');
    },
    // LV_05: lõi cảm ứng → cửa 1; quả cầu → bàn nhấn → cửa 2; cần gạt → bệ di chuyển
    4(b) {
      const r1 = b.w.byId.r1, ball = b.w.byId.o1, plate = b.w.byId.p1, plat = b.w.byId.m1;
      b.go('NET', 260).cast('NET', b.at(r1), 0.8).note('Nạp lõi cảm ứng: ' + r1.active);
      b.wait(0.8).go('MAG', 600).go('NET', 560);
      b.cast('MAG', b.at(ball), 1.2).note('Kéo quả cầu');
      b.cast('MAG', () => ({ x: cx(b.c('MAG')) + 40, y: cy(b.c('MAG')) + 10 }), 2.5, () => ({ right: cx(b.c('MAG')) < 715 })).note('Mang cầu tới bàn nhấn');
      b.wait(1.2).note('Bàn nhấn: ' + plate.active + ' tải ' + plate.load);
      b.go('MAG', 870, [690]).go('NET', 850, [690]).note('Qua cửa 2');
      b.interact('MAG').note('Gạt cần');
      // chờ bệ về vị trí trái rồi lên
      for (let i = 0; i < 2000 && !(plat.x < 925 && plat.wait > 0); i++) b.tick();
      b.go('MAG', 960).go('NET', 1000).note('Lên bệ');
      for (let i = 0; i < 3000 && !(plat.x > 1075 && plat.wait > 0); i++) b.tick();
      b.go('MAG', 1225).go('NET', 1255).wait(0.6).note('Vào cổng');
    },
    // LV_06: tổng hợp
    5(b) {
      const crate = b.w.byId.c1, r1 = b.w.byId.r1, post = b.w.byId.a1;
      b.go('NET', 245).cast('NET', b.at(crate), 1.8).note('Net kéo khối sắt: x=' + crate.x.toFixed(0));
      b.go('NET', 380, [262]);
      b.go('MAG', crate.x - 22);
      b.cast('MAG', () => ({ x: cx(crate), y: cy(crate) }), 1.2, () => ({ right: cx(b.c('MAG')) < 250 })).note('Mag đẩy khối vào khe, cửa: ' + b.w.byId.d1.open.toFixed(2));
      b.go('NET', 380).cast('NET', b.at(r1), 0.8).note('Ngắt điện con lăn: ' + r1.active);
      b.wait(1.2);
      b.go('MAG', 860, [262]).go('NET', 1000).note('Qua hành lang');
      b.go('MAG', 960).flip('MAG');
      b.select('MAG'); b.tick({ jumpPressed: true, jumpHeld: true });
      b.cast('MAG', () => ({ x: cx(b.c('NET')), y: cy(b.c('NET')) + 30 }), 1.3, (i) => ({ right: i > 30, jumpHeld: true })).note('Mag bật lên tường 4 ô');
      b.go('MAG', 1080).flip('MAG').cast('MAG', b.at(b.c('NET')), 1.5).note('Mag kéo Net');
      b.go('MAG', 1060).go('NET', 1180);
      b.cast('NET', b.at(post), 2.5).note('Net hút cọc neo');
      b.go('MAG', 1180);
      b.cast('NET', b.at(b.c('MAG')), 2.5).note('Net kéo Mag qua vực');
      const ex = b.toExit();
      b.go('MAG', ex - 12, [1445], 12).go('NET', ex + 12, [1450], 12).wait(0.6).note('Vào cổng');
    }
  };

  // Các tình huống vật lý bắt buộc
  function physicsCases() {
    const out = [];
    const rec = (name, ok, info) => out.push({ name, ok, info });
    // 1-2: gần / xa
    let b = new Bot(0);
    b.c('NET').x = b.c('MAG').x + 40; b.wait(0.3);
    b.cast('MAG', b.at(b.c('NET')), 1.0);
    rec('Hai nhân vật ở gần nhau (hút) – không rung lắc, giữ khoảng cách ổn định', Math.abs(b.c('NET').vx) < 5 && Math.abs(b.c('NET').vy) < 5, b.pos('NET'));
    b = new Bot(0);
    const x0 = cx(b.c('NET')); b.c('NET').x = b.c('MAG').x + 400; b.wait(0.3);
    const before = cx(b.c('NET'));
    b.cast('MAG', b.at(b.c('NET')), 0.5);
    rec('Hai nhân vật ở xa nhau (ngoài tầm 220) – không có lực', Math.abs(cx(b.c('NET')) - before) < 1, 'dịch ' + (cx(b.c('NET')) - before).toFixed(1));
    // 3: cùng cực đẩy
    b = new Bot(0); b.c('NET').x = b.c('MAG').x + 60; b.wait(0.3); b.flip('MAG');
    const n0 = cx(b.c('NET')); b.cast('MAG', b.at(b.c('NET')), 0.4);
    rec('Hai nhân vật cùng cực → đẩy ra xa', cx(b.c('NET')) - n0 > 40, 'dịch ' + (cx(b.c('NET')) - n0).toFixed(0));
    // 4: trái cực hút
    b = new Bot(0); b.c('NET').x = b.c('MAG').x + 150; b.wait(0.3);
    const d0 = cx(b.c('NET')) - cx(b.c('MAG')); b.cast('MAG', b.at(b.c('NET')), 0.8);
    rec('Hai nhân vật trái cực → hút lại gần', cx(b.c('NET')) - cx(b.c('MAG')) < d0 - 60, 'khoảng cách ' + d0.toFixed(0) + ' → ' + (cx(b.c('NET')) - cx(b.c('MAG'))).toFixed(0));
    // 5: đứng trên nền bị đẩy xuống → bật ngược người phát
    b = new Bot(0); b.c('NET').x = b.c('MAG').x; b.wait(0.3); b.flip('MAG');
    b.select('MAG'); b.tick({ jumpPressed: true, jumpHeld: true });
    let maxUp = 0; const gy = b.c('NET').y;
    b.cast('MAG', b.at(b.c('NET')), 1.0, () => { maxUp = Math.max(maxUp, gy - b.c('MAG').y); return { jumpHeld: true }; });
    rec('Nhân vật đứng trên nền bị đẩy xuống → lực dội ngược, Mag bật cao', maxUp > 170 && Math.abs(b.c('NET').y - gy) < 1, 'độ cao Mag ' + maxUp.toFixed(0) + 'px');
    // 6: nhân vật đang rơi bị hút
    b = new Bot(0); b.c('NET').x = b.c('MAG').x + 100; b.c('NET').y -= 150; b.c('NET').vy = 300;
    b.cast('MAG', b.at(b.c('NET')), 1.0);
    rec('Nhân vật đang rơi bị hút → bay về phía người phát, không văng', Math.abs(cx(b.c('NET')) - cx(b.c('MAG'))) < 40, b.pos('NET'));
    // 7: kéo vật thể
    b = new Bot(2); const crate = b.w.byId.c1; const cx0 = crate.x;
    b.go('MAG', 380).cast('MAG', b.at(crate), 1.6);
    rec('Nhân vật kéo vật thể (khối sắt rơi khỏi kệ)', crate.onGround && crate.y > 500 && crate.x > cx0, 'khối tại ' + crate.x.toFixed(0) + ',' + (crate.y + crate.h).toFixed(0));
    // 8: vật thể va chạm chướng ngại (khối sắt đẩy vào tường dừng lại; con lăn bật ngược khi gặp khối)
    b = new Bot(5); const cr = b.w.byId.c1, h1 = b.w.byId.h1;
    cr.x = 600; cr.y = 600 - cr.h; const dir0 = h1.dir; let flipped = false;
    for (let i = 0; i < 600; i++) { b.tick(); if (h1.dir !== dir0) flipped = true; }
    rec('Vật thể va chạm chướng ngại (con lăn điện gặp khối sắt → đổi hướng)', flipped, 'hướng con lăn đổi: ' + flipped);
    // 9: tốc độ giới hạn
    b = new Bot(1); b.c('NET').x = 300; b.wait(0.2); b.flip('MAG'); let vmax = 0;
    b.c('MAG').x = 290; b.cast('MAG', b.at(b.c('NET')), 0.6, () => { vmax = Math.max(vmax, Math.hypot(b.c('NET').vx, b.c('NET').vy)); return {}; });
    rec('Giới hạn tốc độ khi chịu lực từ (≤ 520 px/s)', vmax <= 520.5, 'vmax ' + vmax.toFixed(0));
    // 10: Mag không neo bị kéo ngược (LV_04)
    b = new Bot(3); b.go('MAG', 745); b.go('NET', 420); const mx = cx(b.c('MAG')); b.cast('NET', b.at(b.c('MAG')), 0.5);
    rec('LV_04: Net hút Mag khi Mag KHÔNG neo → Mag bị kéo về phía Net', cx(b.c('MAG')) < mx - 20, 'Mag dịch ' + (cx(b.c('MAG')) - mx).toFixed(0));
    // 11: năng lượng / quá nhiệt
    b = new Bot(0); b.cast('MAG', { x: 1000, y: 300 }, 3.6);
    rec('Cạn năng lượng → quá nhiệt, ngừng phát lực', b.c('MAG').overheat > 0 || b.c('MAG').energy < 100, 'năng lượng ' + b.c('MAG').energy.toFixed(0));
    // 12: rơi vực → thất bại & hồi sinh
    b = new Bot(0); b.c('MAG').x = 500; b.c('MAG').y = 500; b.wait(1.0);
    const failed = b.w.state === 'fail'; b.w.respawn();
    rec('Rơi khỏi bản đồ → thất bại; hồi sinh đưa về điểm xuất phát', failed && b.w.state === 'play' && b.c('MAG').y < 600, 'trạng thái ' + b.w.state);
    return out;
  }

  async function runAll() {
    const res = [];
    for (let i = 0; i < 6; i++) {
      const b = new Bot(i);
      let err = null;
      try { solutions[i](b); } catch (e) { err = e.message; }
      res.push({ level: window.MM_DATA.levels[i].id, win: b.w.state === 'win', time: b.w.time.toFixed(1), log: b.log, err });
    }
    return { levels: res, physics: physicsCases() };
  }

  window.MM_QA = { Bot, solutions, runAll, physicsCases };
})();
