// ================= PENGATURAN =================
var USE_UNITY = false;            // true = nyalakan lagi layer Unity (objek 3D)
var UNITY_FOLDER = "unity/";
var UNITY_NAME = "aquaries-spell-works";
var VERSI = "v7";

var CARD_GAP = 0.15;      // jarak kartu dari tepi sticker (1 = selebar sticker)
var CARD_REF_PX = 170;    // lebar sticker di layar saat kartu berukuran normal
var CARD_MIN = 0.55;      // batas terkecil skala kartu
var CARD_MAX = 1.3;       // batas terbesar skala kartu
// ==============================================

var selectedId = new URLSearchParams(location.search).get("potion");

function getHud() { return document.getElementById("hud"); }
function getHint() { return document.getElementById("hint"); }

// ---------- Label status Unity (hanya dipakai kalau USE_UNITY = true) ----------
var statusEl = null;
function setStatus(text, color) {
  if (!statusEl) {
    statusEl = document.createElement("div");
    statusEl.style.cssText =
      "position:fixed;top:12px;right:12px;z-index:30;padding:6px 10px;" +
      "border-radius:8px;background:rgba(0,0,0,.7);color:#fff;" +
      "font:12px system-ui,sans-serif;max-width:55%;pointer-events:none;";
    document.body.appendChild(statusEl);
  }
  statusEl.style.color = color || "#fff";
  statusEl.textContent = text;
}

function sendUnity(method, value) {
  if (window.aswUnity) {
    window.aswUnity.SendMessage("ARBridge", method, value);
    return true;
  }
  return false;
}

// ---------- Isi kartu ----------
function showCard(index) {
  var p = POTIONS.find(function (x) { return x.targetIndex === index; });
  if (!p) return;

  var hud = getHud();
  hud.style.setProperty("--c", p.color);

  if (selectedId && p.id !== selectedId) {
    hud.innerHTML =
      '<h2>Sticker lain</h2>' +
      '<p class="desc">Ini ' + p.name + ', bukan potion pilihanmu.</p>';
  } else {
    var icon = p.icon ? '<img src="' + p.icon + '" alt="" />' : (p.emoji || "\uD83E\uDDEA");
    hud.innerHTML =
      '<div class="frame">' + icon + '</div>' +
      '<h2>' + p.name + '</h2>' +
      '<p class="habitat">' + p.habitat + '</p>' +
      '<p class="desc">' + p.desc + '</p>' +
      '<div class="warn"><span class="skull">\u2620</span><span>' + p.warning + '</span></div>';
  }

  // Sembunyikan dulu sampai posisinya valid (supaya tidak muncul di pojok)
  hud.style.visibility = "hidden";
  hud.style.display = "block";
  getHint().style.display = "none";
}

function hideCard() {
  var hud = getHud();
  hud.style.display = "none";
  hud.style.visibility = "hidden";
  getHint().style.display = "block";
}

// Ambil lebar sticker (piksel) dari data MindAR, sebagai cadangan untuk Unity
function getMarkerWidth(sceneEl, index) {
  try {
    var sys = sceneEl.systems["mindar-image-system"];
    var md = sys && sys.controller && sys.controller.markerDimensions;
    if (md && md[index] && md[index][0] > 0) return md[index][0];
  } catch (e) {}
  return 0;
}

// ================= KOMPONEN TRACKING =================
AFRAME.registerComponent("asw-target", {
  schema: { index: { type: "int" } },

  init: function () {
    this.v = new THREE.Vector3();
    this.pos = new THREE.Vector3();
    this.quat = new THREE.Quaternion();
    this.scl = new THREE.Vector3();
    this.found = false;
    this.first = true;
    this.sx = 0; this.sy = 0; this.sk = 1;
    this.lastFov = 0;
    this.unityShown = false;

    this.el.addEventListener("targetFound", function () {
      this.found = true;
      this.first = true;
      this.unityShown = false;
      showCard(this.data.index);
    }.bind(this));

    this.el.addEventListener("targetLost", function () {
      this.found = false;
      this.unityShown = false;
      hideCard();
      sendUnity("SetVisible", "0");
    }.bind(this));
  },

  // Titik di sumbu horizontal sticker (lx = 0 pusat, 0.5 tepi kanan) -> koordinat layar
  edge: function (lx) {
    this.v.set(lx, 0, 0);
    this.el.object3D.localToWorld(this.v);
    this.v.project(this.el.sceneEl.camera);
    return {
      x: (this.v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-this.v.y * 0.5 + 0.5) * window.innerHeight
    };
  },

  placeCard: function () {
    var hud = getHud();
    var W = hud.offsetWidth, H = hud.offsetHeight;
    if (!W || !H) return;

    var R = this.edge(0.5 + CARD_GAP);
    var L = this.edge(-0.5 - CARD_GAP);

    // Lewati frame yang posisinya belum valid
    if (!isFinite(R.x) || !isFinite(R.y) || !isFinite(L.x) || !isFinite(L.y)) return;

    // Ukuran sticker di layar -> skala kartu
    var stickerPx = Math.sqrt(Math.pow(R.x - L.x, 2) + Math.pow(R.y - L.y, 2)) / (1 + 2 * CARD_GAP);
    var k = Math.max(CARD_MIN, Math.min(CARD_MAX, stickerPx / CARD_REF_PX));
    if (!isFinite(k)) return;

    // Kanan botol; pindah ke kiri kalau tidak muat di kanan
    var side = "right";
    if (R.x + W * k > window.innerWidth - 8 && L.x - W * k > 8) side = "left";

    var anchor = (side === "right") ? R : L;
    var x = (side === "right") ? anchor.x : anchor.x - W;
    if (side === "right") x = Math.min(x, window.innerWidth - W * k - 8);

    var yc = Math.max(H * k / 2 + 8, Math.min(anchor.y, window.innerHeight - H * k / 2 - 8));
    var y = yc - H / 2;
    if (!isFinite(x) || !isFinite(y)) return;

    // Haluskan gerakan supaya tidak bergetar
    if (this.first || !isFinite(this.sx) || !isFinite(this.sy) || !isFinite(this.sk)) {
      this.sx = x; this.sy = y; this.sk = k;
      this.first = false;
    } else {
      var a = 0.35;
      this.sx += (x - this.sx) * a;
      this.sy += (y - this.sy) * a;
      this.sk += (k - this.sk) * a;
    }

    hud.style.transformOrigin = (side === "right") ? "left center" : "right center";
    hud.style.transform =
      "translate(" + this.sx.toFixed(1) + "px," + this.sy.toFixed(1) + "px) scale(" + this.sk.toFixed(3) + ")";
    hud.style.visibility = "visible";
  },

  sendPose: function () {
    if (!window.aswUnity) return;
    var cam = this.el.sceneEl.camera;

    if (!this.unityShown) {
      this.unityShown = sendUnity("SetVisible", "1");
    }

    var fov = 2 * Math.atan(1 / cam.projectionMatrix.elements[5]) * 180 / Math.PI;
    if (Math.abs(fov - this.lastFov) > 0.01) {
      sendUnity("SetFov", fov.toFixed(3));
      this.lastFov = fov;
    }

    // Ubah satuan: piksel gambar -> lebar sticker
    this.el.object3D.matrixWorld.decompose(this.pos, this.quat, this.scl);
    var s = this.scl.x;
    if (!(s > 2)) {
      var w = getMarkerWidth(this.el.sceneEl, this.data.index);
      if (w > 0) s = w;
    }
    if (!(s > 0)) return;

    var f = function (n) { return n.toFixed(5); };
    sendUnity("SetPose", [
      this.pos.x / s, this.pos.y / s, this.pos.z / s,
      this.quat.x, this.quat.y, this.quat.z, this.quat.w
    ].map(f).join(","));
  },

  tick: function () {
    if (!this.found) return;
    this.placeCard();
    this.sendPose();
  }
});

// ================= MUAT UNITY (hanya kalau USE_UNITY = true) =================
function loadUnity() {
  var canvas = document.getElementById("unity-canvas");
  setStatus("Unity: mencari file... " + VERSI);

  var s = document.createElement("script");
  s.src = UNITY_FOLDER + UNITY_NAME + ".loader.js";

  s.onload = function () {
    setStatus("Unity: memuat 0% " + VERSI);

    createUnityInstance(canvas, {
      dataUrl: UNITY_FOLDER + UNITY_NAME + ".data",
      frameworkUrl: UNITY_FOLDER + UNITY_NAME + ".framework.js",
      codeUrl: UNITY_FOLDER + UNITY_NAME + ".wasm",
      companyName: "gosze",
      productName: UNITY_NAME,
      productVersion: "0.1",
      devicePixelRatio: 1,
      webglContextAttributes: { alpha: true, premultipliedAlpha: true }
    }, function (progress) {
      setStatus("Unity: memuat " + Math.round(progress * 100) + "% " + VERSI);
    }).then(function (u) {
      window.aswUnity = u;
      setStatus("Unity: siap " + VERSI, "#6ee7b7");
      var p = POTIONS.find(function (x) { return x.id === selectedId; });
      if (p) u.SendMessage("ARBridge", "SetColor", p.color);
    }).catch(function (err) {
      setStatus("Unity ERROR: " + err, "#fca5a5");
      console.warn("Unity gagal dimuat:", err);
    });
  };

  s.onerror = function () {
    setStatus("Unity: file loader tidak ditemukan", "#fca5a5");
  };

  document.body.appendChild(s);
}

if (USE_UNITY) {
  window.addEventListener("load", loadUnity);
}
