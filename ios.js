// Ajustes para iPhone/iPad (Safari e app pela "Tela de Início").
(function () {
  var ua = navigator.userAgent || "";
  var iOS = /iP(hone|ad|od)/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  window.IOS = iOS;
  window.IOS_INSTALADO = !!(navigator.standalone || (window.matchMedia && matchMedia("(display-mode: standalone)").matches));

  // Entalhe e barra de baixo do iPhone: soma a área segura ao espaço do topo e da barra de botões
  function ajustarBordas() {
    var h = document.querySelector("header");
    if (h && !h.dataset.seguro) {
      var p = parseFloat(getComputedStyle(h).paddingTop) || 0;
      h.style.paddingTop = "calc(" + p + "px + env(safe-area-inset-top))";
      h.dataset.seguro = "1";
    }
    var b = document.querySelector(".bar");
    if (b && !b.dataset.seguro) {
      var q = parseFloat(getComputedStyle(b).paddingBottom) || 0;
      b.style.paddingBottom = "calc(" + q + "px + env(safe-area-inset-bottom))";
      b.dataset.seguro = "1";
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ajustarBordas);
  else ajustarBordas();

  // O Safari só deixa compartilhar logo depois de um toque. Quando a preparação das fotos/arquivos demora,
  // ele recusa ("NotAllowedError"). Nesse caso, mostra um botão "Enviar agora" para um toque novo.
  if (navigator.share) {
    var original = navigator.share.bind(navigator);
    navigator.share = function (dados) {
      return original(dados).catch(function (e) {
        if (!e || e.name !== "NotAllowedError") throw e;
        return pedirToque(dados, original);
      });
    };
  }

  function pedirToque(dados, original) {
    return new Promise(function (ok, falha) {
      var fundo = document.createElement("div");
      fundo.id = "ios-enviar";
      fundo.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:24px";
      fundo.innerHTML =
        '<div style="background:#fff;border-radius:16px;padding:20px;max-width:340px;width:100%;text-align:center;font:16px system-ui,-apple-system,sans-serif;color:#1d2433">' +
        '<div style="font-weight:800;font-size:1.1rem;margin-bottom:6px">Pronto para enviar</div>' +
        '<div style="color:#5b6475;margin-bottom:16px">Toque no botão e escolha o WhatsApp.</div>' +
        '<button type="button" data-a="enviar" style="width:100%;border:none;border-radius:12px;padding:15px;font:inherit;font-weight:800;background:#1fa855;color:#fff">📤 Enviar agora</button>' +
        '<button type="button" data-a="cancelar" style="width:100%;margin-top:8px;border:none;background:none;color:#5b6475;font:inherit;padding:8px">Cancelar</button></div>';
      fundo.querySelector('[data-a="enviar"]').onclick = function () {
        fundo.remove();
        // aproveita o toque para copiar o texto (o WhatsApp do iPhone costuma ignorar o texto junto com fotos)
        if (dados && dados.text && navigator.clipboard) navigator.clipboard.writeText(dados.text).catch(function () {});
        original(dados).then(ok, falha);
      };
      fundo.querySelector('[data-a="cancelar"]').onclick = function () {
        fundo.remove();
        var e = new Error("Cancelado"); e.name = "AbortError"; falha(e);
      };
      document.body.appendChild(fundo);
    });
  }
})();
