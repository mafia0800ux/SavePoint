// SAVEPOINT: a casca (HTML, CSS, JS e imagens) é um conjunto versionado, baixado inteiro e servido do cache.
// AO PUBLICAR QUALQUER MUDANÇA num arquivo da lista, troque VERSAO: sem isso quem já instalou não recebe.
// A versão nova é baixada em segundo plano e aparece na abertura seguinte.
// Só GET da mesma origem. O RAWG (api e media.rawg.io) nunca passa por aqui.
"use strict";

var VERSAO = "savepoint-v3";

// Caminhos relativos ao sw.js: funcionam em usuario.github.io/savepoint/.
var ARQUIVOS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "v3/estilos.css",
  "v3/dados.js",
  "v3/regras.js",
  "v3/armazenamento.js",
  "v3/foto.js",
  "v3/rawg.js",
  "v3/transferencia.js",
  "v3/pwa.js",
  "v3/inicio.js",
  "v3/tierlist.js",
  "v3/nota.js",
  "v3/app.js",
  "img/avatar.svg",
  "img/logo.svg",
  "img/banner.webp",
  "img/ui/alca.svg",
  "img/ui/camadas-azul.svg",
  "img/ui/camadas.svg",
  "img/ui/casa-azul.svg",
  "img/ui/casa.svg",
  "img/ui/check-branco.svg",
  "img/ui/check.svg",
  "img/ui/estrela-vazia.svg",
  "img/ui/estrela.svg",
  "img/ui/fechar.svg",
  "img/ui/filtros.svg",
  "img/ui/lapis.svg",
  "img/ui/lupa.svg",
  "img/ui/mais.svg",
  "img/ui/podio-azul.svg",
  "img/ui/podio.svg",
  "img/ui/seta.svg",
  "img/ui/trespontos.svg",
  "img/icones/favicon.svg",
  "img/icones/icone-192.png",
  "img/icones/icone-512.png",
  "img/icones/maskable-512.png",
  "img/icones/apple-touch-icon.png"
];

// Tudo ou nada: se um arquivo falhar, esta versão não é instalada e a anterior continua valendo.
self.addEventListener("install", function (evento) {
  self.skipWaiting();
  evento.waitUntil(caches.open(VERSAO).then(function (cache) {
    return cache.addAll(ARQUIVOS.map(function (caminho) {
      return new Request(caminho, { cache: "reload" });
    }));
  }));
});

// O cache "savepoint", da v2, fica: uma página antiga ainda aberta pode precisar dele.
self.addEventListener("activate", function (evento) {
  evento.waitUntil(caches.keys().then(function (nomes) {
    return Promise.all(nomes.filter(function (nome) {
      return nome.indexOf("savepoint-v") === 0 && nome !== VERSAO;
    }).map(function (nome) {
      return caches.delete(nome);
    }));
  }).then(function () {
    return self.clients.claim();
  }));
});

// Nada é gravado aqui: um arquivo solto nunca se mistura ao conjunto em uso.
self.addEventListener("fetch", function (evento) {
  var pedido = evento.request;
  if (pedido.method !== "GET" || new URL(pedido.url).origin !== self.location.origin) {
    return;
  }
  var opcoes = { ignoreSearch: true, ignoreVary: true };
  evento.respondWith(caches.open(VERSAO).then(function (cache) {
    return cache.match(pedido, opcoes);
  }).then(function (guardada) {
    return guardada || fetch(pedido, { cache: "no-cache" }).catch(function (falha) {
      return caches.match(pedido, opcoes).then(function (antiga) {
        if (antiga) {
          return antiga;
        }
        throw falha;
      });
    });
  }));
});
