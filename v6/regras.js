// Regras puras: nota, tiers e resumo. Não toca na página nem no armazenamento.
window.SAVEPOINT = window.SAVEPOINT || {};
window.SAVEPOINT.regras = (function () {
  "use strict";

  var STATUS = [
    { valor: "quero-jogar", rotulo: "Quero jogar" },
    { valor: "em-andamento", rotulo: "Em andamento" },
    { valor: "finalizado", rotulo: "Finalizado" },
    { valor: "abandonado", rotulo: "Abandonado" }
  ];

  // Da maior para a menor faixa: a primeira com "minimo" <= nota vale.
  var TIERS = [
    { valor: "S", minimo: 4.5 },
    { valor: "A", minimo: 4 },
    { valor: "B", minimo: 3 },
    { valor: "C", minimo: 2 },
    { valor: "D", minimo: 0 }
  ];

  var ROTULO_SEM_NOTA = "Sem nota";
  var LIMITE_RESUMO = 6;

  // Número de 0 a 5 com no máximo uma casa decimal. null ("sem nota") não é uma nota.
  function notaValida(nota) {
    return typeof nota === "number" && nota >= 0 && nota <= 5 && Math.round(nota * 10) / 10 === nota;
  }

  // Texto digitado -> número; null se vazio; undefined se inválido.
  function lerNota(texto) {
    if (typeof texto !== "string") {
      return undefined;
    }
    var limpo = texto.trim();
    if (!limpo) {
      return null;
    }
    if (!/^\d([.,]\d)?$/.test(limpo)) {
      return undefined;
    }
    var nota = Number(limpo.replace(",", "."));
    return notaValida(nota) ? nota : undefined;
  }

  // Sempre uma casa, com vírgula: "4,0". Sem nota válida: "Sem nota".
  function formatarNota(nota) {
    return notaValida(nota) ? nota.toFixed(1).replace(".", ",") : ROTULO_SEM_NOTA;
  }

  function tierValido(valor) {
    return TIERS.some(function (tier) {
      return tier.valor === valor;
    });
  }

  // A posição manual vale mais que a nota. null: vai para "Sem nota".
  function tierDe(jogo) {
    if (tierValido(jogo.tierManual)) {
      return jogo.tierManual;
    }
    if (!notaValida(jogo.nota)) {
      return null;
    }
    return TIERS.filter(function (tier) {
      return jogo.nota >= tier.minimo;
    })[0].valor;
  }

  // Maior nota primeiro, sem nota por último; no empate, a ordem da coleção.
  function porNota(a, b) {
    return (notaValida(b.nota) ? b.nota : -1) - (notaValida(a.nota) ? a.nota : -1);
  }

  // Mais recente primeiro, sem data por último. Datas ISO em UTC se comparam como texto.
  function porData(a, b) {
    var x = a.atualizadoEm || "";
    var y = b.atualizadoEm || "";
    return x < y ? 1 : x > y ? -1 : 0;
  }

  // Sempre as seis linhas, na ordem da tela: [{ tier: "S".."D" | null, rotulo, jogos }].
  function agruparPorTier(jogos) {
    return TIERS.map(function (tier) {
      return tier.valor;
    }).concat(null).map(function (valor) {
      return {
        tier: valor,
        rotulo: valor || ROTULO_SEM_NOTA,
        jogos: jogos.filter(function (jogo) {
          return tierDe(jogo) === valor;
        }).sort(porNota)
      };
    });
  }

  // Dados do Início. "limite" corta cada uma das três listas. "media" é null sem nenhuma nota.
  function resumo(jogos, limite) {
    var maximo = limite > 0 ? limite : LIMITE_RESUMO;
    var porStatus = {};
    STATUS.forEach(function (status) {
      porStatus[status.valor] = jogos.filter(function (jogo) {
        return jogo.status === status.valor;
      }).length;
    });
    var comNota = jogos.filter(function (jogo) {
      return notaValida(jogo.nota);
    });
    // Soma em décimos: evita erro de ponto flutuante no arredondamento.
    var decimos = comNota.reduce(function (soma, jogo) {
      return soma + Math.round(jogo.nota * 10);
    }, 0);
    return {
      total: jogos.length,
      porStatus: porStatus,
      comNota: comNota.length,
      media: comNota.length ? Math.round(decimos / comNota.length) / 10 : null,
      emAndamento: jogos.filter(function (jogo) {
        return jogo.status === "em-andamento";
      }).sort(porData).slice(0, maximo),
      recentes: jogos.filter(function (jogo) {
        return Boolean(jogo.atualizadoEm);
      }).sort(porData).slice(0, maximo),
      melhores: comNota.sort(porNota).slice(0, maximo)
    };
  }

  return {
    STATUS: STATUS,
    TIERS: TIERS,
    notaValida: notaValida,
    lerNota: lerNota,
    formatarNota: formatarNota,
    tierValido: tierValido,
    tierDe: tierDe,
    agruparPorTier: agruparPorTier,
    resumo: resumo
  };
})();
