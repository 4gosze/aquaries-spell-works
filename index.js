window.addEventListener("load", function () {
  var grid = document.getElementById("grid");
  POTIONS.forEach(function (p) {
    var d = document.createElement("div");
    d.className = "card";
    d.innerHTML = '<div class="dot" style="background:' + p.color + '"></div><b>' + p.name + "</b>";
    d.onclick = function () { location.href = "ar.html?potion=" + p.id; };
    grid.appendChild(d);
  });
});