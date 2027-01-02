// Exportar e importar a coleção num arquivo. A tela fica no app.js.
window.SAVEPOINT = window.SAVEPOINT || {};
window.SAVEPOINT.transferencia = (function () {
  "use strict";

  var armazenamento = window.SAVEPOINT.armazenamento;
  var dados = window.SAVEPOINT.dados;

  var FORMATO = "savepoint";
  var VERSAO_ARQUIVO = 1;
  var MAX_BYTES = 8 * 1024 * 1024;
  var PREFIXO_BACKUP_PERFIL = armazenamento.CHAVE_PERFIL + ":backup:";

  function ler(chave) {
    return window.localStorage.getItem(chave);
  }

  // Coleção gravada neste navegador (vazia, se nada foi gravado). null se não der para ler.
  function colecaoAtual() {
    var texto = ler(armazenamento.CHAVE);
    if (texto === null) {
      return armazenamento.validar([]);
    }
    var lido = armazenamento.interpretar(texto);
    return lido && lido.situacao !== "futuro" ? lido : null;
  }

  function doisDigitos(numero) {
    return (numero < 10 ? "0" : "") + numero;
  }

  // Só lê o localStorage: exportar não grava nada. Devolve { nome, texto, conteudo } ou { erro: "leitura" }.
  // "conteudo" é o arquivo sem a data: serve para saber se os dados mudaram depois da cópia.
  function exportar() {
    try {
      var colecao = colecaoAtual();
      if (!colecao) {
        return { erro: "leitura" };
      }
      var capas = {};
      var jogos = colecao.jogos.map(function (jogo) {
        var url = jogo.capa ? armazenamento.lerCapa(jogo.capa) : null;
        if (url) {
          capas[jogo.capa] = url;
        }
        return jogo;
      });
      // Perfil nunca gravado, ilegível ou de versão futura não vai no arquivo.
      var lido = armazenamento.interpretarPerfil(ler(armazenamento.CHAVE_PERFIL));
      var perfil = lido && lido.situacao !== "futuro"
        ? { versao: armazenamento.VERSAO_PERFIL, nome: lido.nome || dados.perfil.nome, foto: lido.foto }
        : null;
      var agora = new Date();
      var fundo = armazenamento.lerFundo();
      var conteudo = { colecao: { versao: armazenamento.VERSAO, jogos: jogos }, perfil: perfil, capas: capas, fundo: fundo };
      return {
        conteudo: JSON.stringify(conteudo),
        nome: "savepoint-" + agora.getFullYear() + "-" + doisDigitos(agora.getMonth() + 1) + "-" + doisDigitos(agora.getDate()) + ".json",
        texto: JSON.stringify({
          formato: FORMATO,
          versaoArquivo: VERSAO_ARQUIVO,
          exportadoEm: agora.toISOString(),
          colecao: conteudo.colecao,
          perfil: perfil,
          capas: capas,
          fundo: fundo
        })
      };
    } catch (falha) {
      return { erro: "leitura" };
    }
  }

  function objeto(valor) {
    return Boolean(valor) && typeof valor === "object" && !Array.isArray(valor);
  }

  // Confere o arquivo sem gravar nada. "tamanho" é o do arquivo, em bytes.
  // Devolve { erro: "grande" | "json" | "formato" | "futuro" | "capas" } ou o que será importado.
  function analisar(texto, tamanho) {
    try {
      if (tamanho > MAX_BYTES) {
        return { erro: "grande" };
      }
      var arquivo;
      try {
        arquivo = JSON.parse(texto.replace(/^\uFEFF/, ""));
      } catch (falha) {
        return { erro: "json" };
      }
      if (!objeto(arquivo) || arquivo.formato !== FORMATO || typeof arquivo.versaoArquivo !== "number") {
        return { erro: "formato" };
      }
      if (arquivo.versaoArquivo > VERSAO_ARQUIVO) {
        return { erro: "futuro" };
      }
      var capasDoArquivo = objeto(arquivo.capas) ? arquivo.capas : {};
      if (Object.keys(capasDoArquivo).length > armazenamento.MAX_CAPAS) {
        return { erro: "capas" };
      }
      var colecao = armazenamento.interpretar(JSON.stringify(arquivo.colecao || null));
      if (!colecao) {
        return { erro: "formato" };
      }
      if (colecao.situacao === "futuro") {
        return { erro: "futuro" };
      }
      var perfil = null;
      if (objeto(arquivo.perfil)) {
        var lido = armazenamento.interpretarPerfil(JSON.stringify(arquivo.perfil));
        if (lido && lido.situacao === "futuro") {
          return { erro: "futuro" };
        }
        if (lido) {
          perfil = { nome: lido.nome || dados.perfil.nome, foto: lido.foto };
        }
      }
      var capas = {};
      var semCapa = 0;
      colecao.jogos.forEach(function (jogo) {
        if (!jogo.capa) {
          return;
        }
        var url = Object.prototype.hasOwnProperty.call(capasDoArquivo, jogo.capa) ? capasDoArquivo[jogo.capa] : null;
        if (armazenamento.fotoValida(url)) {
          capas[jogo.capa] = url;
        } else {
          jogo.capa = null;
          semCapa += 1;
        }
      });
      return {
        jogos: colecao.jogos,
        perfil: perfil,
        capas: capas,
        // Backup antigo não tem o campo: o fundo atual fica. null: o backup usava o padrão.
        fundo: arquivo.fundo === null || armazenamento.fotoValida(arquivo.fundo) ? arquivo.fundo : undefined,
        descartados: colecao.descartados,
        exemplosRemovidos: colecao.exemplosRemovidos,
        semCapa: semCapa,
        exportadoEm: typeof arquivo.exportadoEm === "string" ? arquivo.exportadoEm : ""
      };
    } catch (falha) {
      // Ex.: JSON aninhado demais estoura a pilha ao ser convertido de volta em texto.
      return { erro: "formato" };
    }
  }

  function chaveNovaDeBackupDoPerfil() {
    var base = PREFIXO_BACKUP_PERFIL + new Date().toISOString();
    var chave = base;
    var tentativa = 1;
    while (ler(chave) !== null) {
      tentativa += 1;
      chave = base + "-" + tentativa;
    }
    return chave;
  }

  function chavesDeBackup(prefixo) {
    var achadas = [];
    for (var i = 0; i < window.localStorage.length; i += 1) {
      var chave = window.localStorage.key(i);
      if (chave.indexOf(prefixo) === 0) {
        achadas.push(chave);
      }
    }
    return achadas;
  }

  // O mesmo texto não é copiado duas vezes, como no salvar() do armazenamento.
  function jaCopiado(copias, texto) {
    return copias.some(function (chave) {
      return ler(chave) === texto;
    });
  }

  // Substitui a coleção, o perfil e as capas pelo que "analisar" devolveu.
  // "copia" é o "conteudo" da cópia que a pessoa baixou: se os dados já não são aqueles, nada é feito.
  // Devolve { ok: true, perfilMantido } ou { erro: "leitura" | "espaco" | "mudou" }. Com erro, nada muda.
  function aplicar(analise, copia) {
    var perfilAntes;
    var perfilAtual;
    try {
      if (!colecaoAtual()) {
        return { erro: "leitura" };
      }
      perfilAntes = ler(armazenamento.CHAVE_PERFIL);
      perfilAtual = armazenamento.interpretarPerfil(perfilAntes);
    } catch (falha) {
      return { erro: "leitura" };
    }
    if (copia !== undefined && exportar().conteudo !== copia) {
      return { erro: "mudou" };
    }
    // Um perfil de versão futura nunca é sobrescrito.
    var perfilMantido = Boolean(perfilAtual && perfilAtual.situacao === "futuro");
    var trocarPerfil = Boolean(analise.perfil) && !perfilMantido;
    var criadas = []; // capas e backups desta tentativa, apagados se ela falhar
    var perfilTrocado = false;
    var fundoAntes = armazenamento.lerFundo();
    var fundoTrocado = false;

    try {
      // 1. Cópias do que existe hoje.
      var prefixo = armazenamento.CHAVE + ":backup";
      var antes = chavesDeBackup(prefixo);
      if (!jaCopiado(antes, ler(armazenamento.CHAVE)) && !armazenamento.guardarBackup(prefixo + ":" + new Date().toISOString())) {
        throw new Error("backup");
      }
      chavesDeBackup(prefixo).forEach(function (chave) {
        if (antes.indexOf(chave) < 0) {
          criadas.push(chave);
        }
      });
      if (trocarPerfil && perfilAntes !== null && !jaCopiado(chavesDeBackup(PREFIXO_BACKUP_PERFIL), perfilAntes)) {
        var copia = chaveNovaDeBackupDoPerfil();
        armazenamento.gravarComFolga(copia, perfilAntes);
        criadas.push(copia);
      }

      // 2. Capas novas, com ids novos: as antigas continuam intactas.
      // Não passa por gravarCapa: o teto de 150 contaria as antigas junto.
      var ids = Object.create(null);
      var carimbo = Date.now().toString(36);
      Object.keys(analise.capas).forEach(function (antigo, indice) {
        var id;
        var tentativa = 0;
        do {
          tentativa += 1;
          id = "c-" + carimbo + "-i" + indice + "-" + tentativa;
        } while (ler(armazenamento.PREFIXO_CAPA + id) !== null);
        armazenamento.gravarComFolga(armazenamento.PREFIXO_CAPA + id, analise.capas[antigo]);
        criadas.push(armazenamento.PREFIXO_CAPA + id);
        ids[antigo] = id;
      });

      // 3. Perfil.
      if (trocarPerfil) {
        if (!armazenamento.salvarPerfil(analise.perfil)) {
          throw new Error("perfil");
        }
        perfilTrocado = true;
      }

      if (analise.fundo !== undefined) {
        if (!armazenamento.gravarFundo(analise.fundo)) {
          throw new Error("fundo");
        }
        fundoTrocado = true;
      }

      // 4. Coleção, por último.
      var jogos = analise.jogos.map(function (jogo) {
        var novo = armazenamento.copiarJogo(jogo);
        novo.capa = jogo.capa ? ids[jogo.capa] : null;
        return novo;
      });
      if (!armazenamento.salvar(jogos)) {
        throw new Error("colecao");
      }
    } catch (falha) {
      // O fundo novo sai antes, para liberar o espaço que a volta do perfil pode precisar.
      if (fundoTrocado) {
        armazenamento.gravarFundo(null);
      }
      desfazer(criadas, perfilTrocado, perfilAntes);
      if (fundoTrocado) {
        armazenamento.gravarFundo(fundoAntes);
      }
      return { erro: "espaco" };
    }

    // Só agora as capas antigas, sem jogo, são apagadas.
    armazenamento.varrerCapas();
    return { ok: true, perfilMantido: perfilMantido };
  }

  function desfazer(criadas, perfilTrocado, perfilAntes) {
    // As capas saem primeiro, para liberar o espaço que a volta do perfil pode precisar.
    var copias = [];
    criadas.forEach(function (chave) {
      if (chave.indexOf(armazenamento.PREFIXO_CAPA) === 0) {
        window.localStorage.removeItem(chave);
      } else {
        copias.push(chave);
      }
    });
    if (perfilTrocado) {
      try {
        if (perfilAntes === null) {
          window.localStorage.removeItem(armazenamento.CHAVE_PERFIL);
        } else {
          window.localStorage.setItem(armazenamento.CHAVE_PERFIL, perfilAntes);
        }
      } catch (falha) {
        return; // as cópias ficam: é nelas que o perfil anterior está
      }
    }
    // Nada mudou: as cópias desta tentativa só ocupariam espaço.
    copias.forEach(function (chave) {
      window.localStorage.removeItem(chave);
    });
  }

  return { MAX_BYTES: MAX_BYTES, exportar: exportar, analisar: analisar, aplicar: aplicar };
})();
