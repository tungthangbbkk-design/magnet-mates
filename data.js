window.MM_DATA = {
  "version": "0.1.0",
  "updated": "2026-12-17",
  "physics": {
    "tile": 40,
    "gravity": 1800,
    "maxFallSpeed": 900,
    "fixedStep": 0.008333,
    "fieldGravityScale": 0.15,
    "charMagSpeedCap": 520,
    "objMagSpeedCap": 380,
    "forceFloorRatio": 0.25,
    "coneHalfAngleDeg": 40,
    "closeRangeAlwaysHit": 50,
    "groundBlockDirY": 0.85,
    "perpDamping": 4,
    "holdDeadZone": 10,
    "charDeadZone": 30,
    "coyoteTime": 0.08,
    "jumpBuffer": 0.1,
    "stepUp": 18,
    "fallKillY": 780
  },
  "characters": {
    "MAG": {
      "id": "CHR_01", "name": "MAG", "pole": "N", "asset": "AST_CHR_01",
      "w": 30, "h": 38, "mass": 1.0,
      "moveSpeed": 240, "groundAccel": 2400, "airAccel": 1400, "jumpVelocity": 620,
      "fieldRange": 220, "fieldForce": 3200,
      "energyMax": 100, "energyDrain": 30, "energyRegen": 40, "regenDelay": 0.3, "overheatTime": 1.2,
      "flipCooldown": 0.3, "castMoveFactor": 0.6
    },
    "NET": {
      "id": "CHR_02", "name": "NET", "pole": "S", "asset": "AST_CHR_02",
      "w": 36, "h": 34, "mass": 1.3,
      "moveSpeed": 200, "groundAccel": 2000, "airAccel": 1200, "jumpVelocity": 520,
      "fieldRange": 320, "fieldForce": 2400,
      "energyMax": 100, "energyDrain": 30, "energyRegen": 40, "regenDelay": 0.3, "overheatTime": 1.2,
      "flipCooldown": 0.3, "castMoveFactor": 0.6
    }
  },
  "types": {
    "crate":      { "id": "OBJ_01", "asset": "AST_MET_01", "name": "Khối sắt từ", "w": 38, "h": 38, "mass": 3, "polarized": true, "friction": 1600 },
    "ball":       { "id": "OBJ_02", "asset": "AST_MET_02", "name": "Quả cầu kim loại", "w": 30, "h": 30, "mass": 1, "polarized": false, "friction": 500 },
    "beam":       { "id": "OBJ_03", "asset": "AST_MET_03", "name": "Thanh kim loại", "w": 300, "h": 16, "mass": 2, "polarized": true, "friction": 1600 },
    "post":       { "id": "OBJ_06", "asset": "AST_MET_04", "name": "Cọc neo sắt", "w": 30, "h": 60, "static": true, "polarized": false },
    "plate":      { "id": "OBJ_04A", "asset": "AST_MEC_01", "name": "Bàn nhấn", "w": 80, "h": 8, "threshold": 1.0 },
    "receptor":   { "id": "OBJ_04B", "asset": "AST_MEC_02", "name": "Lõi cảm ứng từ", "w": 40, "h": 40, "chargeTime": 0.5 },
    "lever":      { "id": "OBJ_04C", "asset": "AST_MEC_03", "name": "Cần gạt", "w": 30, "h": 40, "interactRange": 50 },
    "platform":   { "id": "OBJ_05", "asset": "AST_MEC_04", "name": "Bệ di chuyển", "w": 120, "h": 20, "speed": 80, "pause": 1.5 },
    "door":       { "id": "OBS_02", "asset": "AST_MEC_05", "name": "Cửa từ tính", "w": 40, "h": 120, "speed": 160 },
    "roller":     { "id": "OBS_05", "asset": "AST_OBS_02", "name": "Con lăn điện", "w": 40, "h": 48, "speed": 150 },
    "spikes":     { "id": "OBS_07", "asset": "AST_OBS_03", "name": "Gai điện" },
    "exit":       { "id": "DEV_01", "asset": "AST_MEC_06", "name": "Cổng thoát", "w": 80, "h": 80, "holdTime": 0.3 },
    "checkpoint": { "id": "DEV_02", "asset": "AST_MEC_07", "name": "Cờ kiểm tra", "w": 24, "h": 60 }
  },
  "levels": [
    {
      "id": "LV_01", "name": "LÀM QUEN", "difficulty": 1, "parTime": 45, "cols": 32, "rows": 18,
      "objective": "Đưa Mag và Net vào Cổng thoát.",
      "newMechanic": "Di chuyển, nhảy, đổi nhân vật, LỰC HÚT",
      "intro": { "title": "CƠ CHẾ MỚI: LỰC HÚT", "text": "Mag mang cực Bắc (N, đỏ), Net mang cực Nam (S, xanh). Hai cực KHÁC nhau thì HÚT nhau. Giữ CHUỘT TRÁI và nhắm vào bạn đồng hành để kéo bạn về phía mình.", "keys": ["A/D", "W/Space", "Tab", "Chuột trái"] },
      "solids": [[0,15,11,17],[8,14,11,14],[14,14,17,17],[18,12,31,17]],
      "spikes": [],
      "spawn": { "MAG": [100, 15], "NET": [170, 15] },
      "entities": [
        { "type": "exit", "id": "ex", "col": 28, "onRow": 12 }
      ],
      "hints": [
        { "zone": [0,0,7,17], "text": "A/D hoặc ←/→ để di chuyển • W, Space hoặc ↑ để nhảy • Tab để đổi nhân vật." },
        { "zone": [8,0,13,17], "text": "Nhảy qua hố! Rơi xuống vực là thất bại. Nhấn R bất cứ lúc nào để chơi lại." },
        { "zone": [14,0,17,17], "text": "Tường cao 2 ô: chỉ MAG nhảy lên được (Mag nhảy cao hơn Net). Nhấn Tab để chọn Mag." },
        { "zone": [18,0,31,11], "who": "MAG", "text": "Giữ CHUỘT TRÁI và nhắm vào Net: Bắc (Mag) và Nam (Net) HÚT nhau — kéo Net lên! Thả chuột để Net đáp xuống." },
        { "zone": [18,0,31,11], "who": "NET", "text": "Tuyệt! Đưa cả hai nhân vật vào Cổng thoát ★" }
      ]
    },
    {
      "id": "LV_02", "name": "LỰC ĐẨY", "difficulty": 2, "parTime": 75, "cols": 32, "rows": 18,
      "objective": "Leo bức tường cao 4 ô, vượt vực rộng 5 ô và vào Cổng thoát.",
      "newMechanic": "ĐỔI CỰC và LỰC ĐẨY (bật ngược khỏi bạn đồng hành, đẩy bạn qua vực)",
      "intro": { "title": "CƠ CHẾ MỚI: ĐỔI CỰC & LỰC ĐẨY", "text": "Nhấn Q hoặc CHUỘT PHẢI để đổi cực của nhân vật đang điều khiển. Hai cực GIỐNG nhau thì ĐẨY nhau. Nếu bạn đồng hành đang đứng trên nền ngay bên dưới, lực đẩy sẽ dội ngược và bật bạn lên cao!", "keys": ["Q / Chuột phải", "Chuột trái"] },
      "solids": [[0,15,10,17],[11,11,18,17],[24,12,31,17]],
      "spikes": [],
      "spawn": { "MAG": [100, 15], "NET": [300, 15] },
      "entities": [
        { "type": "exit", "id": "ex", "col": 28, "onRow": 12 }
      ],
      "hints": [
        { "zone": [0,0,10,17], "text": "Tường cao 4 ô! Đổi cực Mag thành Nam (Q). Cho Net đứng sát tường, Mag nhảy lên ngay trên đầu Net rồi giữ CHUỘT TRÁI nhắm xuống Net → bật lên cao." },
        { "zone": [11,0,18,10], "who": "MAG", "text": "Lên rồi! Đổi Mag về cực Bắc (Q) để HÚT Net lên." },
        { "zone": [11,0,18,10], "who": "NET", "text": "Vực rộng 5 ô: cho Net đứng sát mép, Mag đứng phía sau, hai bên CÙNG CỰC rồi ĐẨY Net bay qua. Sau đó Net (tầm xa 320) HÚT Mag sang." },
        { "zone": [24,0,31,11], "text": "Đưa cả hai vào Cổng thoát. Net có tầm lực xa hơn Mag — hãy tận dụng!" }
      ]
    },
    {
      "id": "LV_03", "name": "VẬT THỂ KIM LOẠI", "difficulty": 2, "parTime": 100, "cols": 32, "rows": 18,
      "objective": "Dùng khối sắt làm bậc leo và đẩy thanh kim loại làm cầu qua vực.",
      "newMechanic": "Kéo và đẩy vật kim loại nhiễm từ (khối sắt, thanh kim loại)",
      "intro": { "title": "CƠ CHẾ MỚI: VẬT KIM LOẠI", "text": "Vật có VẠCH MÀU là vật nhiễm từ: vạch đỏ = cực Bắc, vạch xanh = cực Nam. Chúng bị hút hoặc đẩy theo đúng quy tắc cực. Vật nặng (khối sắt) không nhấc lên được, chỉ trượt trên nền.", "keys": ["Chuột trái", "Q / Chuột phải"] },
      "solids": [[0,15,13,17],[3,12,5,12],[14,12,22,17],[28,12,29,17],[30,0,31,17]],
      "spikes": [],
      "spawn": { "MAG": [330, 15], "NET": [60, 15] },
      "entities": [
        { "type": "crate", "id": "c1", "x": 198, "onRow": 12, "pole": "S" },
        { "type": "beam", "id": "b1", "x": 660, "onRow": 12, "pole": "S" },
        { "type": "exit", "id": "ex", "col": 28, "onRow": 12 }
      ],
      "hints": [
        { "zone": [0,0,9,17], "text": "Khối sắt trên kệ mang cực NAM (vạch xanh). Mag (Bắc) đứng dưới chéo bên phải, giữ CHUỘT TRÁI nhắm vào khối để KÉO nó rơi xuống." },
        { "zone": [10,0,13,17], "text": "Đẩy khối sắt sát chân tường để làm bậc leo: đứng bên trái khối, ĐỔI CỰC thành Nam (Q) rồi đẩy. Nhớ đổi lại cực Bắc để kéo Net lên." },
        { "zone": [14,0,22,11], "text": "Thanh kim loại mang cực NAM (vạch xanh). Net (Nam) đứng bên trái thanh và ĐẨY nó trượt qua vực làm cầu. Đẩy chưa tới? Đi theo và đẩy tiếp. Đẩy quá tay? Đổi cực để kéo lại." },
        { "zone": [23,0,29,11], "text": "Đi qua cầu và đưa cả hai vào Cổng thoát!" }
      ]
    },
    {
      "id": "LV_04", "name": "ĐIỂM NEO", "difficulty": 3, "parTime": 90, "cols": 32, "rows": 18,
      "objective": "Mag đã chạy sang bờ bên kia. Đưa Net vượt vực 7 ô rồi cùng leo lên Cổng thoát.",
      "newMechanic": "NEO CHÂN: nhân vật đứng yên tuyệt đối, trở thành điểm neo cho bạn đồng hành",
      "intro": { "title": "CƠ CHẾ MỚI: ĐIỂM NEO", "text": "Nhấn S hoặc ↓ khi đang đứng trên nền để NEO CHÂN (nhấn lại để bỏ neo). Nhân vật đang neo không thể bị lực từ kéo đi. Khi bạn hút một nhân vật đang neo, chính BẠN sẽ bay về phía họ!", "keys": ["S / ↓", "Tab", "Chuột trái"] },
      "solids": [[0,15,10,17],[18,14,31,17],[24,11,31,13]],
      "spikes": [],
      "spawn": { "MAG": [800, 14], "NET": [200, 15] },
      "entities": [
        { "type": "exit", "id": "ex", "col": 29, "onRow": 11 }
      ],
      "hints": [
        { "zone": [0,0,10,17], "who": "NET", "text": "Vực rộng 7 ô. Tầm lực của Mag (220) không tới Net. Chọn Mag (Tab) và nhấn S để NEO CHÂN gần mép vực." },
        { "zone": [18,0,31,17], "who": "MAG", "text": "Mag nhấn S để neo, rồi Tab sang Net: Net giữ CHUỘT TRÁI nhắm vào Mag → Net tự bay sang. (Nếu Mag không neo, Mag sẽ bị kéo ngược lại!)" },
        { "zone": [18,0,23,17], "who": "NET", "text": "Qua rồi! Bỏ neo cho Mag (S). Tường 3 ô phía trước: dùng LỰC ĐẨY bật lên rồi HÚT bạn lên như màn trước." }
      ]
    },
    {
      "id": "LV_05", "name": "CƠ CẤU TỪ", "difficulty": 3, "parTime": 110, "cols": 32, "rows": 18,
      "objective": "Mở hai cánh cửa từ và điều khiển bệ di chuyển qua hố gai điện.",
      "newMechanic": "Lõi cảm ứng từ, bàn nhấn, cửa từ tính, cần gạt, bệ di chuyển, quả cầu kim loại trung tính",
      "intro": { "title": "CƠ CHẾ MỚI: CƠ CẤU TỪ", "text": "LÕI CẢM ỨNG: chiếu lực từ vào lõi 0,5 giây để bật. BÀN NHẤN: cần vật đè lên. CẦN GẠT: đứng cạnh và nhấn E. Vật màu XÁM là sắt trung tính: chỉ bị HÚT, không bị đẩy. Giữ lực hút để mang quả cầu theo mình.", "keys": ["Chuột trái", "E"] },
      "solids": [[0,15,22,17],[30,15,31,17],[10,0,10,11],[4,6,6,6],[12,11,13,11],[20,0,20,11]],
      "spikes": [[23,17,29,17]],
      "spawn": { "MAG": [80, 15], "NET": [150, 15] },
      "entities": [
        { "type": "receptor", "id": "r1", "x": 200, "y": 280, "latch": true },
        { "type": "door", "id": "d1", "col": 10, "row": 12, "powerBy": "r1" },
        { "type": "checkpoint", "id": "k1", "x": 460, "onRow": 15 },
        { "type": "ball", "id": "o1", "x": 492, "onRow": 11 },
        { "type": "plate", "id": "p1", "x": 720, "onRow": 15, "threshold": 1.0 },
        { "type": "door", "id": "d2", "col": 20, "row": 12, "powerBy": "p1" },
        { "type": "checkpoint", "id": "k2", "x": 845, "onRow": 15 },
        { "type": "lever", "id": "l1", "x": 885, "onRow": 15 },
        { "type": "platform", "id": "m1", "x": 920, "y": 600, "toX": 1080, "toY": 600, "powerBy": "l1" },
        { "type": "exit", "id": "ex", "col": 30, "onRow": 15 }
      ],
      "hints": [
        { "zone": [0,0,9,17], "text": "Cửa bị khóa. Lõi cảm ứng từ treo trên cao: nhắm CHUỘT TRÁI vào lõi (Net với tới từ mặt đất, Mag phải nhảy lên) trong 0,5 giây." },
        { "zone": [11,0,19,17], "text": "Bàn nhấn mở cửa CHỈ KHI có vật đè. Kéo quả cầu xám khỏi kệ, giữ lực hút để mang nó tới bàn nhấn rồi thả chuột." },
        { "zone": [21,0,29,17], "text": "Đứng cạnh CẦN GẠT và nhấn E để chạy bệ. Cả hai cùng đứng trên bệ qua hố gai điện." }
      ]
    },
    {
      "id": "LV_06", "name": "THỬ THÁCH TỔNG HỢP", "difficulty": 4, "parTime": 200, "cols": 48, "rows": 18,
      "objective": "Kết hợp mọi kỹ năng: khối sắt, bàn nhấn nặng, ngắt điện con lăn, bật cao, vượt vực bằng cọc neo.",
      "newMechanic": "Con lăn điện di chuyển, bàn nhấn nặng (≥ 2,0), cọc neo sắt cố định",
      "intro": { "title": "THỬ THÁCH TỔNG HỢP", "text": "CON LĂN ĐIỆN chạy qua lại trong hành lang: chạm vào là thất bại — hãy tìm lõi cảm ứng để ngắt điện. BÀN NHẤN NẶNG cần vật từ 2,0 trở lên. CỌC NEO SẮT cố định: hút cọc thì chính bạn bay về phía cọc.", "keys": ["Tất cả kỹ năng"] },
      "solids": [[0,15,6,17],[7,16,8,17],[9,15,25,17],[1,12,3,12],[10,0,10,11],[11,12,19,12],[26,11,29,17],[36,10,47,17]],
      "spikes": [[30,17,35,17]],
      "spawn": { "MAG": [60, 15], "NET": [240, 15] },
      "entities": [
        { "type": "crate", "id": "c1", "x": 120, "onRow": 12, "pole": "N" },
        { "type": "plate", "id": "p1", "x": 280, "onRow": 16, "threshold": 2.0 },
        { "type": "door", "id": "d1", "col": 10, "row": 12, "powerBy": "p1" },
        { "type": "receptor", "id": "r1", "x": 560, "y": 440, "latch": true },
        { "type": "roller", "id": "h1", "x": 480, "onRow": 15, "minX": 440, "maxX": 760, "powerBy": "r1", "invert": true },
        { "type": "checkpoint", "id": "k1", "x": 845, "onRow": 15 },
        { "type": "checkpoint", "id": "k2", "x": 1090, "onRow": 11 },
        { "type": "post", "id": "a1", "x": 1490, "onRow": 10 },
        { "type": "exit", "id": "ex", "col": 45, "onRow": 10 }
      ],
      "hints": [
        { "zone": [0,0,9,17], "text": "Bàn nhấn NẶNG (≥ 2,0) nằm trong khe sàn. Khối sắt cực BẮC trên kệ: Net (Nam) đứng bên trái khe và HÚT nó xuống, rồi Mag (Bắc) ĐẨY nó rơi vào khe. Lõi cảm ứng sau tường ngắt điện con lăn." },
        { "zone": [11,13,19,14], "text": "Hành lang con lăn điện: chỉ đi qua khi con lăn đã bị ngắt điện (lõi cảm ứng sáng xanh)." },
        { "zone": [20,0,25,17], "text": "Tường cao 4 ô: một người đứng dưới, người kia nhảy lên trên đầu, CÙNG CỰC và ĐẨY để bật lên. Sau đó HÚT bạn lên." },
        { "zone": [26,0,35,11], "text": "Vực gai điện 6 ô. Cọc neo sắt bên kia là điểm cố định: Net (tầm 320) đứng sát mép và HÚT cọc để bay sang. Rồi Net HÚT Mag qua — hoặc Mag neo chân để Net kéo mình." },
        { "zone": [36,0,47,9], "text": "Sắp xong! Đưa cả hai vào Cổng thoát." }
      ]
    }
  ]
};
