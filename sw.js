// SAVEPOINT: a casca (HTML, CSS, JS e imagens) é um conjunto versionado, baixado inteiro e servido do cache.
// AO PUBLICAR QUALQUER MUDANÇA num arquivo da lista, troque VERSAO: sem isso quem já instalou não recebe.
// A versão nova é baixada em segundo plano e aparece na abertura seguinte.
// Só GET da mesma origem. O RAWG (api e media.rawg.io) nunca passa por aqui.
"use strict";

var VERSAO = "savepoint-v5";

// Caminhos relativos ao sw.js: funcionam em usuario.github.io/savepoint/.
var ARQUIVOS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "v5/estilos.css",
  "v5/dados.js",
  "v5/regras.js",
  "v5/armazenamento.js",
  "v5/foto.js",
  "v5/rawg.js",
  "v5/transferencia.js",
  "v5/pwa.js",
  "v5/inicio.js",
  "v5/tierlist.js",
  "v5/nota.js",
  "v5/app.js",
  "img/avatar.svg",
  "img/banner.webp",
  "img/logo-azul.svg",
  "img/ui/alca.svg",
  "img/ui/alerta.svg",
  "img/ui/baixar.svg",
  "img/ui/cadeado.svg",
  "img/ui/camadas-azul.svg",
  "img/ui/camadas.svg",
  "img/ui/camera.svg",
  "img/ui/casa-azul.svg",
  "img/ui/casa.svg",
  "img/ui/chave.svg",
  "img/ui/check-branco.svg",
  "img/ui/check.svg",
  "img/ui/compartilhar.svg",
  "img/ui/controle.svg",
  "img/ui/enviar.svg",
  "img/ui/escudo.svg",
  "img/ui/estrela-vazia.svg",
  "img/ui/estrela.svg",
  "img/ui/externo.svg",
  "img/ui/fechar.svg",
  "img/ui/filtros.svg",
  "img/ui/imagem.svg",
  "img/ui/lapis.svg",
  "img/ui/lixeira.svg",
  "img/ui/lupa-cinza.svg",
  "img/ui/lupa.svg",
  "img/ui/mais.svg",
  "img/ui/menos.svg",
  "img/ui/mover.svg",
  "img/ui/ok.svg",
  "img/ui/perfil.svg",
  "img/ui/podio-azul.svg",
  "img/ui/podio.svg",
  "img/ui/seta-direita.svg",
  "img/ui/seta.svg",
  "img/ui/trespontos.svg",
  "img/ui/voltar.svg",
  "img/icones/azul-192.png",
  "img/icones/azul-512.png",
  "img/icones/azul-apple-touch-icon.png",
  "img/icones/azul-favicon.svg",
  "img/icones/azul-maskable-512.png"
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
