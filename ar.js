// ================= PENGATURAN UNITY =================
var UNITY_FOLDER = "unity/";
var UNITY_NAME = "aquaries-spell-works";
// ====================================================

var selectedId = new URLSearchParams(location.search).get("potion");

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
      sendUnity("SetVisible", "0");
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

    // Kirim ke Unity (kalau Unity sudah termuat)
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

    this.el.object3D.matrixWorld.decompose(this.pos, this.quat, this.scl);
    var f = function (n) { return n.toFixed(5); };
    sendUnity("SetPose", [
      this.pos.x, this.pos.y, this.pos.z,
      this.quat.x, this.quat.y, this.quat.z, this.quat.w
    ].map(f).join(","));
  }
});

// ================= MUAT UNITY =================
function loadUnity() {
  var canvas = document.getElementById("unity-canvas");
  setStatus("Unity: mencari file...");

  var s = document.createElement("script");
  s.src = UNITY_FOLDER + UNITY_NAME + ".loader.js";

  s.onload = function () {
    setStatus("Unity: memuat 0%");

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
      setStatus("Unity: memuat " + Math.round(progress * 100) + "%");
    }).then(function (u) {
      window.aswUnity = u;
      setStatus("Unity: siap", "#6ee7b7");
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

window.addEventListener("load", loadUnity);
