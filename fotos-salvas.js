// Fotos anexadas ficam guardadas no aparelho (IndexedDB) até o Limpar ou o envio.
// Assim, se o Android fechar o app enquanto a câmera está aberta, as fotos voltam quando o formulário reabre.
// Também recebe do app (DEOP-APOIO 1.9+) a foto que voltou da câmera depois desse fechamento.
(function () {
  var BANCO = "deop-fotos", LOJA = "fotos";
  function abrir() {
    return new Promise(function (ok, erro) {
      if (!window.indexedDB) return erro(new Error("sem IndexedDB"));
      var r = indexedDB.open(BANCO, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(LOJA); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { erro(r.error); };
    });
  }
  function guardar(chave, itens) {
    return abrir().then(function (db) {
      return new Promise(function (ok) {
        var tx = db.transaction(LOJA, "readwrite");
        if (itens && itens.length) tx.objectStore(LOJA).put(itens.map(function (i) { return { slot: i.slot || "", blob: i.blob, tipo: i.blob.type || "image/jpeg" }; }), chave);
        else tx.objectStore(LOJA).delete(chave);
        tx.oncomplete = tx.onerror = function () { db.close(); ok(); };
      });
    }).catch(function () {});
  }
  function ler(chave) {
    return abrir().then(function (db) {
      return new Promise(function (ok) {
        var r = db.transaction(LOJA).objectStore(LOJA).get(chave);
        r.onsuccess = function () { db.close(); ok((r.result || []).map(function (i) { return { slot: i.slot, blob: new File([i.blob], "foto.jpg", { type: i.tipo || "image/jpeg" }) }; })); };
        r.onerror = function () { db.close(); ok([]); };
      });
    }).catch(function () { return []; });
  }
  // Foto que o app guardou ao voltar da câmera/galeria
  var receber = null, buscando = false;
  function buscarPendentes() {
    if (!receber || buscando || !window.AndroidApp || typeof AndroidApp.fotoPendente !== "function") return;
    buscando = true;
    try {
      var s;
      while ((s = AndroidApp.fotoPendente())) {
        var camera = s.charAt(0) === "c", b64 = s.slice(2), bin = atob(b64), bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        receber(new File([bytes], "foto.jpg", { type: "image/jpeg" }), camera);
      }
    } catch (e) {}
    buscando = false;
  }
  window.__fotoPendente = buscarPendentes;
  window.FotosSalvas = {
    guardar: guardar,
    ler: ler,
    receberDoApp: function (fn) { receber = fn; buscarPendentes(); }
  };
})();
