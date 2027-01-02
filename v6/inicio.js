// Aba "Início": só desenha. Quem grava e abre a janela do jogo é o app.js.
window.SAVEPOINT = window.SAVEPOINT || {};
window.SAVEPOINT.inicio = (function () {
  "use strict";

  var ATIVIDADE = 3;
  var AGORA = 3;

  var regras = window.SAVEPOINT.regras;

  function elemento(id) {
    return document.getElementById(id);
  }

  function numero(ui, classe, valor, rotulo) {
    var caixa = ui.criar(classe ? "a" : "div", "numeros__item");
    var linha = ui.criar("span", "numeros__valor");
    caixa.appendChild(linha);
    linha.appendChild(ui.criar("span", classe, valor));
    caixa.appendChild(document.createTextNode(" "));
    caixa.appendChild(ui.criar("span", "numeros__rotulo", rotulo));
    return caixa;
  }

  // Os links são criados uma vez só: redesenhar não tira o foco deles.
  function montarNumeros(resumo, ui) {
    var destino = elemento("inicio-numeros");
    if (!destino.children.length) {
      [["", "Jogos"], ["finalizado", "Finalizados"]].forEach(function (par) {
        var link = numero(ui, "contagens__numero", "", par[1]);
        link.href = "#jogos";
        link.classList.add("contagens__link");
        link.setAttribute("data-filtro", par[0]);
        var icone = ui.criar("span", "icone icone--" + (par[0] ? "trofeu" : "controle-cheio"));
        icone.setAttribute("aria-hidden", "true");
        link.querySelector(".numeros__valor").prepend(icone);
        destino.appendChild(link);
      });
      var media = numero(ui, "", "", "Média");
      media.classList.add("media");
      media.querySelector(".numeros__valor span").className = "media__numero";
      var estrela = ui.criar("span", "icone icone--estrela");
      estrela.setAttribute("aria-hidden", "true");
      media.querySelector(".numeros__valor").prepend(estrela);
      media.appendChild(ui.criar("span", "media__legenda so-leitor"));
      destino.appendChild(media);
    }
    var links = destino.querySelectorAll(".contagens__numero");
    links[0].textContent = String(resumo.total);
    links[1].textContent = String(resumo.porStatus.finalizado);
    var numeroDaMedia = destino.querySelector(".media__numero");
    // Sem nota nenhuma, um traço na tela; o leitor de tela lê a legenda.
    numeroDaMedia.textContent = resumo.media === null ? "—" : regras.formatarNota(resumo.media);
    numeroDaMedia.setAttribute("aria-hidden", String(resumo.media === null));
    destino.querySelector(".media .icone").hidden = resumo.media === null;
    destino.querySelector(".media__legenda").textContent = resumo.comNota
      ? "Média de " + ui.plural(resumo.comNota, "jogo com nota", "jogos com nota")
      : "Nenhum jogo com nota ainda.";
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

  function montarAgora(jogos, resumo, ui) {
    var destino = elemento("inicio-agora");
    var emAndamento = resumo.emAndamento.slice(0, AGORA);
    if (!emAndamento.length) {
      destino.replaceChildren(jogos.length
        ? vazio("Nenhum jogo em andamento.", "Ver os jogos", ui)
        : vazio("A sua coleção está vazia.", "", ui));
      return;
    }
    destino.replaceChildren(lista("agora", emAndamento, function (jogo) {
      var partes = botaoDoJogo(jogo, "jogando", "abrir-agora", ui);
      partes.texto.appendChild(ui.meta(jogo));
      return partes.botao;
    }, ui));
    if (resumo.porStatus["em-andamento"] > AGORA) {
      var todos = ui.criar("a", "botao agora__todos", "Ver todos em andamento (" + resumo.porStatus["em-andamento"] + ")");
      todos.href = "#jogos";
      todos.setAttribute("data-filtro", "em-andamento");
      destino.appendChild(todos);
    }
  }

  function montarAtividade(jogos, resumo, ui) {
    var destino = elemento("inicio-recentes");
    // Jogos de versões antigas não têm data: os "em andamento" completam a lista.
    var recentes = resumo.recentes.concat(resumo.emAndamento.filter(function (jogo) {
      return !jogo.atualizadoEm;
    })).slice(0, ATIVIDADE);
    if (!recentes.length) {
      destino.replaceChildren(vazio(jogos.length
        ? "Nenhuma atividade ainda. Mude o status ou a nota de um jogo para ele aparecer aqui."
        : "Os jogos que você mexer aparecem aqui.", "", ui));
      return;
    }
    destino.replaceChildren(lista("atividades", recentes, function (jogo) {
      var partes = botaoDoJogo(jogo, "atividade", "abrir", ui);
      partes.texto.appendChild(ui.meta(jogo));
      return partes.botao;
    }, ui));
  }

  // ui: { criar, criarCapa, meta, plural, editavel }
  function montar(jogos, ui) {
    var resumo = regras.resumo(jogos);
    // Coleção vazia: um único convite no lugar dos quadros.
    var semJogos = jogos.length === 0;
    elemento("inicio-vazio").hidden = !(semJogos && ui.editavel);
    elemento("inicio-numeros").hidden = semJogos && ui.editavel;
    elemento("inicio-secoes").hidden = semJogos && ui.editavel;
    montarNumeros(resumo, ui);
    montarAgora(jogos, resumo, ui);
    montarAtividade(jogos, resumo, ui);
  }

  return { montar: montar };
})();
