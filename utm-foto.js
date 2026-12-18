// UTM nas fotos tiradas na hora (botão "Tirar foto").
// Pega a posição do GPS, converte para UTM (SIRGAS 2000) e grava a UTM, a lat/long e a data/hora na própria imagem,
// porque o WhatsApp apaga a localização escondida das fotos.
(function () {
  var ultimo = null, erro = null, watchId = null;

  function iniciar() {
    if (watchId !== null || !navigator.geolocation) return;
    try {
      watchId = navigator.geolocation.watchPosition(function (p) {
        ultimo = { lat: p.coords.latitude, lon: p.coords.longitude, prec: p.coords.accuracy, t: Date.now() };
        erro = null;
      }, function (e) { erro = e; }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 });
    } catch (e) { erro = e; }
  }

  // Espera até ~12 s por uma posição recente (prefere precisão de até 30 m)
  function posicao(ms) {
    iniciar();
    var fim = Date.now() + (ms || 12000);
    var recente = function () { return ultimo && Date.now() - ultimo.t < 120000; };
    return new Promise(function (res) {
      (function tick() {
        if (recente() && ultimo.prec <= 30) return res(ultimo);
        if (Date.now() >= fim || (erro && erro.code === 1)) return res(recente() ? ultimo : null);
        setTimeout(tick, 400);
      })();
    });
  }

  // Latitude/longitude → UTM (elipsoide GRS80 / SIRGAS 2000)
  function utm(lat, lon) {
    var a = 6378137, f = 1 / 298.257222101, k0 = 0.9996;
    var e2 = f * (2 - f), ep2 = e2 / (1 - e2);
    var zona = Math.floor((lon + 180) / 6) + 1;
    var lon0 = ((zona - 1) * 6 - 180 + 3) * Math.PI / 180;
    var p = lat * Math.PI / 180, l = lon * Math.PI / 180;
    var s = Math.sin(p), c = Math.cos(p), t = Math.tan(p);
    var N = a / Math.sqrt(1 - e2 * s * s), T = t * t, C = ep2 * c * c, A = c * (l - lon0);
    var M = a * ((1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 * e2 * e2 / 256) * p
      - (3 * e2 / 8 + 3 * e2 * e2 / 32 + 45 * e2 * e2 * e2 / 1024) * Math.sin(2 * p)
      + (15 * e2 * e2 / 256 + 45 * e2 * e2 * e2 / 1024) * Math.sin(4 * p)
      - (35 * e2 * e2 * e2 / 3072) * Math.sin(6 * p));
    var E = k0 * N * (A + (1 - T + C) * Math.pow(A, 3) / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * Math.pow(A, 5) / 120) + 500000;
    var Nn = k0 * (M + N * t * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4) / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * Math.pow(A, 6) / 720));
    if (lat < 0) Nn += 10000000;
    var bandas = "CDEFGHJKLMNPQRSTUVWXX";
    var banda = lat >= -80 && lat <= 84 ? bandas[Math.floor((lat + 80) / 8)] : "";
    return { zona: zona, banda: banda, e: Math.round(E), n: Math.round(Nn) };
  }

  function textoUTM(pos) {
    var u = utm(pos.lat, pos.lon);
    return "UTM " + u.zona + u.banda + "  " + u.e + " E  " + u.n + " N";
  }

  function avisar(msg) { if (typeof window.toast === "function") window.toast(msg); }

  function dataHora(d) {
    var z = function (n) { return String(n).padStart(2, "0"); };
    return z(d.getDate()) + "/" + z(d.getMonth() + 1) + "/" + d.getFullYear() + " " + z(d.getHours()) + ":" + z(d.getMinutes()) + ":" + z(d.getSeconds());
  }

  // Desenha a faixa com UTM, lat/long e data/hora na parte de baixo da foto
  function carimbar(file) {
    var quando = new Date();
    var demorou = setTimeout(function () { avisar("Obtendo localização do GPS…"); }, 800);
    return posicao().then(function (pos) {
      clearTimeout(demorou);
      return new Promise(function (resolve) {
        var img = new Image(), url = URL.createObjectURL(file);
        img.onload = function () {
          var w = img.width, h = img.height;
          var linhas = pos
            ? [textoUTM(pos), "Lat " + pos.lat.toFixed(6) + "   Long " + pos.lon.toFixed(6) + "   (±" + Math.round(pos.prec) + " m)", dataHora(quando)]
            : ["UTM: GPS indisponível", dataHora(quando)];
          var fs = Math.max(14, Math.round(Math.min(w, h) / 28)), lh = Math.round(fs * 1.35), pad = Math.round(fs * 0.7);
          var faixa = linhas.length * lh + pad * 2;
          var c = document.createElement("canvas"); c.width = w; c.height = h;
          var ctx = c.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(0, h - faixa, w, faixa);
          ctx.fillStyle = "#fff"; ctx.textBaseline = "top";
          linhas.forEach(function (txt, i) {
            ctx.font = (i === 0 ? "bold " : "") + (i === 0 ? fs : Math.round(fs * 0.85)) + "px sans-serif";
            ctx.fillText(txt, pad, h - faixa + pad + i * lh, w - pad * 2);
          });
          URL.revokeObjectURL(url);
          c.toBlob(function (b) {
            if (!b) return resolve(file);
            resolve(new File([b], (file.name || "foto").replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }));
          }, "image/jpeg", 0.85);
          avisar(pos ? "Foto com " + textoUTM(pos) : "Sem sinal de GPS: a foto saiu sem UTM. Confira se a localização está ligada.");
        };
        img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
        img.src = url;
      });
    });
  }

  // Ao tocar em "Tirar foto", já começa a buscar o GPS (o pedido de permissão aparece aqui na primeira vez)
  document.addEventListener("click", function (e) {
    var lab = e.target.closest && e.target.closest("label");
    if (lab && lab.querySelector("input[type=file][capture]")) iniciar();
  }, true);

  window.UTMFoto = { iniciar: iniciar, carimbar: carimbar, utm: utm };
})();
