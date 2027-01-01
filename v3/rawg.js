window.SAVEPOINT = window.SAVEPOINT || {};
window.SAVEPOINT.rawg = (function () {
  "use strict";

  // Nada daqui vai para o console: a URL da requisição leva a chave.
  var API = "https://api.rawg.io/api/games";
  // Sem chave própria, a busca passa pelo Worker (worker/). Trocar SUBDOMINIO depois do deploy.
  var PROXY = "https://savepoint-rawg.mafia0800ux.workers.dev";
  var TEMPO_LIMITE_MS = 8000;
  var LIMITE_MES = 18000; // 90% dos 20 mil do plano gratuito
  var VALIDADE_CACHE_MS = 30 * 24 * 60 * 60 * 1000;
  var MAX_BUSCAS = 50;
  var MAX_RESULTADOS = 6;
  var MAX_CHAVE = 100;
  var MAX_BUSCA_PROXY = 100; // em code points, como o Worker conta

  var armazenamento = window.SAVEPOINT.armazenamento;

  // Estado só desta sessão.
  var pausado = false; // o RAWG respondeu 429
  var recusadaNaMemoria = false; // vale quando a recusa não pode ser gravada
  var falhasCors = 0;
  var usoNaMemoria = 0; // vale quando o contador não pode ser gravado
  var proxyParado = null; // código que pausou o proxy

  function reiniciarSessao() {
    pausado = false;
    falhasCors = 0;
    recusadaNaMemoria = false;
  }

  function chaveRecusada() {
    return recusadaNaMemoria || armazenamento.chaveRecusada();
  }

  function temChave() {
    return armazenamento.lerChave() !== "";
  }

  // Por file:// o proxy não aceita a origem: só com chave própria.
  function podeBuscar() {
    return temChave() || window.location.protocol !== "file:";
  }

  function salvarChave(texto) {
    var chave = texto.trim();
    if (!chave || chave.length > MAX_CHAVE || /\s/.test(chave)) {
      return false;
    }
    if (!armazenamento.salvarChave(chave)) {
      return false;
    }
    reiniciarSessao();
    return true;
  }

  function apagarChave() {
    reiniciarSessao();
    return armazenamento.apagarChave();
  }

  function mesAtual() {
    return new Date().toISOString().slice(0, 7); // UTC
  }

  function usoDoMes() {
    var uso = armazenamento.lerUso();
    var salvo = uso && uso.mes === mesAtual() && Number.isInteger(uso.total) && uso.total > 0 ? uso.total : 0;
    return Math.max(salvo, usoNaMemoria);
  }

  // Soma antes de pedir: uma requisição que falha também pode ter sido contada pelo RAWG.
  function registrarUso() {
    var total = usoDoMes();
    if (total >= LIMITE_MES) {
      return false;
    }
    if (!armazenamento.gravarUso({ mes: mesAtual(), total: total + 1 })) {
      usoNaMemoria = total + 1;
    }
    return true;
  }

  function urlDeImagem(texto) {
    if (typeof texto !== "string") {
      return null;
    }
    var url;
    try {
      url = new URL(texto);
    } catch (falha) {
      return null;
    }
    return url.protocol === "https:" && url.host === "media.rawg.io" && !url.username && !url.password ? url : null;
  }

  // { nome, miniatura, original } a partir de um item da API ou do cache; null se não servir.
  function sugestao(nome, imagem) {
    if (typeof nome !== "string") {
      return null;
    }
    var limpo = armazenamento.cortarTitulo(armazenamento.limparTitulo(nome));
    if (!limpo) {
      return null;
    }
    var url = urlDeImagem(imagem);
    var item = { nome: limpo, original: url ? url.href : null, miniatura: url ? url.href : null };
    if (url && /^\/media\/(?!resize\/|crop\/)/.test(url.pathname)) {
      item.miniatura = url.origin + url.pathname.replace("/media/", "/media/resize/420/-/");
    }
    return item;
  }

  // Lista de sugestões do corpo da resposta; null se ele não servir.
  function itensDe(corpo) {
    if (!corpo || !Array.isArray(corpo.results)) {
      return null;
    }
    var itens = corpo.results.slice(0, MAX_RESULTADOS).map(function (item) {
      return item ? sugestao(item.name, item.background_image) : null;
    }).filter(Boolean);
    // "Nenhum resultado" só quando a lista do RAWG veio vazia.
    return corpo.results.length && !itens.length ? null : itens;
  }

  // Busca pelo Worker, sem chave: não conta uso nem marca recusa. Rejeita com "proxy-limite",
  // "proxy-cota" (pausam o proxy até recarregar), "proxy-fora", "rede" ou "abortado".
  function pedirProxy(texto, sinal) {
    if (sinal && sinal.aborted) {
      return Promise.reject("abortado");
    }
    if (proxyParado) {
      return Promise.reject(proxyParado);
    }
    var controle = new AbortController();
    var relogio = setTimeout(abortar, TEMPO_LIMITE_MS);
    function abortar() {
      controle.abort();
    }
    if (sinal) {
      sinal.addEventListener("abort", abortar);
    }
    function encerrar() {
      clearTimeout(relogio);
      if (sinal) {
        sinal.removeEventListener("abort", abortar);
      }
    }

    var url = PROXY + "/games?search=" + encodeURIComponent(Array.from(texto).slice(0, MAX_BUSCA_PROXY).join(""));
    return window.fetch(url, { signal: controle.signal, credentials: "omit", referrerPolicy: "no-referrer" }).then(function (resposta) {
      if (resposta.status === 429) {
        throw "proxy-limite";
      }
      return resposta.json().then(function (corpo) {
        if (resposta.status === 503 && corpo && corpo.erro === "cota") {
          throw "proxy-cota";
        }
        var itens = resposta.status === 200 ? itensDe(corpo) : null;
        if (!itens) {
          throw "proxy-fora";
        }
        return itens;
      });
    }).then(function (itens) {
      encerrar();
      return itens;
    }).catch(function (erro) {
      encerrar();
      if (sinal && sinal.aborted) {
        throw "abortado";
      }
      // Sem conexão o proxy não é o problema: não pausa.
      if (window.navigator.onLine === false) {
        throw "rede";
      }
      // Só o limite e a cota pausam; uma falha passageira deixa a próxima busca tentar.
      if (erro === "proxy-limite" || erro === "proxy-cota") {
        proxyParado = erro;
        throw erro;
      }
      throw "proxy-fora";
    });
  }

  // Faz uma requisição. Rejeita com "limite", "recusada", "pausa", "servidor", "tempo", "rede",
  // "desligado" ou "abortado".
  function pedir(texto, sinal) {
    if (sinal && sinal.aborted) {
      return Promise.reject("abortado");
    }
    // Chave recusada: nada sai até ela ser trocada ou apagada.
    if (chaveRecusada()) {
      return Promise.reject("recusada");
    }
    if (!registrarUso()) {
      return Promise.reject("limite");
    }
    var controle = new AbortController();
    var estourou = false;
    var respondeu = false;
    var relogio = setTimeout(function () {
      estourou = true;
      controle.abort();
    }, TEMPO_LIMITE_MS);
    function abortar() {
      controle.abort();
    }
    if (sinal) {
      sinal.addEventListener("abort", abortar);
    }
    function encerrar() {
      clearTimeout(relogio);
      if (sinal) {
        sinal.removeEventListener("abort", abortar);
      }
    }

    var chaveUsada = armazenamento.lerChave();
    var url = API + "?search=" + encodeURIComponent(texto) + "&page_size=" + MAX_RESULTADOS +
      "&key=" + encodeURIComponent(chaveUsada);

    return window.fetch(url, { signal: controle.signal, credentials: "omit", referrerPolicy: "no-referrer" }).then(function (resposta) {
      respondeu = true;
      falhasCors = 0;
      if (resposta.status === 401 || resposta.status === 403) {
        // Uma resposta atrasada não marca a chave que foi salva depois.
        if (armazenamento.lerChave() === chaveUsada && !armazenamento.marcarRecusada()) {
          recusadaNaMemoria = true;
        }
        throw "recusada";
      }
      if (resposta.status === 429) {
        pausado = true;
        throw "pausa";
      }
      if (resposta.status !== 200) {
        throw "servidor";
      }
      return resposta.json();
    }).then(function (corpo) {
      encerrar();
      var itens = itensDe(corpo);
      if (!itens) {
        throw "servidor";
      }
      return itens;
    }).catch(function (erro) {
      encerrar();
      if (typeof erro === "string") {
        throw erro;
      }
      if (estourou) {
        throw "tempo";
      }
      if (sinal && sinal.aborted) {
        throw "abortado";
      }
      if (respondeu) {
        throw "servidor";
      }
      // O navegador não diz se foi CORS ou rede; sem conexão não conta como CORS.
      if (window.navigator.onLine === false) {
        throw "rede";
      }
      falhasCors += 1;
      throw falhasCors >= 2 ? "desligado" : "rede";
    });
  }

  function doCache(chave) {
    var achada = armazenamento.lerBuscas().filter(function (busca) {
      return busca && busca.texto === chave && Date.now() - busca.quando < VALIDADE_CACHE_MS && Array.isArray(busca.itens);
    })[0];
    if (!achada) {
      return null;
    }
    return achada.itens.map(function (item) {
      return item ? sugestao(item.nome, item.original) : null;
    }).filter(Boolean);
  }

  function guardarNoCache(chave, itens) {
    var outras = armazenamento.lerBuscas().filter(function (busca) {
      return busca && busca.texto !== chave && Date.now() - busca.quando < VALIDADE_CACHE_MS;
    });
    outras.unshift({
      texto: chave,
      quando: Date.now(),
      itens: itens.map(function (item) {
        return { nome: item.nome, original: item.original };
      })
    });
    armazenamento.gravarBuscas(outras.slice(0, MAX_BUSCAS));
  }

  function buscar(texto, sinal) {
    if (!podeBuscar()) {
      return Promise.reject("sem-chave");
    }
    var comChave = temChave();
    if (comChave && chaveRecusada()) {
      return Promise.reject("recusada");
    }
    var chave = armazenamento.normalizarTitulo(texto);
    var guardado = doCache(chave);
    if (guardado) {
      return Promise.resolve(guardado);
    }
    if (comChave && falhasCors >= 2) {
      return Promise.reject("desligado");
    }
    if (comChave && pausado) {
      return Promise.reject("pausa");
    }
    return (comChave ? pedir : pedirProxy)(texto, sinal).then(function (itens) {
      guardarNoCache(chave, itens);
      return itens;
    });
  }

  // Uma requisição. Resolve com "ok", "recusada", "cors", "limite" ou "falha".
  function testar() {
    return pedir("zelda").then(function () {
      pausado = false;
      return "ok";
    }, function (codigo) {
      if (codigo === "recusada" || codigo === "limite") {
        return codigo;
      }
      return (codigo === "rede" || codigo === "desligado") && window.navigator.onLine !== false ? "cors" : "falha";
    });
  }

  return {
    LIMITE_MES: LIMITE_MES,
    temChave: temChave,
    podeBuscar: podeBuscar,
    chaveRecusada: chaveRecusada,
    salvarChave: salvarChave,
    apagarChave: apagarChave,
    reiniciarSessao: reiniciarSessao,
    usoDoMes: usoDoMes,
    buscar: buscar,
    testar: testar
  };
})();
