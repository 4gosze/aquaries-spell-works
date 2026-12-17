// ================= PENGATURAN =================
var VERSI = "v8";
var CLUSTER_X = 1.2;   // posisi tengah kelompok layer dari pusat sticker (1 = selebar sticker)
var UNIT_PX = 512;     // resolusi tekstur per 1 satuan lebar sticker

var GOLD = "#b8955a";
var TEXT_COLOR = "#d9cfb4";
var MUTED = "#b0a486";
var FONT_TITLE = 'Cinzel, "Times New Roman", serif';
var FONT_BODY = '"IM Fell English", Georgia, serif';
// ==============================================

// Daftar layer.
// w/h = ukuran (satuan lebar sticker), dx/y = posisi, z = kedalaman (positif = menonjol ke arah kamera)
// amp/spd/ph = gerak melayang, delay = jeda muncul (detik), order = urutan gambar
var LAYERS = [
  { key: "ring",   w: 1.5, h: 1.5,  dx: 0,   y: 0.05,  z: -0.12, amp: 0.012, spd: 0.9, ph: 0.0, delay: 0.00, order: 1, spin: 0.12 },
  { key: "panel",  w: 1.0, h: 0.66, dx: 0,   y: -0.05, z: 0.05,  amp: 0.010, spd: 1.1, ph: 1.0, delay: 0.08, order: 2 },
  { key: "banner", w: 1.1, h: 0.26, dx: 0,   y: 0.36,  z: 0.18,  amp: 0.016, spd: 1.3, ph: 2.1, delay: 0.16, order: 3 },
  { key: "icon",   w: 0.4, h: 0.4,  dx: 0,   y: 0.74,  z: 0.30,  amp: 0.020, spd: 1.5, ph: 3.2, delay: 0.24, order: 4 },
  { key: "badge",  w: 0.9, h: 0.24, dx: 0.2, y: -0.52, z: 0.34,  amp: 0.018, spd: 1.2, ph: 4.4, delay: 0.32, order: 5 }
];
// Plat kecil kalau yang discan bukan potion pilihan
var WRONG = { key: "wrong", w: 1.0, h: 0.3, dx: 0, y: 0, z: 0.1, amp: 0.01, spd: 1.2, ph: 0, delay: 0, order: 3 };

var selectedId = new URLSearchParams(location.search).get("potion");

function getHint() { return document.getElementById("hint"); }

// ---------- Alat gambar ----------
function hexA(hex, a) {
  var n = parseInt(hex.replace("#", ""), 16);
  return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxW) {
  var words = String(text).split(" ");
  var lines = [];
  var line = "";
  words.forEach(function (w) {
    var test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  });
  if (line) lines.push(line);
  return lines;
}

function diamond(ctx, x, y, s, color) {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.lineTo(x + s, y);
  ctx.lineTo(x, y + s);
  ctx.lineTo(x - s, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function makeCanvas(w, h) {
  var c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function makeTex(canvas) {
  var tex = new THREE.CanvasTexture(canvas);
  if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
  if (THREE.SRGBColorSpace !== undefined) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function easeOutBack(k) {
  var c1 = 1.70158;
  var c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
}

function loadFonts() {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  return Promise.all([
    document.fonts.load('700 40px "Cinzel"'),
    document.fonts.load('22px "IM Fell English"'),
    document.fonts.load('italic 20px "IM Fell English"')
  ]).catch(function () {});
}

// ---------- Gambar tiap layer ----------
function drawPanel(ctx, w, h, glow, r) {
  var g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#211a2c");
  g.addColorStop(1, "#0d0a13");
  roundRectPath(ctx, 4, 4, w - 8, h - 8, r);
  ctx.fillStyle = g;
  ctx.fill();

  var rg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
  rg.addColorStop(0, "rgba(0,0,0,0)");
  rg.addColorStop(1, hexA(glow, 0.25));
  roundRectPath(ctx, 4, 4, w - 8, h - 8, r);
  ctx.fillStyle = rg;
  ctx.fill();

  ctx.lineWidth = 3;
  ctx.strokeStyle = GOLD;
  roundRectPath(ctx, 4, 4, w - 8, h - 8, r);
  ctx.stroke();

  ctx.lineWidth = 1;
  ctx.strokeStyle = hexA(GOLD, 0.55);
  roundRectPath(ctx, 12, 12, w - 24, h - 24, Math.max(2, r - 6));
  ctx.stroke();

  diamond(ctx, 12, 12, 6, GOLD);
  diamond(ctx, w - 12, 12, 6, GOLD);
  diamond(ctx, 12, h - 12, 6, GOLD);
  diamond(ctx, w - 12, h - 12, 6, GOLD);
}

function drawDescPanel(ctx, w, h, p) {
  drawPanel(ctx, w, h, p.color, 14);
  var y = 62;
  ctx.textAlign = "center";

  ctx.fillStyle = MUTED;
  ctx.font = "italic 20px " + FONT_BODY;
  wrapText(ctx, p.habitat, w - 70).forEach(function (l) {
    ctx.fillText(l, w / 2, y);
    y += 25;
  });

  y += 4;
  ctx.strokeStyle = hexA(GOLD, 0.6);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(40, y);
  ctx.lineTo(w / 2 - 14, y);
  ctx.moveTo(w / 2 + 14, y);
  ctx.lineTo(w - 40, y);
  ctx.stroke();
  diamond(ctx, w / 2, y, 5, GOLD);
  y += 28;

  ctx.fillStyle = TEXT_COLOR;
  ctx.font = "22px " + FONT_BODY;
  wrapText(ctx, p.desc, w - 70).forEach(function (l) {
    ctx.fillText(l, w / 2, y);
    y += 27;
  });
}

function drawBanner(ctx, w, h, p) {
  var g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#261b31");
  g.addColorStop(1, "#0e0a14");

  ctx.beginPath();
  ctx.moveTo(30, 6);
  ctx.lineTo(w - 30, 6);
  ctx.lineTo(w - 6, h / 2);
  ctx.lineTo(w - 30, h - 6);
  ctx.lineTo(30, h - 6);
  ctx.lineTo(6, h / 2);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = GOLD;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(36, 14);
  ctx.lineTo(w - 36, 14);
  ctx.lineTo(w - 16, h / 2);
  ctx.lineTo(w - 36, h - 14);
  ctx.lineTo(36, h - 14);
  ctx.lineTo(16, h / 2);
  ctx.closePath();
  ctx.lineWidth = 1;
  ctx.strokeStyle = hexA(GOLD, 0.5);
  ctx.stroke();

  diamond(ctx, 40, h / 2, 6, p.color);
  diamond(ctx, w - 40, h / 2, 6, p.color);

  var title = p.name.toUpperCase();
  var size = 46;
  ctx.font = "700 " + size + "px " + FONT_TITLE;
  while (ctx.measureText(title).width > w - 140 && size > 18) {
    size -= 2;
    ctx.font = "700 " + size + "px " + FONT_TITLE;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = hexA(p.color, 0.9);
  ctx.shadowBlur = 14;
  ctx.fillStyle = TEXT_COLOR;
  ctx.fillText(title, w / 2, h / 2 + 2);
  ctx.shadowBlur = 0;
  ctx.textBaseline = "alphabetic";
}

function drawFlask(ctx, cx, cy, size, color) {
  var r = size * 0.26;
  var by = cy + size * 0.1;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, by, r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fill();
  ctx.clip();
  var lg = ctx.createLinearGradient(0, by - r * 0.3, 0, by + r);
  lg.addColorStop(0, hexA(color, 0.95));
  lg.addColorStop(1, hexA(color, 0.45));
  ctx.fillStyle = lg;
  ctx.fillRect(cx - r, by - r * 0.3, r * 2, r * 1.5);
  ctx.restore();

  ctx.lineWidth = 3;
  ctx.strokeStyle = GOLD;
  ctx.beginPath();
  ctx.arc(cx, by, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "rgba(255,255,255,0.05)";
  ctx.fillRect(cx - size * 0.07, cy - size * 0.24, size * 0.14, size * 0.16);
  ctx.strokeRect(cx - size * 0.07, cy - size * 0.24, size * 0.14, size * 0.16);

  ctx.fillStyle = "#5a3a22";
  ctx.fillRect(cx - size * 0.085, cy - size * 0.31, size * 0.17, size * 0.07);
  ctx.strokeRect(cx - size * 0.085, cy - size * 0.31, size * 0.17, size * 0.07);
}

function drawIcon(ctx, w, h, p, done) {
  function base() {
    ctx.clearRect(0, 0, w, h);
    drawPanel(ctx, w, h, p.color, 10);
  }
  base();
  var cg = ctx.createRadialGradient(w / 2, h / 2, 5, w / 2, h / 2, w * 0.45);
  cg.addColorStop(0, hexA(p.color, 0.35));
  cg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = cg;
  ctx.fillRect(14, 14, w - 28, h - 28);
  drawFlask(ctx, w / 2, h / 2, w, p.color);

  if (p.icon) {
    var img = new Image();
    img.onload = function () {
      base();
      ctx.drawImage(img, 18, 18, w - 36, h - 36);
      done();
    };
    img.src = p.icon;
  }
}

function drawBadge(ctx, w, h, p) {
  var r = h / 2;

  var g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#2a1218");
  g.addColorStop(1, "#12070b");
  roundRectPath(ctx, r, 8, w - r - 6, h - 16, 10);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = GOLD;
  ctx.stroke();

  var mg = ctx.createRadialGradient(r, h / 2, 4, r, h / 2, r);
  mg.addColorStop(0, "#5a1a26");
  mg.addColorStop(1, "#1c0a10");
  ctx.beginPath();
  ctx.arc(r, h / 2, r - 5, 0, Math.PI * 2);
  ctx.fillStyle = mg;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = GOLD;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#e8dcc0";
  ctx.font = Math.round(h * 0.5) + 'px "Segoe UI Symbol","Noto Sans Symbols 2","Apple Symbols","DejaVu Sans",serif';
  ctx.fillText("\u2620", r, h / 2 + 2);

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#d8c3b0";
  ctx.font = "italic 18px " + FONT_BODY;
  var lines = wrapText(ctx, p.warning, w - 2 * r - 28).slice(0, 3);
  var lh = 21;
  var y0 = h / 2 - ((lines.length - 1) * lh) / 2 + 5;
  lines.forEach(function (l, i) {
    ctx.fillText(l, 2 * r + 2, y0 + i * lh);
  });
}

function drawRing(ctx, s, color) {
  var c = s / 2;
  var i, a;

  function circle(rf, col, lw) {
    ctx.beginPath();
    ctx.arc(c, c, rf * s, 0, Math.PI * 2);
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
  circle(0.48, hexA(GOLD, 0.45), 3);
  circle(0.455, hexA(color, 0.5), 2);
  circle(0.30, hexA(GOLD, 0.35), 2);

  ctx.strokeStyle = hexA(GOLD, 0.5);
  ctx.lineWidth = 2;
  for (i = 0; i < 72; i++) {
    a = (i / 72) * Math.PI * 2;
    var r1 = 0.455 * s;
    var r2 = (i % 6 === 0 ? 0.425 : 0.44) * s;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
    ctx.lineTo(c + Math.cos(a) * r2, c + Math.sin(a) * r2);
    ctx.stroke();
  }

  ctx.strokeStyle = hexA(color, 0.4);
  ctx.lineWidth = 2;
  [0, Math.PI].forEach(function (off) {
    ctx.beginPath();
    for (var j = 0; j < 3; j++) {
      var b = off - Math.PI / 2 + (j / 3) * Math.PI * 2;
      var x = c + Math.cos(b) * 0.3 * s;
      var y = c + Math.sin(b) * 0.3 * s;
      if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  });

  for (i = 0; i < 12; i++) {
    a = (i / 12) * Math.PI * 2;
    diamond(ctx, c + Math.cos(a) * 0.39 * s, c + Math.sin(a) * 0.39 * s, 6, hexA(GOLD, 0.6));
  }
}

function drawWrong(ctx, w, h, p) {
  drawPanel(ctx, w, h, "#7a1f2b", 12);
  ctx.textAlign = "center";
  ctx.fillStyle = TEXT_COLOR;
  ctx.font = "700 26px " + FONT_TITLE;
  ctx.fillText("STICKER LAIN", w / 2, 52);
  ctx.fillStyle = MUTED;
  ctx.font = "italic 20px " + FONT_BODY;
  var y = 84;
  wrapText(ctx, "Ini " + p.name + ", bukan potion pilihanmu.", w - 60).slice(0, 2).forEach(function (l) {
    ctx.fillText(l, w / 2, y);
    y += 24;
  });
}

function drawLayer(spec, p, onUpdate) {
  var w = Math.round(spec.w * UNIT_PX);
  var h = Math.round(spec.h * UNIT_PX);
  var canvas = makeCanvas(w, h);
  var ctx = canvas.getContext("2d");

  if (spec.key === "ring") drawRing(ctx, w, p.color);
  else if (spec.key === "panel") drawDescPanel(ctx, w, h, p);
  else if (spec.key === "banner") drawBanner(ctx, w, h, p);
  else if (spec.key === "icon") drawIcon(ctx, w, h, p, onUpdate);
  else if (spec.key === "badge") drawBadge(ctx, w, h, p);
  else if (spec.key === "wrong") drawWrong(ctx, w, h, p);
  return canvas;
}

// ================= KOMPONEN TRACKING =================
AFRAME.registerComponent("asw-target", {
  schema: { index: { type: "int" } },

  init: function () {
    var self = this;
    this.found = false;
    this.needT0 = false;
    this.t0 = 0;
    this.items = null;
    this.potion = null;
    this.mismatch = false;

    this.el.addEventListener("targetFound", function () {
      self.found = true;
      self.refreshVisibility();
      getHint().style.display = "none";
    });

    this.el.addEventListener("targetLost", function () {
      self.found = false;
      getHint().style.display = "block";
    });

    loadFonts().then(function () { self.build(); });
  },

  build: function () {
    var self = this;
    var p = POTIONS.find(function (x) { return x.targetIndex === self.data.index; });
    if (!p) return;
    this.potion = p;
    this.mismatch = !!(selectedId && p.id !== selectedId);

    var group = new THREE.Group();
    this.items = LAYERS.concat([WRONG]).map(function (spec) {
      var holder = {};
      var canvas = drawLayer(spec, p, function () {
        if (holder.tex) holder.tex.needsUpdate = true;
      });
      holder.tex = makeTex(canvas);

      var mat = new THREE.MeshBasicMaterial({
        map: holder.tex,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        opacity: 0
      });
      var mesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.w, spec.h), mat);
      mesh.renderOrder = spec.order;
      mesh.position.set(CLUSTER_X + spec.dx, spec.y, spec.z);
      mesh.scale.setScalar(0.001);
      group.add(mesh);
      return { mesh: mesh, spec: spec };
    });

    this.el.setObject3D("asw-layers", group);
    this.refreshVisibility();
  },

  // Tampilkan set layer yang benar, dan ulangi animasi muncul
  refreshVisibility: function () {
    if (!this.items) return;
    var mismatch = this.mismatch;
    this.items.forEach(function (it) {
      it.mesh.visible = (it.spec.key === "wrong") ? mismatch : !mismatch;
    });
    this.needT0 = true;
  },

  tick: function (time) {
    if (!this.found || !this.items) return;
    if (this.needT0) {
      this.t0 = time;
      this.needT0 = false;
    }
    var t = (time - this.t0) / 1000;
    var sec = time / 1000;

    for (var i = 0; i < this.items.length; i++) {
      var it = this.items[i];
      if (!it.mesh.visible) continue;
      var sp = it.spec;

      var k = Math.min(1, Math.max(0, (t - sp.delay) / 0.45));
      it.mesh.scale.setScalar(Math.max(easeOutBack(k), 0.001));
      it.mesh.material.opacity = Math.min(1, k * 1.6);

      it.mesh.position.set(
        CLUSTER_X + sp.dx,
        sp.y + Math.sin(sec * sp.spd + sp.ph) * sp.amp,
        sp.z + Math.sin(sec * sp.spd * 0.8 + sp.ph) * sp.amp * 0.8
      );
      if (sp.spin) it.mesh.rotation.z = sec * sp.spin;
    }
  }
});
