// ================= PENGATURAN UNITY =================
var UNITY_FOLDER = "unity/";
var UNITY_NAME = "aquaries-spell-works";
var VERSI = "v5";
// ====================================================

var params = new URLSearchParams(location.search);
var selectedId = params.get("potion");
var DEBUG = params.get("debug"); // "1" = orb dipaksa tampil, "2" = tampilkan angka pose

function getHud() { return document.getElementById("hud"); }
function getHint() { return document.getElementById("hint"); }

// ---------- Label status Unity (pojok kanan atas) ----------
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

// ---------- Label debug (pojok kiri bawah) ----------
var dbgEl = null;
function setDebug(text) {
  if (!dbgEl) {
    dbgEl = document.createElement("div");
    dbgEl.style.cssText =
      "position:fixed;bottom:50px;left:12px;z-index:30;padding:6px 10px;" +
      "border-radius:8px;background:rgba(0,0,0,.7);color:#fde68a;" +
      "font:12px system-ui,sans-serif;pointer-events:none;";
    document.body.appendChild(dbgEl);
  }
  dbgEl.textContent = text;
}

function sendUnity(method, value) {
  if (window.aswUnity) {
    window.aswUnity.SendMessage("ARBridge", method, value);
    return true;
  }
  return false;
}

function showHud(index) {
  var p = POTIONS.find(function (x) { return x.targetIndex === index; });
  if (!p) return;

  var hud = getHud();
  hud.style.borderColor = p.color;

  if (p.id !== selectedId) {
    hud.innerHTML = "<h2>Sticker lain</h2><p>Ini " + p.name + ", bukan potion pilihanmu.</p>";
  } else {
    var stats = Object.entries(p.stats).map(function (e) {
      return "<p><b>" + e[0] + ":</b> " + e[1] + "</p>";
    }).join("");
    hud.innerHTML = "<h2>" + p.name + "</h2><p>" + p.desc + "</p>" + stats;
  }
  hud.style.display = "block";
  getHint().style.display = "none";
}

function hideHud() {
  getHud().style.display = "none";
  getHint().style.display = "block";
}

// Ambil lebar sticker (piksel) dari data MindAR, sebagai cadangan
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
    this.lastFov = 0;
    this.unityShown = false;

    this.el.addEventListener("targetFound", function () {
      this.found = true;
      this.unityShown = false;
      showHud(this.data.index);
    }.bind(this));

    this.el.addEventListener("targetLost", function () {
      this.found = false;
      this.unityShown = false;
      hideHud();
      if (DEBUG !== "1") sendUnity("SetVisible", "0");
    }.bind(this));
  },

  tick: function () {
    if (!this.found) return;

    var hud = getHud();
    var cam = this.el.sceneEl.camera;

    // Posisi kartu HTML: 1.2 lebar sticker ke kanan
    this.v.set(1.2, 0, 0);
    this.el.object3D.localToWorld(this.v);
    this.v.project(cam);

    var x = (this.v.x * 0.5 + 0.5) * window.innerWidth;
    var y = (-this.v.y * 0.5 + 0.5) * window.innerHeight;
    x = Math.min(x, window.innerWidth - hud.offsetWidth - 8);
    y = Math.max(8, Math.min(y - hud.offsetHeight / 2, window.innerHeight - hud.offsetHeight - 8));
    hud.style.transform = "translate(" + x + "px, " + y + "px)";

    // Mode tes 1: orb dipaksa tampil, tracking tidak dikirim ke Unity
    if (DEBUG === "1") return;
    if (!window.aswUnity) return;

    // Kirim perintah "tampilkan" sampai Unity benar-benar menerimanya
    if (!this.unityShown) {
      this.unityShown = sendUnity("SetVisible", "1");
    }

    var fov = 2 * Math.atan(1 / cam.projectionMatrix.elements[5]) * 180 / Math.PI;
    if (Math.abs(fov - this.lastFov) > 0.01) {
      sendUnity("SetFov", fov.toFixed(3));
      this.lastFov = fov;
    }

    // Ambil pose, lalu ubah satuan: piksel gambar -> lebar sticker
    this.el.object3D.matrixWorld.decompose(this.pos, this.quat, this.scl);
    var s = this.scl.x;
    var sumber = "matrix";
    if (!(s > 2)) {
      var w = getMarkerWidth(this.el.sceneEl, this.data.index);
      if (w > 0) { s = w; sumber = "mindar"; }
    }
    if (!(s > 0)) return;

    var px = this.pos.x / s;
    var py = this.pos.y / s;
    var pz = this.pos.z / s;

    var f = function (n) { return n.toFixed(5); };
    sendUnity("SetPose", [
      px, py, pz,
      this.quat.x, this.quat.y, this.quat.z, this.quat.w
    ].map(f).join(","));

    // Mode tes 2: tampilkan angka pose
    if (DEBUG === "2") {
      setDebug(VERSI + " | pos x=" + px.toFixed(2) + " y=" + py.toFixed(2) +
               " z=" + pz.toFixed(2) + " | scl=" + this.scl.x.toFixed(2) +
               " (" + sumber + ", s=" + s.toFixed(1) + ")");
    }
  }
});

// ================= MUAT UNITY =================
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

      // Mode tes 1: paksa orb muncul di depan kamera tanpa tracking
      if (DEBUG === "1") {
        setTimeout(function () {
          u.SendMessage("ARBridge", "SetFov", "60");
          u.SendMessage("ARBridge", "SetPose", "0,0,-3,0,0,0,1");
          u.SendMessage("ARBridge", "SetVisible", "1");
          setDebug("MODE TES 1: orb dipaksa tampil");
        }, 1500);
      }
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

window.addEventListener("load", loadUnity);
