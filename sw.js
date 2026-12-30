// SAVEPOINT: rede primeiro; o cache é só a reserva para quando não há internet.
// Só GET da mesma origem. O RAWG (api e media.rawg.io) nunca passa por aqui.
"use strict";

var CACHE = "savepoint";

// Baixados na instalação, para a página abrir offline já depois da primeira visita.
// Caminhos relativos ao sw.js: funcionam em usuario.github.io/savepoint/.
var ARQUIVOS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/estilos.css",
  "js/dados.js",
  "js/armazenamento.js",
  "js/foto.js",
  "js/rawg.js",
  "js/transferencia.js",
  "js/pwa.js",
  "js/app.js",
  "img/avatar.svg",
  "img/exemplos/ilhas-carmim.svg",
  "img/exemplos/torre-neon.svg",
  "img/exemplos/monte-aurora.svg",
  "img/icones/favicon.svg",
  "img/icones/icone-192.png",
  "img/icones/icone-512.png",
  "img/icones/maskable-512.png",
  "img/icones/apple-touch-icon.png"
];

self.addEventListener("install", function (evento) {
  self.skipWaiting();
  evento.waitUntil(caches.open(CACHE).then(function (cache) {
    return cache.addAll(ARQUIVOS.map(function (caminho) {
      return new Request(caminho, { cache: "reload" });
    }));
  }));
});

self.addEventListener("activate", function (evento) {
  evento.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", function (evento) {
  var pedido = evento.request;
  if (pedido.method !== "GET" || new URL(pedido.url).origin !== self.location.origin) {
    return;
  }
  // "no-cache": confere com o servidor, para a versão nova aparecer ao recarregar.
  evento.respondWith(fetch(pedido, { cache: "no-cache" }).then(function (resposta) {
    if (resposta.status === 200 && !resposta.redirected) {
      var copia = resposta.clone();
      evento.waitUntil(caches.open(CACHE).then(function (cache) {
        return cache.put(pedido, copia);
      }).catch(function () {}));
    }
    return resposta;
  }, function (falha) {
    return caches.open(CACHE).then(function (cache) {
      return cache.match(pedido, { ignoreSearch: true }).then(function (guardada) {
        if (guardada) {
          return guardada;
        }
        throw falha;
      });
    });
  }));
});
