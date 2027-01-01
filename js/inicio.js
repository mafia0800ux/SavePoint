// Aba "Início": só desenha. Quem grava e abre a janela do jogo é o app.js.
window.SAVEPOINT = window.SAVEPOINT || {};
window.SAVEPOINT.inicio = (function () {
  "use strict";

  var ATIVIDADE = 3;
  var MELHORES = 6;

  var regras = window.SAVEPOINT.regras;
  var CONTAGENS = [{ valor: "", rotulo: "Todos os jogos" }].concat(regras.STATUS);

  function elemento(id) {
    return document.getElementById(id);
  }

  // Os links de contagem são criados uma vez só: redesenhar não tira o foco deles.
  function montarContagens(jogos, resumo, ui) {
    var lista = elemento("perfil-contadores");
    if (!lista.children.length) {
      CONTAGENS.forEach(function (status) {
        var link = ui.criar("a", "contagens__link");
        link.href = "#jogos";
        link.setAttribute("data-filtro", status.valor);
        link.appendChild(ui.criar("span", status.valor ? "status status--" + status.valor : "", status.rotulo));
        link.appendChild(document.createTextNode(" "));
        link.appendChild(ui.criar("span", "contagens__numero"));
        var item = ui.criar("li", "");
        item.appendChild(link);
        lista.appendChild(item);
      });
    }
    lista.querySelectorAll("a").forEach(function (link) {
      var valor = link.getAttribute("data-filtro");
      link.querySelector(".contagens__numero").textContent = String(valor ? resumo.porStatus[valor] : resumo.total);
    });
  }

  function montarMedia(resumo, ui) {
    var numero = ui.criar("p", "media__numero", regras.formatarNota(resumo.media));
    var legenda = resumo.comNota
      ? "Média de " + ui.plural(resumo.comNota, "jogo com nota", "jogos com nota")
      : "Nenhum jogo com nota ainda.";
    elemento("inicio-media").replaceChildren(numero, ui.estrelas(resumo.media), ui.criar("p", "media__legenda", legenda));
  }

  // Sem "convite", só o texto.
  function vazio(texto, convite, ui) {
    var caixa = ui.criar("div", "estado");
    caixa.appendChild(ui.criar("p", "", texto));
    if (convite && ui.editavel) {
      var link = ui.criar("a", "botao", convite);
      link.href = "#jogos";
      link.setAttribute("data-convite", "");
      caixa.appendChild(link);
    }
    return caixa;
  }

  function botaoDoJogo(jogo, classe, acao, ui) {
    var botao = ui.criar("button", classe);
    botao.type = "button";
    botao.setAttribute("data-id", jogo.id);
    botao.setAttribute("data-acao", acao);
    botao.setAttribute("aria-haspopup", "dialog");
    botao.appendChild(ui.criarCapa(jogo));
    var texto = ui.criar("span", classe + "__texto");
    texto.appendChild(ui.criar("span", "so-leitor", "Editar "));
    var titulo = ui.criar("span", classe + "__titulo", jogo.titulo);
    titulo.dir = "auto";
    texto.appendChild(titulo);
    botao.appendChild(texto);
    return { botao: botao, texto: texto };
  }

  function lista(classe, jogos, criarItem, ui) {
    var ul = ui.criar("ul", classe);
    jogos.forEach(function (jogo) {
      var item = ui.criar("li", "");
      item.appendChild(criarItem(jogo));
      ul.appendChild(item);
    });
    return ul;
  }

  function textoDaNota(nota) {
    return nota === null ? "Sem nota" : "★ " + regras.formatarNota(nota);
  }

  function montarAtividade(jogos, resumo, ui) {
    var destino = elemento("inicio-recentes");
    // Jogos de versões antigas não têm data: os "em andamento" completam a lista.
    var recentes = resumo.recentes.concat(resumo.emAndamento.filter(function (jogo) {
      return !jogo.atualizadoEm;
    })).slice(0, ATIVIDADE);
    if (!recentes.length) {
      destino.replaceChildren(jogos.length
        ? vazio("Nenhuma atividade ainda. Mude o status ou a nota de um jogo para ele aparecer aqui.", "Ver os jogos", ui)
        : vazio("A sua coleção está vazia.", "Adicionar um jogo", ui));
      return;
    }
    destino.replaceChildren(lista("atividades", recentes, function (jogo) {
      var partes = botaoDoJogo(jogo, "atividade", "abrir", ui);
      partes.texto.appendChild(ui.criar("span", "atividade__meta", ui.rotuloStatus(jogo.status) + " · " + textoDaNota(jogo.nota)));
      if (jogo.atualizadoEm) {
        partes.texto.appendChild(ui.criar("span", "atividade__data", "Atualizado em " + new Date(jogo.atualizadoEm).toLocaleDateString("pt-BR")));
      }
      return partes.botao;
    }, ui));
  }

  function montarMelhores(jogos, resumo, ui) {
    var destino = elemento("inicio-melhores");
    if (!resumo.melhores.length) {
      destino.replaceChildren(jogos.length
        ? vazio("Dê uma nota a um jogo para ver os melhores aqui.", "Dar uma nota", ui)
        : vazio("Ainda não há notas.", "", ui));
      return;
    }
    destino.replaceChildren(lista("melhores", resumo.melhores, function (jogo) {
      var partes = botaoDoJogo(jogo, "melhor", "abrir-melhor", ui);
      partes.texto.appendChild(ui.criar("span", "melhor__nota", textoDaNota(jogo.nota)));
      return partes.botao;
    }, ui));
  }

  // ui: { criar, criarCapa, estrelas, plural, rotuloStatus, editavel }
  function montar(jogos, ui) {
    var resumo = regras.resumo(jogos, MELHORES);
    montarContagens(jogos, resumo, ui);
    montarMedia(resumo, ui);
    montarAtividade(jogos, resumo, ui);
    montarMelhores(jogos, resumo, ui);
  }

  return { montar: montar };
})();
