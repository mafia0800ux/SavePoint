// Instalação no celular e uso offline. Só em https ou localhost: aberto do disco, nada muda.
(function () {
  "use strict";

  if (!window.isSecureContext || window.location.protocol === "file:") {
    return;
  }
  var manifesto = document.createElement("link");
  manifesto.rel = "manifest";
  manifesto.href = "manifest.webmanifest";
  document.head.appendChild(manifesto);

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {
      // Sem o service worker a página continua funcionando com internet.
    });
  }
  // Pede ao navegador para não apagar os dados quando faltar espaço. A resposta é opcional.
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(function () {});
  }
})();
