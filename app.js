'use strict';
/* ─────────────────────────────────────────────────────────────
   오케스트라 랩 · 합동 비서실
   Canvas 2D 가상 오피스 — 상태 · 이동 · 말풍선 · 활동 피드
   외부 라이브러리/폰트/이미지 요청 없이 단독 동작합니다.
   ───────────────────────────────────────────────────────────── */
(function () {

  var W = 1000, H = 640, TAU = Math.PI * 2;
  var CELL = 10, COLS = Math.round(W / CELL), ROWS = Math.round(H / CELL);

  /* ── 오류 표시(문제가 생기면 화면에 그대로 남긴다) ── */
  window.addEventListener('error', function (e) {
    if (e && /ResizeObserver/.test(e.message || '')) { e.preventDefault && e.preventDefault(); return; }
    var d = document.createElement('div');
    d.className = 'boot-err';
    d.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:9999;background:#fff3d6;border:1px solid #e0c27a;' +
      'padding:8px 10px;border-radius:10px;font:12px/1.4 ui-monospace,monospace;max-width:92vw;white-space:pre-wrap';
    d.textContent = 'ERR: ' + (e.message || e.type);
    document.body.appendChild(d);
  });

  /* ═══════════════════════ 팀 ═══════════════════════ */
  /* 7인 체제 (2026-12-09) — muse는 id를 유지하고 표시 이름만 스카우트로 쓴다 */
  var MEMBERS = [
    { id: 'pickle', name: '마에스트로', short: '마에스트로', role: 'COO · 총괄', letter: '피',
      color: '#5fbf6a', color2: '#43a750', dark: '#2a6d37', accent: '#ffd76a' },
    { id: 'atlas', name: '아틀라스', short: '아틀라스', role: 'SV · 실행 허브', letter: '아',
      color: '#4f8ef7', color2: '#3672dc', dark: '#24457e', accent: '#ffd166' },
    { id: 'quill', name: '펜촉', short: '펜촉', role: '작가 · 집필', letter: '펜',
      color: '#efa03c', color2: '#dc8a25', dark: '#8a4d10', accent: '#fff3d6' },
    { id: 'score', name: '스코어', short: '스코어', role: 'QA · 검수', letter: '스',
      color: '#9b7bf0', color2: '#8460e0', dark: '#4a2f8c', accent: '#8fe6c8' },
    { id: 'muse', name: '스카우트', short: '스카우트', role: '1팀장 · 블로그', letter: '카',
      color: '#2fa9a0', color2: '#1f8d85', dark: '#0f5a55', accent: '#ffe08a' },
    { id: 'keyring', name: '키링', short: '키링', role: '2팀장 · 캐러셀', letter: '키',
      color: '#e05c7a', color2: '#c9486a', dark: '#83304a', accent: '#ffdbe4' },
    { id: 'radar', name: '레이더', short: '레이더', role: 'SE · 검색', letter: '레',
      color: '#0e8fa8', color2: '#0b7185', dark: '#064a58', accent: '#22d3ee' }
  ];
  var CARD_NOTE = {
    muse: ' · Gmail·캘린더는 읽기 전용(발송·수정·삭제 금지), 발행 권한 없음',
    keyring: ' · 캐러셀 편집까지, 발행 권한 없음'
  };
  var BY_ID = {};
  MEMBERS.forEach(function (m) { BY_ID[m.id] = m; });

  /* ═══════════════════════ 공간 ═══════════════════════ */
  var ROOMS = {
    office:  { x: 24, y: 22, w: 190, h: 172, name: '마에스트로 총괄실', tint: 'rgba(95,191,106,.10)', line: '#cbe3cd',
               door: { side: 'bottom', x: 119, w: 48 } },
    meeting: { x: 330, y: 22, w: 332, h: 182, name: '오케스트라 회의실', tint: 'rgba(79,142,247,.09)', line: '#d3dff5',
               door: { side: 'bottom', x: 496, w: 64 } },
    studio:  { x: 700, y: 22, w: 276, h: 172, name: '브리핑 스튜디오', tint: 'rgba(239,160,60,.11)', line: '#f0dcc2',
               door: { side: 'bottom', x: 838, w: 56 } },
    cafe:    { x: 24, y: 452, w: 226, h: 160, name: '셀프카페', tint: 'rgba(198,138,88,.12)', line: '#ecd7c2',
               door: { side: 'top', x: 215, w: 48 } },
    lounge:  { x: 756, y: 452, w: 220, h: 160, name: '휴게 · 놀이공간', tint: 'rgba(155,123,240,.10)', line: '#e2d9f8',
               door: { side: 'top', x: 866, w: 56 } }
  };

  var SPOTS = {
    work: {
      pickle: { x: 120, y: 116, zone: 'office' },
      atlas:  { x: 185, y: 326, zone: 'desk' },
      quill:  { x: 315, y: 326, zone: 'desk' },
      score:  { x: 445, y: 326, zone: 'desk' },
      muse:   { x: 575, y: 326, zone: 'desk' },
      keyring: { x: 705, y: 326, zone: 'desk' },
      radar:  { x: 835, y: 326, zone: 'desk' }
    },
    meeting: {
      pickle: { x: 412, y: 86,  zone: 'meeting' },
      keyring: { x: 496, y: 86, zone: 'meeting' },
      atlas:  { x: 580, y: 86,  zone: 'meeting' },
      quill:  { x: 580, y: 190, zone: 'meeting' },
      score:  { x: 412, y: 190, zone: 'meeting' },
      muse:   { x: 634, y: 146, zone: 'meeting' },
      radar:  { x: 366, y: 146, zone: 'meeting' }
    },
    cafe: {
      pickle: { x: 40,  y: 530, zone: 'cafe' },
      atlas:  { x: 71,  y: 530, zone: 'cafe' },
      quill:  { x: 102, y: 530, zone: 'cafe' },
      score:  { x: 133, y: 530, zone: 'cafe' },
      muse:   { x: 164, y: 530, zone: 'cafe' },
      keyring: { x: 195, y: 530, zone: 'cafe' },
      radar:  { x: 226, y: 530, zone: 'cafe' }
    },
    studio: {
      pickle: { x: 776, y: 110, zone: 'studio' },
      atlas:  { x: 830, y: 110, zone: 'studio' },
      quill:  { x: 884, y: 110, zone: 'studio' },
      score:  { x: 742, y: 186, zone: 'studio' },
      muse:   { x: 822, y: 186, zone: 'studio' },
      keyring: { x: 878, y: 186, zone: 'studio' },
      radar:  { x: 940, y: 172, zone: 'studio' }
    },
    lounge: {
      pickle: { x: 790, y: 600, zone: 'lounge' },
      atlas:  { x: 848, y: 600, zone: 'lounge' },
      quill:  { x: 906, y: 600, zone: 'lounge' },
      score:  { x: 786, y: 526, zone: 'lounge' },
      keyring: { x: 830, y: 520, zone: 'lounge' },
      muse:   { x: 952, y: 596, zone: 'lounge' },
      radar:  { x: 884, y: 520, zone: 'lounge' }
    }
  };

  /* ═══════════════════════ 충돌 · 길찾기 ═══════════════════════ */
  var SOLIDS = [];
  function block(x, y, w, h) { SOLIDS.push({ x: x, y: y, w: w, h: h }); }

  function wallBlocks(r) {
    var t = 6, d = r.door;
    if (d.side === 'bottom') {
      block(r.x - 3, r.y - 3, r.w + 6, t);
      block(r.x - 3, r.y + r.h - 3, d.x - d.w / 2 - (r.x - 3), t);
      block(d.x + d.w / 2, r.y + r.h - 3, r.x + r.w + 3 - (d.x + d.w / 2), t);
    } else {
      block(r.x - 3, r.y + r.h - 3, r.w + 6, t);
      block(r.x - 3, r.y - 3, d.x - d.w / 2 - (r.x - 3), t);
      block(d.x + d.w / 2, r.y - 3, r.x + r.w + 3 - (d.x + d.w / 2), t);
    }
    block(r.x - 3, r.y - 3, t, r.h + 6);
    block(r.x + r.w - 3, r.y - 3, t, r.h + 6);
  }

  /* 가구·벽 — 그림과 같은 좌표를 쓴다 */
  function defineSolids() {
    SOLIDS.length = 0;
    block(-30, -30, W + 60, 26);
    block(-30, H - 14, W + 60, 40);
    block(-30, -30, 26, H + 60);
    block(W - 14, -30, 40, H + 60);

    Object.keys(ROOMS).forEach(function (k) { wallBlocks(ROOMS[k]); });

    block(44, 128, 130, 36);        // 총괄실 책상 (오른쪽에 다닐 길을 남긴다)
    block(190, 52, 22, 22);         // 화분
    block(404, 106, 184, 68);       // 회의 테이블
    block(748, 124, 168, 34);       // 스튜디오 책상 (앞뒤로 다닐 틈을 남긴다)
    block(130, 330, 110, 70);       // 오픈 데스크 1 (아틀라스)
    block(260, 330, 110, 70);       // 오픈 데스크 2 (펜촉)
    block(390, 330, 110, 70);       // 오픈 데스크 3 (스코어)
    block(520, 330, 110, 70);       // 오픈 데스크 4 (스카우트)
    block(650, 330, 110, 70);       // 오픈 데스크 5 (키링)
    block(780, 330, 110, 70);       // 오픈 데스크 6 (레이더)
    block(40, 476, 150, 32);        // 카페 카운터 (오른쪽에 통로를 남긴다)
    block(204, 552, 34, 46);        // 냉장고
    block(786, 538, 140, 42);       // 소파
    block(874, 250, 74, 52);        // 복합기
    block(44, 236, 28, 34);         // 정수기
    block(44, 396, 30, 30);         // 화분
    block(920, 392, 30, 30);        // 화분
    block(292, 238, 26, 26);        // 회의실 옆 화분
    block(456, 566, 88, 26);        // 러그 위 탁자
  }

  var blockedGrid = null;
  var INF = 9;

  function buildGrid() {
    blockedGrid = new Uint8Array(COLS * ROWS);
    for (var s = 0; s < SOLIDS.length; s++) {
      var r = SOLIDS[s];
      var x0 = r.x - INF, y0 = r.y - INF, x1 = r.x + r.w + INF, y1 = r.y + r.h + INF;
      var gy0 = Math.max(0, Math.floor(y0 / CELL)), gy1 = Math.min(ROWS - 1, Math.ceil(y1 / CELL));
      var gx0 = Math.max(0, Math.floor(x0 / CELL)), gx1 = Math.min(COLS - 1, Math.ceil(x1 / CELL));
      for (var gy = gy0; gy <= gy1; gy++) {
        var cy = gy * CELL + CELL / 2;
        if (cy < y0 || cy > y1) continue;
        for (var gx = gx0; gx <= gx1; gx++) {
          var cx = gx * CELL + CELL / 2;
          if (cx >= x0 && cx <= x1) blockedGrid[gy * COLS + gx] = 1;
        }
      }
    }
  }

  function isBlocked(x, y) {
    var gx = Math.floor(x / CELL), gy = Math.floor(y / CELL);
    if (gx < 0 || gy < 0 || gx >= COLS || gy >= ROWS) return true;
    return blockedGrid[gy * COLS + gx] === 1;
  }

  function nearestFree(x, y) {
    var gx = Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL)));
    var gy = Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL)));
    if (!blockedGrid[gy * COLS + gx]) return gy * COLS + gx;
    for (var r = 1; r <= 9; r++) {
      for (var dy = -r; dy <= r; dy++) {
        for (var dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          var nx = gx + dx, ny = gy + dy;
          if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
          if (!blockedGrid[ny * COLS + nx]) return ny * COLS + nx;
        }
      }
    }
    return gy * COLS + gx;
  }

  function Heap() { this.a = []; }
  Heap.prototype.push = function (node, f) {
    var a = this.a;
    a.push({ n: node, f: f });
    var i = a.length - 1;
    while (i > 0) {
      var p = (i - 1) >> 1;
      if (a[p].f <= a[i].f) break;
      var t = a[p]; a[p] = a[i]; a[i] = t; i = p;
    }
  };
  Heap.prototype.pop = function () {
    var a = this.a;
    if (!a.length) return null;
    var top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last;
      var i = 0;
      for (;;) {
        var l = i * 2 + 1, r = l + 1, m = i;
        if (l < a.length && a[l].f < a[m].f) m = l;
        if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === i) break;
        var t = a[m]; a[m] = a[i]; a[i] = t; i = m;
      }
    }
    return top;
  };
  Heap.prototype.size = function () { return this.a.length; };

  function astar(start, goal) {
    var N = COLS * ROWS;
    var gScore = new Float32Array(N);
    var fScore = new Float32Array(N);
    var came = new Int32Array(N);
    var closed = new Uint8Array(N);
    var openset = new Uint8Array(N);
    for (var i = 0; i < N; i++) { gScore[i] = Infinity; came[i] = -1; }
    var hx = goal % COLS, hy = Math.floor(goal / COLS);
    function h(n) { var x = n % COLS, y = Math.floor(n / COLS); return Math.abs(x - hx) + Math.abs(y - hy); }
    var heap = new Heap();
    gScore[start] = 0; fScore[start] = h(start);
    heap.push(start, fScore[start]);
    openset[start] = 1;
    var guard = 0;
    while (heap.size() && guard++ < 8000) {
      var cur = heap.pop().n;
      if (cur === goal) break;
      if (closed[cur]) continue;
      closed[cur] = 1;
      var cx = cur % COLS, cy = (cur - cx) / COLS;
      for (var k = 0; k < 4; k++) {
        var nx = cx + (k === 0 ? 1 : k === 1 ? -1 : 0);
        var ny = cy + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        var nb = ny * COLS + nx;
        if (blockedGrid[nb] || closed[nb]) continue;
        var ng = gScore[cur] + 1;
        if (ng < gScore[nb]) {
          came[nb] = cur; gScore[nb] = ng; fScore[nb] = ng + h(nb);
          heap.push(nb, fScore[nb]);
        }
      }
    }
    if (came[goal] === -1 && start !== goal) return null;
    var path = [goal], p = goal;
    while (p !== start) {
      p = came[p];
      if (p < 0) return null;
      path.push(p);
    }
    return path.reverse();
  }

  function lineFree(x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var steps = Math.max(1, Math.ceil(dist / 6));
    for (var i = 1; i < steps; i++) {
      var t = i / steps;
      if (isBlocked(x0 + dx * t, y0 + dy * t)) return false;
    }
    return true;
  }

  function findPath(sx, sy, tx, ty) {
    var sIdx = nearestFree(sx, sy), gIdx = nearestFree(tx, ty);
    var raw = astar(sIdx, gIdx);
    var pts = [];
    if (raw) {
      for (var i = 0; i < raw.length; i++) {
        var gx = raw[i] % COLS, gy = (raw[i] - gx) / COLS;
        pts.push({ x: gx * CELL + CELL / 2, y: gy * CELL + CELL / 2 });
      }
    } else {
      pts.push({ x: tx, y: ty });
    }
    pts.push({ x: tx, y: ty });

    /* 시작점에서 보이는 점만 남겨 경로를 부드럽게 */
    var out = [];
    var cx = sx, cy = sy, i2 = 0;
    while (i2 < pts.length) {
      var far = i2;
      for (var j = pts.length - 1; j >= i2; j--) {
        if (lineFree(cx, cy, pts[j].x, pts[j].y)) { far = j; break; }
      }
      out.push(pts[far]);
      cx = pts[far].x; cy = pts[far].y;
      i2 = far + 1;
    }
    return out;
  }

  /* ═══════════════════════ 캔버스 / 배경 ═══════════════════════ */
  var canvas = document.getElementById('office');
  var ctx = canvas.getContext('2d');
  var stage = document.getElementById('stage');
  var floorCv = document.createElement('canvas');
  var scale = 1, dpr = 1;

  function rr(g, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function fillRR(g, x, y, w, h, r, fill) { rr(g, x, y, w, h, r); g.fillStyle = fill; g.fill(); }
  function strokeRR(g, x, y, w, h, r, stroke, lw) {
    rr(g, x, y, w, h, r); g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke();
  }
  function softBox(g, x, y, w, h, r) { g.fillStyle = 'rgba(94,74,44,.10)'; fillRR(g, x + 1, y + 5, w, h, r); }

  function label(g, x, y, text, bg, fg) {
    g.font = '800 11.5px "Noto Sans KR", system-ui, sans-serif';
    var w = g.measureText(text).width + 18;
    fillRR(g, x, y, w, 19, 9.5, bg || 'rgba(255,255,255,.97)');
    strokeRR(g, x + .5, y + .5, w - 1, 18, 9.5, 'rgba(138,118,88,.30)', 1);
    g.fillStyle = fg || '#4a4437';
    g.textBaseline = 'middle';
    g.fillText(text, x + 9, y + 10);
  }

  function desk(g, x, y, w, h) {
    softBox(g, x, y, w, h, 9);
    fillRR(g, x, y, w, h, 9, '#d8b98c');
    fillRR(g, x + 2, y + 2, w - 4, h - 7, 8, '#f1dcb8');
    g.strokeStyle = 'rgba(150,116,72,.32)'; g.lineWidth = 1;
    strokeRR(g, x + .5, y + .5, w - 1, h - 1, 9);
  }

  function monitor(g, x, y, w, h, accent) {
    fillRR(g, x + 3, y + 3, w, h, 3, 'rgba(40,44,52,.14)');
    fillRR(g, x, y, w, h, 3, '#cfd6df');
    fillRR(g, x + 2, y + 2, w - 4, h - 4, 2, '#20262f');
    g.save();
    g.beginPath(); rr(g, x + 2, y + 2, w - 4, h - 4, 2); g.clip();
    var grd = g.createLinearGradient(x, y, x + w, y + h);
    grd.addColorStop(0, 'rgba(255,255,255,.10)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(x, y, w, h);
    g.fillStyle = accent; g.globalAlpha = .85;
    var n = Math.max(3, Math.floor((w - 10) / 5));
    for (var i = 0; i < n; i++) {
      var bh = 3 + ((i * 7 + Math.floor(w)) % (h - 10));
      g.fillRect(x + 5 + i * 5, y + h - 5 - bh, 2.4, bh);
    }
    g.restore();
  }

  function mug(g, x, y, s, c) {
    fillRR(g, x, y, 6 * s, 5.5 * s, 1.6 * s, c || '#ffffff');
    g.strokeStyle = c || '#ffffff'; g.lineWidth = 1.4 * s;
    g.beginPath(); g.arc(x + 6 * s, y + 2.8 * s, 1.9 * s, -Math.PI / 2, Math.PI / 2); g.stroke();
  }

  function plant(g, x, y, s) {
    softBox(g, x - 12 * s, y - 4 * s, 24 * s, 18 * s, 6);
    fillRR(g, x - 9 * s, y - 8 * s, 18 * s, 14 * s, 4, '#d99a6c');
    fillRR(g, x - 9 * s, y - 9 * s, 18 * s, 4 * s, 2, '#c8875b');
    var leaves = [[0, -26, 9], [-8, -20, 7.5], [8, -20, 7.5], [-4, -30, 6], [5, -30, 6]];
    for (var i = 0; i < leaves.length; i++) {
      g.fillStyle = i % 2 ? '#5aa864' : '#6fbf76';
      g.beginPath();
      g.ellipse(x + leaves[i][0] * s, y - 8 * s + leaves[i][1] * s * .55, leaves[i][2] * s * .62, leaves[i][2] * s, 0.5 * (i % 2 ? 1 : -1), 0, TAU);
      g.fill();
    }
    g.strokeStyle = '#4b8a52'; g.lineWidth = 1.6 * s;
    g.beginPath(); g.moveTo(x, y - 8 * s); g.lineTo(x, y - 22 * s); g.stroke();
  }

  function chair(g, x, y) {
    g.fillStyle = 'rgba(94,74,44,.10)';
    g.beginPath(); g.ellipse(x + 1, y + 3, 13, 8, 0, 0, TAU); g.fill();
    fillRR(g, x - 12, y - 9, 24, 15, 6, '#b9c3cd');
    fillRR(g, x - 9, y - 7, 18, 9, 4, '#ccd5de');
  }

  function buildFloor() {
    var s = scale * dpr;
    floorCv.width = Math.max(1, Math.round(W * s));
    floorCv.height = Math.max(1, Math.round(H * s));
    var g = floorCv.getContext('2d');
    g.setTransform(s, 0, 0, s, 0, 0);
    g.clearRect(0, 0, W, H);

    /* 바닥 */
    var bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#fbf7ee');
    bg.addColorStop(1, '#f2e9d9');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    g.strokeStyle = 'rgba(163,144,112,.12)'; g.lineWidth = 1;
    for (var x = 0; x <= W; x += 40) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, H); g.stroke(); }
    for (var y = 0; y <= H; y += 40) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke(); }

    /* 방(바닥 색) */
    Object.keys(ROOMS).forEach(function (k) {
      var r = ROOMS[k];
      fillRR(g, r.x, r.y, r.w, r.h, 14, r.tint);
      strokeRR(g, r.x, r.y, r.w, r.h, 14, 'rgba(255,255,255,.55)', 6);
    });

    /* 가운데 러그 */
    fillRR(g, 296, 466, 408, 138, 26, 'rgba(232,222,203,.55)');
    strokeRR(g, 306, 475, 388, 120, 22, 'rgba(196,180,152,.45)', 1.5);
    g.save();
    g.globalAlpha = .5;
    g.font = '800 26px "Noto Sans KR", system-ui, sans-serif';
    g.fillStyle = '#b8a888';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('ORCHESTRA  LAB', 500, 524);
    g.font = '700 10px "Noto Sans KR", system-ui, sans-serif';
    g.fillStyle = '#bcac8c';
    g.fillText('·  놀이 · 회의 · 커피 · 검수  ·', 500, 550);
    g.restore();

    /* 러그 위 낮은 탁자 */
    g.fillStyle = 'rgba(94,74,44,.10)';
    g.beginPath(); g.ellipse(500, 585, 46, 16, 0, 0, TAU); g.fill();
    fillRR(g, 456, 566, 88, 26, 10, '#dcc3a0');
    fillRR(g, 460, 569, 80, 20, 8, '#efdfc4');
    mug(g, 476, 574, .9, '#fffdf7');
    mug(g, 508, 578, .9, '#fffdf7');
    fillRR(g, 494, 572, 18, 12, 2, '#c9d9b8');
    plant(g, 300, 250, .8);

    /* ── 총괄실 ── */
    (function () {
      var r = ROOMS.office;
      desk(g, 44, 128, 130, 36);
      monitor(g, 56, 132, 34, 26, '#5fbf6a');
      fillRR(g, 100, 156, 40, 8, 3, '#cfd6df');
      fillRR(g, 138, 132, 30, 20, 2, '#fffaf0');
      g.strokeStyle = '#dbcdb2'; g.strokeRect(138.5, 132.5, 29, 19);
      mug(g, 94, 132, 1, '#f6f1e7');
      plant(g, 200, 74, .85);
      /* 벽시계 */
      g.fillStyle = '#fff'; g.beginPath(); g.arc(62, 50, 11, 0, TAU); g.fill();
      g.strokeStyle = '#c9bda6'; g.lineWidth = 2; g.stroke();
      g.strokeStyle = '#8d8272'; g.lineWidth = 1.6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(62, 50); g.lineTo(62, 44); g.moveTo(62, 50); g.lineTo(66, 52); g.stroke();
      /* 지휘봉 */
      g.strokeStyle = '#c8a86e'; g.lineWidth = 2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(38, 96); g.lineTo(72, 108); g.stroke();
      fillRR(g, 30, 110, 22, 12, 3, '#e7d6b6');
      g.fillStyle = '#b9a987'; g.font = '700 7px "Noto Sans KR", sans-serif'; g.textBaseline = 'middle';
      g.fillText('DECK', 33, 116);
      label(g, r.x + 12, r.y + 10, '마에스트로 총괄실');
    })();

    /* ── 회의실 ── */
    (function () {
      var r = ROOMS.meeting;
      /* 화이트보드 */
      fillRR(g, 342, 30, 118, 26, 4, '#ffffff');
      strokeRR(g, 342, 30, 118, 26, 4, '#d9d2c3', 1.5);
      g.strokeStyle = '#7f96b8'; g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(348, 47); g.lineTo(366, 39); g.lineTo(384, 45); g.stroke();
      g.strokeStyle = '#c58b6c';
      g.beginPath(); g.moveTo(392, 40); g.lineTo(412, 48); g.moveTo(400, 37); g.lineTo(405, 48); g.stroke();
      g.fillStyle = '#9fb2c9';
      for (var i = 0; i < 3; i++) g.fillRect(420 + i * 9, 40, 6, 6);
      g.strokeStyle = '#c8bda8'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(346, 56); g.lineTo(456, 56); g.stroke();
      /* 우측 벽면 안건 프레임 */
      fillRR(g, 596, 30, 52, 26, 4, '#f4f2ec');
      strokeRR(g, 596, 30, 52, 26, 4, '#dfd8c8', 1.4);
      g.fillStyle = '#a9a08d'; g.font = '700 7.5px "Noto Sans KR", sans-serif';
      g.textBaseline = 'middle'; g.fillText('AGENDA', 604, 43);

      /* 테이블 */
      g.fillStyle = 'rgba(94,74,44,.12)';
      g.beginPath(); g.ellipse(497, 145, 94, 36, 0, 0, TAU); g.fill();
      fillRR(g, 404, 106, 184, 68, 26, '#dcc3a0');
      fillRR(g, 408, 110, 176, 60, 22, '#f0e0c6');
      g.strokeStyle = 'rgba(160,132,94,.35)'; g.lineWidth = 1;
      rr(g, 404.5, 106.5, 183, 67, 26); g.stroke();

      /* 회의 소품 */
      fillRR(g, 424, 120, 34, 22, 2, '#e7ecf3');          /* 노트북 */
      fillRR(g, 427, 123, 28, 16, 1.5, '#39424f');
      fillRR(g, 480, 146, 52, 22, 2, '#fffdf7');          /* 서류 */
      g.strokeStyle = '#e2d9c6';
      for (var i = 1; i < 3; i++) { g.beginPath(); g.moveTo(484, 146 + i * 6); g.lineTo(528, 146 + i * 6); g.stroke(); }
      mug(g, 560, 116, 1, '#f0e0c6');
      mug(g, 440, 112, .9, '#efe0c8');
      plant(g, 496, 122, .55);

      chair(g, 412, 86); chair(g, 496, 86); chair(g, 580, 86); chair(g, 580, 190); chair(g, 412, 190); chair(g, 634, 146); chair(g, 366, 146);
      label(g, r.x + 12, r.y + 64, '오케스트라 회의실');
    })();

    /* ── 브리핑 스튜디오 ── */
    (function () {
      var r = ROOMS.studio;
      desk(g, 748, 124, 168, 34);
      monitor(g, 866, 130, 34, 24, '#efa03c');
      fillRR(g, 800, 146, 44, 8, 3, '#cfd6df');
      /* 마이크 */
      g.strokeStyle = '#8a929c'; g.lineWidth = 2.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(760, 152); g.lineTo(760, 120); g.lineTo(776, 112); g.stroke();
      g.fillStyle = '#4b5563'; g.beginPath(); g.arc(778, 111, 5.5, 0, TAU); g.fill();
      g.fillStyle = '#2f3742'; g.beginPath(); g.arc(778, 111, 2.4, 0, TAU); g.fill();
      /* 신문 더미 */
      fillRR(g, 700, 150, 40, 26, 3, '#f7f4ec');
      g.strokeStyle = '#ddd4c2'; g.strokeRect(700.5, 150.5, 39, 25);
      g.fillStyle = '#b9b0a0';
      for (var i = 0; i < 4; i++) g.fillRect(704, 156 + i * 4, 32, 1.6);
      fillRR(g, 706, 144, 40, 26, 3, '#fffdf7');
      g.strokeRect(706.5, 144.5, 39, 25);
      g.fillStyle = '#cfc6b4';
      for (var j = 0; j < 4; j++) g.fillRect(710, 150 + j * 4, 32, 1.6);
      /* ON AIR 사인 */
      fillRR(g, 704, 96, 62, 20, 6, '#f4e6d2');
      strokeRR(g, 704, 96, 62, 20, 6, '#e2cdb0', 1.5);
      g.fillStyle = '#c0553d'; g.font = '800 9px "Noto Sans KR", sans-serif'; g.textBaseline = 'middle';
      g.fillText('● ON AIR', 713, 106);
      /* 흡음재 */
      g.fillStyle = 'rgba(163,183,208,.30)';
      for (var a = 0; a < 3; a++) for (var b = 0; b < 8; b++) {
        g.fillRect(820 + b * 16, 74 + a * 12, 12, 8);
      }
      label(g, r.x + 12, r.y + 10, '브리핑 스튜디오');
    })();

    /* ── 오픈 작업실 데스크 6개 ── */
    var desks = [
      { x: 130, cx: 185, color: '#4f8ef7', who: '아틀라스' },
      { x: 260, cx: 315, color: '#efa03c', who: '펜촉' },
      { x: 390, cx: 445, color: '#9b7bf0', who: '스코어' },
      { x: 520, cx: 575, color: '#2fa9a0', who: '스카우트' },
      { x: 650, cx: 705, color: '#e05c7a', who: '키링' },
      { x: 780, cx: 835, color: '#0e8fa8', who: '레이더' }
    ];
    desks.forEach(function (d) {
      desk(g, d.x, 330, 110, 70);
      chair(g, d.cx, 412);
      monitor(g, d.x + 14, 340, 36, 27, d.color);
      fillRR(g, d.x + 56, 373, 40, 8, 3, '#cfd6df');
      mug(g, d.x + 94, 384, 1, '#f6f1e7');
      fillRR(g, d.x + 70, 344, 26, 22, 2, '#fffdf7');
      g.strokeStyle = '#e0d6c2'; g.lineWidth = 1;
      for (var i = 1; i < 4; i++) { g.beginPath(); g.moveTo(d.x + 73, 344 + i * 5); g.lineTo(d.x + 93, 344 + i * 5); g.stroke(); }
      g.fillStyle = d.color; g.globalAlpha = .85;
      fillRR(g, d.x + 44, 388, 26, 5, 2.5, d.color);
      g.globalAlpha = 1;
    });

    /* 복합기 · 정수기 · 화분 */
    softBox(g, 874, 250, 74, 52, 8);
    fillRR(g, 874, 250, 74, 52, 8, '#dfe4ea');
    fillRR(g, 880, 256, 62, 14, 3, '#eef2f6');
    fillRR(g, 880, 276, 40, 18, 3, '#cfd6df');
    g.fillStyle = '#8fd0a0'; g.beginPath(); g.arc(930, 284, 3, 0, TAU); g.fill();
    g.fillStyle = '#a9b3bf'; g.font = '700 7px "Noto Sans KR", sans-serif'; g.textBaseline = 'middle';
    g.fillText('PRINT', 882, 263);

    fillRR(g, 44, 236, 28, 34, 4, '#e6eef2');
    fillRR(g, 47, 239, 22, 12, 3, '#bfe0ef');
    g.fillStyle = '#9fbccb'; g.fillRect(50, 256, 16, 10);
    plant(g, 58, 420, .9);
    plant(g, 934, 420, .8);

    /* ── 셀프카페 ── */
    (function () {
      var r = ROOMS.cafe;
      softBox(g, 40, 476, 150, 32, 8);
      fillRR(g, 40, 476, 150, 32, 8, '#cfa87c');
      fillRR(g, 40, 474, 150, 10, 5, '#e3c49c');
      /* 커피머신 */
      fillRR(g, 54, 452, 46, 26, 4, '#3f474f');
      fillRR(g, 58, 456, 38, 9, 2, '#2c333a');
      fillRR(g, 66, 468, 22, 8, 1.5, '#c8cdd3');
      g.fillStyle = '#e0603f'; g.beginPath(); g.arc(92, 458, 1.8, 0, TAU); g.fill();
      /* 컵 */
      for (var i = 0; i < 4; i++) mug(g, 118 + i * 14, 464, 1, '#fffdf7');
      /* 스낵 */
      fillRR(g, 166, 460, 22, 18, 3, '#f0dcc2');
      g.fillStyle = '#c98a5a'; g.beginPath(); g.arc(173, 466, 3, 0, TAU); g.fill();
      g.fillStyle = '#8fae6f'; g.beginPath(); g.arc(181, 467, 3, 0, TAU); g.fill();
      /* 냉장고 */
      fillRR(g, 204, 552, 34, 46, 4, '#e8eef1');
      g.strokeStyle = '#cfd8dc'; g.strokeRect(204.5, 552.5, 33, 45);
      g.beginPath(); g.moveTo(204, 573); g.lineTo(238, 573); g.stroke();
      fillRR(g, 208, 560, 4, 9, 2, '#b3bdc3');
      /* 테이블 */
      g.fillStyle = 'rgba(94,74,44,.12)';
      g.beginPath(); g.arc(120, 574, 24, 0, TAU); g.fill();
      g.fillStyle = '#e8d3b2'; g.beginPath(); g.arc(120, 570, 22, 0, TAU); g.fill();
      g.fillStyle = '#f3e4cb'; g.beginPath(); g.arc(120, 570, 18, 0, TAU); g.fill();
      mug(g, 110, 564, .9, '#fffdf7'); mug(g, 126, 572, .9, '#fffdf7');
      g.fillStyle = '#cbb089';
      g.beginPath(); g.arc(78, 570, 8, 0, TAU); g.fill();
      g.beginPath(); g.arc(162, 570, 8, 0, TAU); g.fill();
      /* 메뉴 보드 */
      fillRR(g, 30, 512, 8, 34, 3, '#d8c8ae');
      label(g, r.x + 12, r.y + 10, '셀프카페');
    })();

    /* ── 휴게 · 놀이공간 ── */
    (function () {
      var r = ROOMS.lounge;
      /* 소파 */
      softBox(g, 786, 538, 140, 42, 12);
      fillRR(g, 786, 538, 140, 42, 12, '#a9b8cc');
      fillRR(g, 790, 542, 132, 20, 9, '#c2cee0');
      fillRR(g, 794, 548, 58, 16, 7, '#d3dceb');
      fillRR(g, 858, 548, 58, 16, 7, '#d3dceb');
      /* 빈백 */
      g.fillStyle = 'rgba(94,74,44,.10)'; g.beginPath(); g.arc(938, 578, 21, 0, TAU); g.fill();
      g.fillStyle = '#dfb7c8'; g.beginPath(); g.arc(936, 574, 20, 0, TAU); g.fill();
      g.fillStyle = '#e9c9d6'; g.beginPath(); g.arc(932, 568, 12, 0, TAU); g.fill();
      /* 할로우 나이트 포스터 */
      fillRR(g, 846, 470, 86, 54, 4, '#1e2740');
      g.strokeStyle = '#3b4a6b'; g.lineWidth = 2; strokeRR(g, 848, 472, 82, 50, 3);
      g.fillStyle = '#f2f5fb';
      g.beginPath();
      g.moveTo(889, 486); g.quadraticCurveTo(878, 484, 874, 470);
      g.quadraticCurveTo(884, 478, 889, 480);
      g.quadraticCurveTo(894, 478, 904, 470);
      g.quadraticCurveTo(900, 484, 889, 486);
      g.fill();
      g.beginPath(); g.ellipse(889, 494, 10, 11, 0, 0, TAU); g.fill();
      g.fillStyle = '#1e2740';
      g.beginPath(); g.ellipse(885, 492, 1.7, 3, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(893, 492, 1.7, 3, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(242,245,251,.75)'; g.font = '700 6.5px "Noto Sans KR", sans-serif';
      g.textBaseline = 'middle'; g.fillText('HOLLOW KNIGHT', 856, 516);
      /* 작은 탁자 */
      g.fillStyle = 'rgba(94,74,44,.10)'; g.beginPath(); g.arc(790, 552, 14, 0, TAU); g.fill();
      g.fillStyle = '#e6d0ac'; g.beginPath(); g.arc(789, 549, 13, 0, TAU); g.fill();
      mug(g, 782, 544, .85, '#fffdf7');
      /* 보드게임 */
      fillRR(g, 770, 588, 26, 16, 2, '#d6c39d');
      g.fillStyle = '#8fb07a'; g.fillRect(774, 592, 8, 8);
      g.fillStyle = '#c96a5a'; g.fillRect(784, 592, 8, 8);
      label(g, r.x + 12, r.y + 10, '휴게 · 놀이공간');
    })();

    /* ── 오픈 작업실 라벨 ── */
    label(g, 44, 300, '오픈 작업실');
  }

  /* ═══════════════════════ 캐릭터 ═══════════════════════ */
  function drawCharacter(g, c, t) {
    var moving = c.path.length > 0;
    var bob = moving ? Math.abs(Math.sin(c.phase)) * 2.1 : Math.sin(t * 1.5 + c.seed) * 0.8;
    var swing = moving ? Math.sin(c.phase) * 1.8 : 0;
    var blink = (((t + c.seed * 3) % 4.6) < 0.14);
    var face = c.face || 'down';
    var ex = face === 'left' ? -2.4 : face === 'right' ? 2.4 : 0;
    var col = c.m.color, col2 = c.m.color2, dark = c.m.dark;

    g.save();
    g.translate(c.pos.x, c.pos.y);

    /* 그림자 */
    g.fillStyle = 'rgba(72,58,36,.15)';
    g.beginPath(); g.ellipse(0, -1, 15, 5.2, 0, 0, TAU); g.fill();

    if (c.hover) {
      g.strokeStyle = 'rgba(95,191,106,.55)';
      g.lineWidth = 2; g.setLineDash([4, 3]);
      g.beginPath(); g.ellipse(0, -1, 19, 7.5, 0, 0, TAU); g.stroke();
      g.setLineDash([]);
    }

    g.translate(swing * 0.5, -bob);

    /* 다리 */
    var step = moving ? Math.sin(c.phase) * 2.4 : 0;
    fillRR(g, -8 + step * .7, -11, 7, 12, 3.2, dark);
    fillRR(g, 1 - step * .7, -11, 7, 12, 3.2, dark);

    /* 팔 */
    g.strokeStyle = col2; g.lineWidth = 4.6; g.lineCap = 'round';
    var armL = [-12, -30], armR = [12, -30];
    if (c.state === 'work') { armL = [-11, -24]; armR = [11, -24]; }
    else if (c.state === 'cafe') { armR = [13, -34]; }
    else if (c.state === 'meeting') { armL = [-12, -26]; armR = [12, -26]; }
    else if (c.state === 'studio') { armL = [-11, -26]; armR = [12, -27]; }
    else if (moving) { armL = [-13 + step * .5, -24]; armR = [13 - step * .5, -24]; }

    g.beginPath(); g.moveTo(-11, -34); g.lineTo(armL[0], armL[1]); g.stroke();
    g.beginPath(); g.moveTo(11, -34); g.lineTo(armR[0], armR[1]); g.stroke();

    /* 몸통 */
    var grd = g.createLinearGradient(0, -40, 0, -8);
    grd.addColorStop(0, col);
    grd.addColorStop(1, col2);
    g.fillStyle = grd;
    fillRR(g, -14, -40, 28, 31, 11);
    g.fillStyle = 'rgba(255,255,255,.14)';
    fillRR(g, -10, -37, 20, 8, 4);

    /* 가슴 배지 */
    if (c.m.id === 'atlas') {
      g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.arc(0, -25, 5.4, 0, TAU); g.fill();
      g.strokeStyle = col2; g.lineWidth = 1;
      g.beginPath(); g.arc(0, -25, 5.4, 0, TAU); g.stroke();
      g.beginPath(); g.ellipse(0, -25, 2.4, 5.4, 0, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(-5.4, -25); g.lineTo(5.4, -25); g.stroke();
    } else if (c.m.id === 'score') {
      g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.arc(0, -25, 6, 0, TAU); g.fill();
      g.strokeStyle = '#2f9e63'; g.lineWidth = 2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-2.8, -25); g.lineTo(-0.6, -22.6); g.lineTo(3.2, -28); g.stroke();
    } else if (c.m.id === 'quill') {
      g.fillStyle = 'rgba(255,255,255,.9)';
      fillRR(g, -1, -31, 2, 12, 1, 'rgba(255,255,255,.9)');
    } else if (c.m.id === 'muse') {
      /* 나침반 배지 — 현장에서 방향을 잡는 수집 담당 */
      g.fillStyle = 'rgba(255,255,255,.94)'; g.beginPath(); g.arc(0, -25, 5.8, 0, TAU); g.fill();
      g.strokeStyle = '#0f5a55'; g.lineWidth = 1.1;
      g.beginPath(); g.arc(0, -25, 5.8, 0, TAU); g.stroke();
      g.fillStyle = '#e2637a';
      g.beginPath(); g.moveTo(0, -29.6); g.lineTo(2.2, -25); g.lineTo(0, -20.4); g.lineTo(-2.2, -25);
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(15,90,85,.85)';
      g.beginPath(); g.moveTo(0, -20.4); g.lineTo(2.2, -25); g.lineTo(-2.2, -25); g.closePath(); g.fill();
    } else if (c.m.id === 'keyring') {
      /* 캐러셀 카드 배지 — 장 넘김 점 3개 */
      g.fillStyle = 'rgba(255,255,255,.94)';
      fillRR(g, -7, -31, 14, 11, 3, 'rgba(255,255,255,.94)');
      g.strokeStyle = '#c9486a'; g.lineWidth = 1;
      strokeRR(g, -6.5, -30.5, 13, 10, 3, '#c9486a', 1);
      g.fillStyle = '#c9486a';
      g.beginPath(); g.arc(-4, -25.5, 1.5, 0, TAU); g.fill();
      g.beginPath(); g.arc(0, -25.5, 1.5, 0, TAU); g.fill();
      g.beginPath(); g.arc(4, -25.5, 1.5, 0, TAU); g.fill();
    } else {
      g.fillStyle = 'rgba(255,255,255,.92)';
      g.font = '800 8px "Noto Sans KR", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      fillRR(g, -6, -30, 12, 10, 3, 'rgba(255,255,255,.90)');
      g.fillStyle = '#2f7a3c'; g.fillText('ㅍ', 0, -24.5);
    }

    /* 머리 */
    g.fillStyle = col;
    g.beginPath(); g.arc(0, -49, 14.4, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.22)';
    g.beginPath(); g.ellipse(-4.5, -53, 5.2, 3.8, -0.5, 0, TAU); g.fill();

    /* 눈 */
    if (!blink) {
      g.fillStyle = '#ffffff';
      g.beginPath(); g.ellipse(-5 + ex, -49, 3.5, 4, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(5 + ex, -49, 3.5, 4, 0, 0, TAU); g.fill();
      g.fillStyle = '#2c2822';
      g.beginPath(); g.ellipse(-5 + ex * 1.3, -48.4, 1.7, 2.1, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(5 + ex * 1.3, -48.4, 1.7, 2.1, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.9)';
      g.beginPath(); g.arc(-5.8 + ex * 1.3, -49.2, .6, 0, TAU); g.fill();
      g.beginPath(); g.arc(4.2 + ex * 1.3, -49.2, .6, 0, TAU); g.fill();
    } else {
      g.strokeStyle = '#2c2822'; g.lineWidth = 1.5; g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-7.5 + ex, -49); g.lineTo(-2.5 + ex, -49);
      g.moveTo(2.5 + ex, -49); g.lineTo(7.5 + ex, -49);
      g.stroke();
    }

    /* 입 · 볼 */
    g.fillStyle = 'rgba(255,140,150,.32)';
    g.beginPath(); g.arc(-9.5 + ex * .6, -44.6, 2.4, 0, TAU); g.fill();
    g.beginPath(); g.arc(9.5 + ex * .6, -44.6, 2.4, 0, TAU); g.fill();
    g.strokeStyle = '#42332a'; g.lineWidth = 1.3; g.lineCap = 'round';
    g.beginPath();
    if (c.state === 'meeting' || (c.m.bubble && performance.now() < c.m.bubble.until)) { g.arc(0 + ex * .5, -45.4, 2.6, 0.15 * Math.PI, 0.85 * Math.PI); }
    else { g.moveTo(-2 + ex * .5, -45); g.lineTo(2 + ex * .5, -45); }
    g.stroke();

    /* 액세서리 */
    if (c.m.id === 'pickle') {
      g.strokeStyle = '#2f7a3c'; g.lineWidth = 4.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-12, -62); g.lineTo(12, -62); g.stroke();
      g.beginPath(); g.moveTo(-8, -61); g.lineTo(-8, -52); g.stroke();
      g.beginPath(); g.moveTo(8, -61); g.lineTo(8, -52); g.stroke();
    } else if (c.m.id === 'atlas') {
      /* 안경 */
      g.strokeStyle = '#26456f'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(-5 + ex, -49, 5.2, 0, TAU); g.stroke();
      g.beginPath(); g.arc(5 + ex, -49, 5.2, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(-0.3 + ex, -49); g.lineTo(0.3 + ex, -49); g.stroke();
      /* 머리 */
      g.fillStyle = '#26456f';
      g.beginPath();
      g.arc(0, -49, 14.6, Math.PI * 1.06, Math.PI * 1.94);
      g.quadraticCurveTo(9, -60, 0, -60);
      g.quadraticCurveTo(-9, -60, -14.2, -54);
      g.fill();
    } else if (c.m.id === 'quill') {
      /* 펜촉 모자 */
      g.fillStyle = '#fff4da'; g.strokeStyle = '#8a4d10'; g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(0, -77); g.lineTo(9.5, -55); g.lineTo(0, -59); g.lineTo(-9.5, -55);
      g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = '#c79a63'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(0, -73); g.lineTo(0, -60); g.stroke();
      g.fillStyle = '#8a4d10'; g.beginPath(); g.arc(0, -64.5, 1.6, 0, TAU); g.fill();
    } else if (c.m.id === 'score') {
      /* 돋보기 */
      g.strokeStyle = '#4a2f8c'; g.lineWidth = 2;
      g.beginPath(); g.arc(16, -30, 5, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(19.6, -26.4); g.lineTo(23, -23); g.stroke();
      g.fillStyle = 'rgba(180,214,255,.55)'; g.beginPath(); g.arc(16, -30, 4, 0, TAU); g.fill();
    } else if (c.m.id === 'radar') {
      /* 레이더 — 안테나 + 전파 링 */
      g.strokeStyle = '#064a58'; g.lineWidth = 2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(6, -58); g.lineTo(10, -70); g.stroke();
      g.fillStyle = '#22d3ee'; g.beginPath(); g.arc(10, -70, 2.6, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(34,211,238,.85)'; g.lineWidth = 1.6;
      g.beginPath(); g.arc(10, -70, 5.4, -0.9, 0.9); g.stroke();
      g.strokeStyle = 'rgba(34,211,238,.55)'; g.lineWidth = 1.4;
      g.beginPath(); g.arc(10, -70, 8.6, -0.8, 0.8); g.stroke();
      /* 헤드셋 */
      g.strokeStyle = '#064a58'; g.lineWidth = 2;
      g.beginPath(); g.arc(0, -50, 14.4, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
      g.fillStyle = '#0e8fa8';
      g.beginPath(); g.arc(-13.6, -48, 2.8, 0, TAU); g.fill();
      g.beginPath(); g.arc(13.6, -48, 2.8, 0, TAU); g.fill();
    } else if (c.m.id === 'muse') {
      /* 스카우트 모자 */
      g.fillStyle = '#ffe08a'; g.strokeStyle = '#8a6b1d'; g.lineWidth = 1.3;
      g.beginPath(); g.ellipse(0, -61.5, 12.6, 5.4, 0, Math.PI, TAU); g.closePath(); g.fill(); g.stroke();
      fillRR(g, -14, -62.4, 28, 3.6, 1.8, '#f3cf62');
      g.strokeStyle = 'rgba(138,107,29,.5)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(-14, -60.9); g.lineTo(14, -60.9); g.stroke();
      /* 가방끈 */
      g.strokeStyle = 'rgba(15,90,85,.5)'; g.lineWidth = 2.2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-7, -37); g.lineTo(7, -15); g.stroke();
    } else if (c.m.id === 'keyring') {
      /* 열쇠고리 — 허리 옆 링 + 카드 태그 */
      g.strokeStyle = '#83304a'; g.lineWidth = 2; g.lineCap = 'round';
      g.beginPath(); g.arc(18, -10, 3.8, 0, TAU); g.stroke();
      g.fillStyle = '#ffdbe4';
      fillRR(g, 13, -24, 9, 12, 2.5, '#ffdbe4');
      g.strokeStyle = '#c9486a'; g.lineWidth = 1;
      strokeRR(g, 13.5, -23.5, 8, 11, 2.5, '#c9486a', 1);
      g.fillStyle = '#c9486a';
      g.beginPath(); g.arc(15.4, -19, 1.1, 0, TAU); g.fill();
      g.beginPath(); g.arc(17.5, -19, 1.1, 0, TAU); g.fill();
      g.beginPath(); g.arc(19.6, -19, 1.1, 0, TAU); g.fill();
    }

    g.restore();
  }

  /* ═══════════════════════ 상태 · 이동 ═══════════════════════ */
  var STATE = {
    work: { label: '작업 중', s: 'work', note: '각자 자리에서 집중' },
    meeting: { label: '회의 중', s: 'meeting', note: '회의실 · 브리핑 편성' },
    cafe: { label: '커피 휴식', s: 'cafe', note: '셀프카페에서 한 잔' },
    studio: { label: '발행 점검', s: 'studio', note: '스튜디오 · 최종 확인' },
    move: { label: '이동 중', s: 'move', note: '총총 걷는 중…' }
  };

  var MODE_LABEL = { work: '작업 모드', meeting: '회의 중', cafe: '커피 타임', studio: '발행 점검 중' };
  var MODE_LOG = {
    work: '전체 작업 모드 — 각자 자리로 복귀',
    meeting: '회의 소집 — 오케스트라 회의실로 모입니다',
    cafe: '커피 타임 — 다 같이 셀프카페로',
    studio: '브리핑 발행 점검 — 스튜디오에 모입니다'
  };

  var LINES = {
    work: {
      pickle: ['이번 주 브리핑, 이대로 가자', '제목 한 번만 더 꺾자', '다들 상태 보고해 줘'],
      atlas: ['원문 링크 확보했어', '도표는 두 장이면 충분해', '숫자 근거부터 보자'],
      quill: ['첫 문장이 좀 밋밋한데?', '제목 후보 다섯 개 뽑았어', '비유 하나만 더 얹을게'],
      score: ['공식 날짜 다시 확인했어', '오탈자 없음, 통과', '계산식 두 번 검산했어'],
      muse: ['원문 링크 세 개 확보했어', '공식 발표문 그대로 옮겼어', '못 찾은 건 따로 표시해 둘게'],
      keyring: ['캐러셀 1일 1편, 오늘도 간다', '카드 여덟 장으로 잘랐어', '첫 장 후킹 문구 다시 뽑을게'],
      radar: ['여섯 갈래 검색 다 돌렸어', '출처 등급 매겨서 넘길게', '못 찾은 항목은 아래에 모았어']
    },
    meeting: {
      pickle: ['회의 시작. 안건은 이번 주 브리핑 편성.', '좋아, 그럼 순서대로 가자.'],
      atlas: ['데이터는 목요일 기준으로 잡았어.', '도표는 두 장으로 줄이죠.'],
      quill: ['제목은 "이번 주 돈 되는 뉴스"로 갈게.', '문장은 세 줄씩 끊을게.'],
      score: ['숫자 출처 두 개가 안 맞아.', '그건 제가 다시 검산할게.'],
      muse: ['증거 패킷 먼저 공유할게.', '판정은 스코어가 맡아.'],
      keyring: ['캐러셀은 여덟 장으로 가져갈게.', '표지 문구는 제가 다시 뽑을게요.'],
      radar: ['1차 출처부터 추려 왔어.', '24시간 안 기사만 골랐어.']
    },
    cafe: {
      pickle: ['아메리카노 한 잔. 오늘 세 잔째.', '잠깐 쉬자, 머리 식히고.'],
      atlas: ['커피는 디카페인으로.', '여기서 아이디어가 더 나와.'],
      quill: ['카페인 없으면 문장이 안 써져.', '이 각도로 한 번 더 볼까.'],
      score: ['검산 전엔 커피부터.', '이 컵 귀엽지 않아?'],
      muse: ['현장 돌고 오니 목이 마르네.', '다음 조사는 어디부터 갈까?'],
      keyring: ['캐러셀은 커피 두 잔부터.', '이 카드 색감 어때?'],
      radar: ['검색만 하다 보면 목이 마르지.', '한 잔 하고 다시 돌릴게.']
    },
    studio: {
      pickle: ['발행 전 최종 확인. 네 가지만 보자.', '확인되면 바로 올려.'],
      atlas: ['도표 캡션 확인 완료.', '링크 세 개 정상이야.'],
      quill: ['제목·요약 다듬었어.', '오탈자 없음.'],
      score: ['HTML과 모바일 화면 확인.', '390px에서 안 깨져.'],
      muse: ['깨진 링크 없어.', '발행 주소 정상 확인.'],
      keyring: ['카드 여덟 장 전부 확인했어.', '앱에서 잘리지 않아.'],
      radar: ['출처 링크 전부 살아 있어.', 'C등급은 원문으로 바꿔 뒀어.']
    }
  };

  var chars = [];
  var mode = 'work';
  var modeToken = 0;
  var timers = [];

  function later(fn, ms) {
    var id = window.setTimeout(function () {
      var i = timers.indexOf(id);
      if (i >= 0) timers.splice(i, 1);
      fn();
    }, ms);
    timers.push(id);
    return id;
  }
  function clearTimers() {
    timers.forEach(function (id) { window.clearTimeout(id); });
    timers = [];
  }

  function pick(arr, seed) {
    return arr[Math.abs(Math.floor(seed)) % arr.length];
  }

  function say(c, text, ms) {
    MEMBERS.forEach(function (o) {
      if (o !== c.m && o.zone === c.zone) o.bubble = null;
    });
    c.m.bubble = { text: text, until: performance.now() + (ms || 3800) };
  }

  function setStatus(c, key, stateName) {
    c.state = stateName || key;
    var st = STATE[key] || STATE.work;
    c.m.card.querySelector('.state').textContent = st.label;
    c.m.card.querySelector('.state').setAttribute('data-s', st.s);
    c.m.card.querySelector('.meta small').textContent = c.m.role + ' · ' + st.note;
  }

  function goTo(c, modeKey, opts) {
    opts = opts || {};
    var spot = (SPOTS[modeKey] || SPOTS.work)[c.m.id];
    c.target = modeKey;
    c.zone = spot.zone;
    c.m.zone = spot.zone;
    c.path = findPath(c.pos.x, c.pos.y, spot.x, spot.y);
    c.arrived = false;
    c.pendingSpeak = !!opts.speak;
    if (c.path.length) {
      setStatus(c, 'move');
      c.walkingTo = modeKey;
    } else {
      arrive(c);
    }
  }

  function arrive(c) {
    if (c.arrived) return;
    c.arrived = true;
    c.path = [];
    var key = c.walkingTo || c.target || 'work';
    c.state = key;
    setStatus(c, key);
    addLog(c.m.id, STATE[key].label + ' — ' + STATE[key].note.split('·').pop().trim());
    if (c.pendingSpeak) {
      c.pendingSpeak = false;
      say(c, pick(LINES[key][c.m.id], Math.random() * 10), 3200);
    }
  }

  function stepChar(c, dt) {
    if (!c.path.length) return;
    var remain = c.speed * dt;
    while (remain > 0 && c.path.length) {
      var target = c.path[0];
      var dx = target.x - c.pos.x, dy = target.y - c.pos.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 0.6) {
        c.pos.x = target.x; c.pos.y = target.y;
        c.path.shift();
        continue;
      }
      if (Math.abs(dx) > Math.abs(dy)) c.face = dx > 0 ? 'right' : 'left';
      else if (Math.abs(dy) > 1.5) c.face = dy > 0 ? 'down' : 'up';
      if (dist <= remain) {
        c.pos.x = target.x; c.pos.y = target.y;
        c.path.shift();
        remain -= dist;
      } else {
        c.pos.x += (dx / dist) * remain;
        c.pos.y += (dy / dist) * remain;
        remain = 0;
      }
    }
    c.phase += dt * 11;
    if (!c.path.length) arrive(c);
  }

  /* ═══════════════════════ 모드 ═══════════════════════ */
  function setMode(next, opts) {
    opts = opts || {};
    mode = next;
    var token = ++modeToken;
    clearTimers();

    document.querySelectorAll('.act').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.mode === next));
    });
    document.getElementById('modePill').textContent = MODE_LABEL[next] || next;

    var chip = document.getElementById('sceneChip');
    var chipText = document.getElementById('sceneChipText');
    var chipPos = {
      meeting: { x: 496, y: 226, t: '회의 중 · 안건: 이번 주 브리핑 편성' },
      cafe: { x: 330, y: 556, t: '커피 타임 · 20초 뒤 자동 복귀' },
      studio: { x: 838, y: 210, t: '발행 점검 중 · 네 항목 확인' }
    };
    if (chipPos[next]) {
      chip.hidden = false;
      chipText.textContent = chipPos[next].t;
      chip.style.left = (chipPos[next].x / W * 100) + '%';
      chip.style.top = (chipPos[next].y / H * 100) + '%';
    } else {
      chip.hidden = true;
    }

    MEMBERS.forEach(function (m) {
      if (m.char) goTo(m.char, next, { speak: false });
    });
    addLog(null, MODE_LOG[next] || next);
    announce((MODE_LABEL[next] || next) + ' — ' + MEMBERS.length + '명이 이동합니다');

    /* 대화는 모두 도착한 뒤부터 순서대로 */
    var lines = LINES[next] || LINES.work;
    MEMBERS.forEach(function (m, i) {
      later(function () {
        if (token !== modeToken || !m.char) return;
        if (m.char.zone !== (SPOTS[next][m.id] || {}).zone) return;
        say(m.char, pick(lines[m.id], i + Math.random() * 3), 4600);
      }, 5200 + i * 2000);
    });

    if (next === 'cafe') {
      later(function () {
        if (token !== modeToken) return;
        setMode('work', { auto: true });
        addLog(null, '커피 타임 종료 — 각자 자리로 돌아갑니다');
      }, 21000);
    }
  }

  function individual(c) {
    if (!c || !c.m) return;
    var m = c.m;
    if (c.target === 'cafe') {
      goTo(c, 'work', { speak: true });
      addLog(m.id, '개별 지시 — 자기 자리로 복귀');
    } else {
      goTo(c, 'cafe', { speak: true });
      addLog(m.id, '개별 지시 — 커피 타임');
      announce(m.name + ' — 커피 타임 지시');
      var token = modeToken;
      later(function () {
        if (token !== modeToken) return;
        if (c.target === 'cafe') goTo(c, 'work', { speak: false });
      }, 14000);
    }
  }

  /* ═══════════════════════ 활동 피드 ═══════════════════════ */
  var feedEl = document.getElementById('feed');
  var feedCount = 0;

  function announce(text) {
    var el = document.getElementById('announcer');
    if (!el) return;
    el.textContent = '';
    window.setTimeout(function () { el.textContent = text; }, 80);
  }

  function nowText() {
    return new Date().toLocaleTimeString('ko-KR', {
      timeZone: 'Asia/Seoul', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  }

  function addLog(id, text) {
    var li = document.createElement('li');
    if (!id) li.className = 'sys';
    var who = document.createElement('span');
    who.className = 'who';
    var t = document.createElement('time');
    t.textContent = nowText();
    var txt = document.createElement('span');
    txt.className = 'txt';
    txt.textContent = text;
    if (id && BY_ID[id]) {
      who.textContent = BY_ID[id].short;
      who.style.color = BY_ID[id].dark;
    } else {
      who.textContent = '비서실';
    }
    li.appendChild(t); li.appendChild(who); li.appendChild(txt);
    feedEl.prepend(li);
    feedCount++;
    while (feedEl.children.length > 30) feedEl.removeChild(feedEl.lastChild);
  }

  /* ═══════════════════════ UI 구성 ═══════════════════════ */
  var crewEl = document.getElementById('crew');
  var teamEl = document.getElementById('teamList');
  var bubbleLayer = document.getElementById('bubbles');

  MEMBERS.forEach(function (m) {
    /* 상단 칩 */
    var chip = document.createElement('li');
    var dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = m.color;
    dot.textContent = m.letter;
    chip.appendChild(dot);
    chip.appendChild(document.createTextNode(m.short));
    crewEl.appendChild(chip);

    /* 현황 카드 */
    var card = document.createElement('button');
    card.type = 'button';
    card.className = 'member';
    card.title = m.name + ' · ' + m.role + (CARD_NOTE[m.id] || '');
    card.innerHTML =
      '<span class="ava" style="background:linear-gradient(160deg,' + m.color + ',' + (m.color2 || m.color) + ')">' + m.letter + '</span>' +
      '<span class="meta"><b>' + m.name + '</b><small>' + m.role + ' · 각자 자리에서 집중</small></span>' +
      '<span class="state" data-s="work">작업 중</span>';
    card.addEventListener('click', function () { individual(m.char); });
    teamEl.appendChild(card);
    m.card = card;

    /* 말풍선 */
    var b = document.createElement('div');
    b.className = 'bubble';
    b.style.setProperty('--bc', m.color);
    bubbleLayer.appendChild(b);
    m.el = b;
  });

  function byId(id) {
    for (var i = 0; i < MEMBERS.length; i++) if (MEMBERS[i].id === id) return MEMBERS[i];
    return MEMBERS[0];
  }

  /* 책꽂이 */
  var BOOKS = [
    { tag: '데일리 브리핑', n: 'D', title: '오늘의 브리핑 아카이브', desc: '매일 갱신되는 뉴스 브리핑 기록', note: 'GitHub · 매일 갱신', url: 'https://github.com/endnand81/news', color: '#333b45' },
    { tag: '오늘의 뉴스', n: 'N', title: '아침 헤드라인 요약', desc: '그날 꼭 알아야 할 뉴스만 한 장으로', note: '뉴스 · 매일', url: 'https://todaynews1.tistory.com/', color: '#a5463c' },
    { tag: '실속 노트 4호', n: '04', title: 'AI에게 일 맡기는 법', desc: '지시문 쓰는 순서와 좋은 예시', note: '최신호 · 실속 노트', url: 'https://dio-insight.tistory.com/7', color: '#6b4c9c' },
    { tag: '실속 노트 3호', n: '03', title: '5G 단독모드(SA)', desc: 'SA가 뭐고 내 요금에는 무슨 일이 생길까', note: '통신 · 실속 노트', url: 'https://dio-insight.tistory.com/6', color: '#8a5a2b' },
    { tag: '실속 노트 2호', n: '02', title: '민간 도심복합개발 vs 모아통합기획', desc: '재개발 두 방식, 어디가 어떻게 다른가', note: '부동산 · 실속 노트', url: 'https://dio-insight.tistory.com/5', color: '#41648f' },
    { tag: '실속 노트 1호', n: '01', title: '2027 건보료와 실수령액', desc: '건강보험료가 오르면 통장에 남는 돈은', note: '생활경제 · 실속 노트', url: 'https://dio-insight.tistory.com/4', color: '#3f7f5f' }
  ];

  var shelfEl = document.getElementById('shelf');
  BOOKS.forEach(function (b) {
    var a = document.createElement('a');
    a.className = 'book';
    a.href = b.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.innerHTML =
      '<span class="cover" style="background:linear-gradient(135deg,' + b.color + ',' + b.color + 'cc)">' +
      '<span>' + b.tag + '</span><span class="n">' + b.n + '</span></span>' +
      '<b>' + b.title + '</b>' +
      '<small>' + b.desc + '</small>' +
      '<span class="tagline">' + b.note + ' · 새 탭 ↗</span>';
    shelfEl.appendChild(a);
  });

  /* 루틴 */
  var ROUTINE = [
    { t: '06:30', n: '아침 브리핑 발행' },
    { t: '10:00', n: '실속 노트 초안' },
    { t: '14:00', n: '자료 교차 검수' },
    { t: '17:30', n: '하루 결산 정리' }
  ];
  var routineEl = document.getElementById('routineList');
  ROUTINE.forEach(function (r) {
    var li = document.createElement('li');
    li.innerHTML = '<time>' + r.t + '</time><span class="r-name">' + r.n + '</span><span class="tag next">예정</span>';
    li.dataset.t = r.t;
    routineEl.appendChild(li);
  });

  function refreshRoutine() {
    var s = new Date().toLocaleTimeString('en-GB', {
      timeZone: 'Asia/Seoul', hour12: false, hour: '2-digit', minute: '2-digit'
    });
    var pp = s.split(':');
    var mins = parseInt(pp[0], 10) * 60 + parseInt(pp[1], 10);
    Array.prototype.forEach.call(routineEl.children, function (li) {
      var p = li.dataset.t.split(':');
      var tm = parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
      var tag = li.querySelector('.tag');
      if (mins < tm) { tag.className = 'tag next'; tag.textContent = '예정'; }
      else if (mins < tm + 50) { tag.className = 'tag now'; tag.textContent = '진행'; }
      else { tag.className = 'tag done'; tag.textContent = '지남'; }
    });
  }

  /* 시계 */
  var clockEl = document.getElementById('clock');
  function tickClock() {
    clockEl.textContent = nowText();
  }

  /* ═══════════════════════ 입력 ═══════════════════════ */
  document.querySelectorAll('.act').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setMode(btn.dataset.mode);
    });
  });

  canvas.addEventListener('click', function (e) {
    var rect = canvas.getBoundingClientRect();
    var x = (e.clientX - rect.left) / rect.width * W;
    var y = (e.clientY - rect.top) / rect.height * H;
    var hit = null;
    chars.forEach(function (c) {
      if (Math.abs(x - c.pos.x) < 24 && y > c.pos.y - 70 && y < c.pos.y + 8) hit = c;
    });
    if (hit) individual(hit);
  });

  canvas.addEventListener('mousemove', function (e) {
    var rect = canvas.getBoundingClientRect();
    var x = (e.clientX - rect.left) / rect.width * W;
    var y = (e.clientY - rect.top) / rect.height * H;
    var on = false;
    chars.forEach(function (c) {
      c.hover = Math.abs(x - c.pos.x) < 24 && y > c.pos.y - 70 && y < c.pos.y + 8;
      if (c.hover) on = true;
    });
    canvas.style.cursor = on ? 'pointer' : 'default';
  });
  canvas.addEventListener('mouseleave', function () {
    chars.forEach(function (c) { c.hover = false; });
    canvas.style.cursor = 'default';
  });

  /* 확대 */
  var zoomBtn = document.getElementById('zoomBtn');
  var shell = document.getElementById('stageShell');
  zoomBtn.addEventListener('click', function () {
    var on = shell.classList.toggle('zoom');
    zoomBtn.setAttribute('aria-pressed', String(on));
    zoomBtn.textContent = on ? '원래대로' : '확대';
    if (on) shell.scrollLeft = Math.max(0, (shell.scrollWidth - shell.clientWidth) / 2);
  });

  /* ═══════════════════════ 렌더 ═══════════════════════ */
  var lastT = 0, animT = 0, rafId = null, paused = false;

  function updateBubbles() {
    var now = performance.now();
    MEMBERS.forEach(function (m) {
      var el = m.el, b = m.bubble;
      if (b && now < b.until) {
        if (el.textContent !== b.text) el.textContent = b.text;
        el.classList.add('on');
      } else {
        el.classList.remove('on');
      }
      if (!m.char) return;
      var bwpx = el.offsetWidth || 160;
      var half = (bwpx / 2 + 6) / (scale || 1);
      var bx = Math.max(half, Math.min(W - half, m.char.pos.x));
      var anchorPx = (m.char.pos.y - 63) * (scale || 1);
      var headPx = el.offsetHeight || 40;
      var flip = anchorPx < headPx + 3;
      el.classList.toggle('flip', flip);
      el.style.left = (bx / W * 100).toFixed(3) + '%';
      el.style.top = ((flip ? m.char.pos.y - 46 : m.char.pos.y - 63) / H * 100).toFixed(3) + '%';
    });
  }

  function render(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(floorCv, 0, 0);
    var s = scale * dpr;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    chars.slice().sort(function (a, b) { return a.pos.y - b.pos.y; }).forEach(function (c) {
      drawCharacter(ctx, c, t);
    });
    updateBubbles();
  }

  function frame(nowMs) {
    var t = nowMs / 1000;
    var dt = Math.min(0.05, Math.max(0, t - lastT));
    lastT = t;
    if (!paused) {
      animT += dt;
      chars.forEach(function (c) { stepChar(c, dt); });
    }
    render(animT);
    rafId = window.requestAnimationFrame(frame);
  }

  function setPaused(v) {
    paused = !!v;
    var b = document.getElementById('motionBtn');
    if (b) {
      b.setAttribute('aria-pressed', String(paused));
      b.textContent = paused ? '움직임 재생' : '움직임 멈춤';
    }
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (rafId) { window.cancelAnimationFrame(rafId); rafId = null; }
    } else if (!rafId) {
      lastT = performance.now() / 1000;
      rafId = window.requestAnimationFrame(frame);
    }
  });

  /* ═══════════════════════ 초기화 ═══════════════════════ */
  function resize() {
    var cssW = canvas.clientWidth || stage.clientWidth;
    if (!cssW) return;
    scale = cssW / W;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssW * (H / W) * dpr);
    stage.style.setProperty('--u', scale.toFixed(3));
    buildFloor();
  }

  function showFallback(err) {
    var shell = document.getElementById('stageShell');
    var d = document.createElement('div');
    d.className = 'boot-err';
    d.style.cssText = 'margin:12px 0;padding:14px;background:#fff3d6;border:1px solid #e0c27a;border-radius:12px;font-size:13px;line-height:1.5';
    d.textContent = '이 브라우저에서는 캔버스 오피스를 그리지 못했습니다. 팀 현황과 활동 피드는 그대로 표시됩니다.';
    if (shell && shell.parentNode) shell.parentNode.insertBefore(d, shell);
    if (shell) shell.style.display = 'none';
    if (window.console && console.error) console.error(err);
  }

  function init() {
    try { initInner(); } catch (err) { showFallback(err); }
  }

  function initInner() {
    defineSolids();
    buildGrid();
    resize();

    MEMBERS.forEach(function (m, i) {
      var spot = SPOTS.work[m.id];
      chars.push({
        m: m, pos: { x: spot.x, y: spot.y }, path: [], face: 'down', zone: spot.zone,
        state: 'work', target: 'work', walkingTo: 'work', arrived: true,
        phase: Math.random() * TAU, seed: i * 1.7 + 0.4,
        speed: 108 + i * 6, bubble: null, hover: false, pendingSpeak: false
      });
      m.pos = spot;
      m.zone = spot.zone;
      m.char = chars[chars.length - 1];
    });

    chars.forEach(function (c) { setStatus(c, 'work'); });

    document.getElementById('teamNote').textContent = MEMBERS.length + '명 근무 중';
    addLog(null, '비서실 문을 열었습니다');
    addLog('pickle', '작업 중 — 오늘 루틴 확인');
    addLog('atlas', '작업 중 — 주간 지표 정리');
    addLog('keyring', '작업 중 — 캐러셀 여덟 장 편집');
    addLog('radar', '작업 중 — 새벽 뉴스 6갈래 검색');
    addLog(null, '키링(2팀장 · 캐러셀) 합류 — 7인 체제 가동');

    tickClock();
    refreshRoutine();
    window.setInterval(tickClock, 1000);
    window.setInterval(refreshRoutine, 30000);

    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPaused(true);
    }
    var mb = document.getElementById('motionBtn');
    if (mb) mb.addEventListener('click', function () { setPaused(!paused); });

    rafId = window.requestAnimationFrame(frame);

    /* 첫 인사 */
    later(function () { say(chars[0], '오늘도 잘 부탁해. 회의 소집 눌러 봐.', 5200); }, 1200);
    later(function () { say(chars[1], '데이터는 준비돼 있어.', 3800); }, 4600);

    /* 가끔 혼자 커피 마시러 */
    window.setInterval(function () {
      if (mode !== 'work') return;
      var c = chars[Math.floor(Math.random() * chars.length)];
      if (c.target !== 'work' || c.path.length) return;
      if (Math.random() < 0.55) return;
      goTo(c, 'cafe', { speak: true });
      addLog(c.m.id, '혼자 커피 한 잔 — 금방 돌아옵니다');
      var startMode = mode;
      later(function () {
        if (mode !== startMode) return;
        if (c.target === 'cafe') goTo(c, 'work', { speak: false });
      }, 12000);
    }, 26000);

    if (window.ResizeObserver) {
      var pending = false;
      new ResizeObserver(function () {
        if (pending) return;
        pending = true;
        window.requestAnimationFrame(function () { pending = false; resize(); });
      }).observe(canvas);
    } else {
      window.addEventListener('resize', resize);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
