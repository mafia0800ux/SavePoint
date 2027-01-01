// Aba "Tier List": só desenha. Quem grava é o app.js.
window.SAVEPOINT = window.SAVEPOINT || {};
window.SAVEPOINT.tierlist = (function () {
  "use strict";

  // Primeira letra ou número das duas primeiras palavras: o que aparece no lugar da capa.
  function iniciais(titulo) {
    return titulo.split(/\s+/).map(function (palavra) {
      var achada = /[\p{L}\p{N}]/u.exec(palavra);
      return achada ? achada[0] : "";
    }).join("").slice(0, 2).toUpperCase() || Array.from(titulo)[0];
  }

  // ui: { criar(tag, classe, texto), criarCapa(jogo) }
  function criarItem(jogo, ui) {
    var movido = jogo.tierManual !== null;
    var botao = ui.criar("button", "mini" + (movido ? " mini--movido" : ""));
    botao.type = "button";
    botao.setAttribute("data-id", jogo.id);
    botao.setAttribute("data-acao", "abrir");
    botao.setAttribute("aria-haspopup", "dialog");
    botao.setAttribute("aria-label", "Editar " + jogo.titulo + (movido ? " (fileira escolhida à mão)" : ""));
    botao.title = jogo.titulo;
    var capa = ui.criarCapa(jogo);
    if (capa.classList.contains("capa--padrao") || capa.classList.contains("capa--imagem")) {
      var letras = ui.criar("span", "capa__iniciais", iniciais(jogo.titulo));
      letras.setAttribute("aria-hidden", "true");
      capa.appendChild(letras);
    }
    botao.appendChild(capa);
    var item = ui.criar("li", "");
    item.appendChild(botao);
    return item;
  }

  function montar(destino, jogos, ui) {
    destino.replaceChildren.apply(destino, window.SAVEPOINT.regras.agruparPorTier(jogos).map(function (grupo) {
      var fileira = ui.criar("section", "fileira fileira--" + (grupo.tier || "sem"));
      var letra = ui.criar("h2", "fileira__letra");
      if (grupo.tier) {
        letra.appendChild(ui.criar("span", "so-leitor", "Fileira "));
      }
      letra.appendChild(document.createTextNode(grupo.rotulo));
      var lista = ui.criar("ul", "fileira__jogos");
      lista.setAttribute("aria-label", grupo.tier ? "Jogos da fileira " + grupo.tier : "Jogos sem nota");
      grupo.jogos.forEach(function (jogo) {
        lista.appendChild(criarItem(jogo, ui));
      });
      fileira.appendChild(letra);
      fileira.appendChild(lista);
      return fileira;
    }));
  }

  return { montar: montar };
})();
