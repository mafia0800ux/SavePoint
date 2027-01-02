// Aba "Tier List": desenha e arrasta. Quem grava é o app.js.
window.SAVEPOINT = window.SAVEPOINT || {};
window.SAVEPOINT.tierlist = (function () {
  "use strict";

  var FOLGA = 5; // pixels antes de virar arraste
  var BORDA_DA_ROLAGEM = 72;
  var arraste = null;

  // Primeira letra ou número das duas primeiras palavras: o que aparece no lugar da capa.
  function iniciais(titulo) {
    return titulo.split(/\s+/).map(function (palavra) {
      var achada = /[\p{L}\p{N}]/u.exec(palavra);
      return achada ? achada[0] : "";
    }).join("").slice(0, 2).toUpperCase() || Array.from(titulo)[0];
  }

  // No modo de edição, o botão que abre "Mover para…" (S a D ou automático).
  function criarMenu(jogo, ui) {
    var menu = ui.criar("button", "cartao-tier__menu");
    menu.type = "button";
    menu.setAttribute("data-id", jogo.id);
    menu.setAttribute("data-acao", "tier-cartao");
    menu.setAttribute("aria-haspopup", "dialog");
    menu.setAttribute("aria-label", "Mover " + jogo.titulo + " para outra fileira" +
      (jogo.tierManual === null ? "" : " (escolhida à mão)"));
    var icone = ui.criar("span", "icone icone--mover");
    icone.setAttribute("aria-hidden", "true");
    menu.appendChild(icone);
    menu.appendChild(document.createTextNode("Mover"));
    menu.disabled = !ui.editavel;
    return menu;
  }

  // ui: { criar(tag, classe, texto), criarCapa(jogo), editavel, edicao }
  function criarItem(jogo, ui) {
    var movido = jogo.tierManual !== null;
    var botao = ui.criar("button", "mini" + (movido ? " mini--movido" : ""));
    botao.type = "button";
    botao.setAttribute("data-id", jogo.id);
    botao.setAttribute("data-acao", "abrir");
    botao.setAttribute("aria-haspopup", "dialog");
    botao.setAttribute("aria-label", "Editar " + jogo.titulo + (movido ? " (fileira escolhida à mão)" : ""));
    botao.title = jogo.titulo;
    botao.appendChild(ui.criarCapa(jogo));
    var item = ui.criar("li", "");
    item.appendChild(botao);
    if (!ui.edicao) {
      return item;
    }
    item.className = "cartao-tier";
    item.setAttribute("data-id", jogo.id);
    // Só para o ponteiro; pelo teclado, a fileira é escolhida no menu.
    var alca = ui.criar("span", "cartao-tier__alca");
    alca.setAttribute("aria-hidden", "true");
    alca.appendChild(ui.criar("span", "icone icone--alca"));
    item.appendChild(alca);
    var nome = ui.criar("span", "cartao-tier__nome", jogo.titulo);
    nome.setAttribute("aria-hidden", "true"); // o nome já está nos botões
    nome.dir = "auto";
    item.appendChild(nome);
    item.appendChild(criarMenu(jogo, ui));
    return item;
  }

  function montar(destino, jogos, ui) {
    cancelarArraste(); // a lista vai ser refeita
    destino.classList.toggle("fileiras--edicao", Boolean(ui.edicao));
    destino.replaceChildren.apply(destino, window.SAVEPOINT.regras.agruparPorTier(jogos).map(function (grupo) {
      var fileira = ui.criar("section", "fileira fileira--" + (grupo.tier || "sem"));
      fileira.setAttribute("data-tier", grupo.tier || "");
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

  // ---------- Arrastar (ponteiro, sem biblioteca) ----------

  // A fileira sob o ponteiro; "Sem nota" não recebe.
  function fileiraSob(x, y) {
    var alvo = document.elementFromPoint(x, y);
    var fileira = alvo && alvo.closest(".fileira");
    return fileira && fileira.getAttribute("data-tier") ? fileira : null;
  }

  function marcarDestino(fileira) {
    var destino = fileira && fileira !== arraste.origem ? fileira : null;
    if (destino === arraste.destino) {
      return;
    }
    arraste.destino = destino;
    arraste.vaga.remove();
    if (destino) {
      destino.querySelector(".fileira__jogos").appendChild(arraste.vaga);
    }
  }

  function posicionar() {
    arraste.fantasma.style.transform = "translate(" + (arraste.x - arraste.dx) + "px, " + (arraste.y - arraste.dy) + "px)";
    marcarDestino(fileiraSob(arraste.x, arraste.y));
  }

  // Perto das bordas a página rola sozinha: no toque a alça não rola a tela.
  function rolar() {
    if (!arraste || !arraste.fantasma) {
      return;
    }
    var passo = arraste.y < BORDA_DA_ROLAGEM ? -8 : arraste.y > window.innerHeight - BORDA_DA_ROLAGEM - 60 ? 8 : 0;
    if (passo && arraste.moveu) {
      window.scrollBy(0, passo);
      posicionar();
    }
    arraste.quadro = window.requestAnimationFrame(rolar);
  }

  function levantar() {
    var cartao = arraste.cartao;
    var caixa = cartao.getBoundingClientRect();
    var fantasma = cartao.cloneNode(true);
    fantasma.classList.add("cartao-tier--fantasma");
    fantasma.setAttribute("aria-hidden", "true");
    fantasma.removeAttribute("data-id");
    fantasma.querySelectorAll("[data-acao]").forEach(function (controle) {
      controle.removeAttribute("data-acao");
      controle.removeAttribute("data-id");
    });
    fantasma.style.width = caixa.width + "px";
    var vaga = document.createElement("li");
    vaga.className = "cartao-tier__vaga";
    vaga.setAttribute("aria-hidden", "true");
    vaga.style.height = caixa.height + "px";

    arraste.dx = arraste.x0 - caixa.left;
    arraste.dy = arraste.y0 - caixa.top;
    arraste.fantasma = fantasma;
    arraste.vaga = vaga;
    arraste.destino = null;
    cartao.classList.add("cartao-tier--levantado");
    document.body.appendChild(fantasma);
    document.body.classList.add("arrastando");
    arraste.quadro = window.requestAnimationFrame(rolar);
  }

  // Devolve o que estava sendo arrastado e limpa a tela.
  function encerrar() {
    var fim = arraste;
    arraste = null;
    window.removeEventListener("pointermove", mover);
    window.removeEventListener("pointerup", soltar);
    window.removeEventListener("pointercancel", cancelar);
    window.removeEventListener("keydown", teclar, true);
    if (fim.fantasma) {
      window.cancelAnimationFrame(fim.quadro);
      fim.fantasma.remove();
      fim.vaga.remove();
      fim.cartao.classList.remove("cartao-tier--levantado");
      document.body.classList.remove("arrastando");
      engolirClique();
    }
    return fim;
  }

  // O clique que vem depois de um arraste com o mouse não abre o jogo.
  function engolirClique() {
    function parar(evento) {
      evento.stopPropagation();
      evento.preventDefault();
    }
    window.addEventListener("click", parar, true);
    setTimeout(function () {
      window.removeEventListener("click", parar, true);
    }, 50);
  }

  function mover(evento) {
    if (evento.pointerId !== arraste.ponteiro) {
      return;
    }
    arraste.x = evento.clientX;
    arraste.y = evento.clientY;
    if (!arraste.fantasma) {
      if (Math.abs(arraste.x - arraste.x0) < FOLGA && Math.abs(arraste.y - arraste.y0) < FOLGA) {
        return;
      }
      levantar();
    }
    arraste.moveu = true;
    posicionar();
  }

  function soltar(evento) {
    if (evento.pointerId !== arraste.ponteiro) {
      return;
    }
    var fim = encerrar();
    var fileira = fim.fantasma && fileiraSob(evento.clientX, evento.clientY);
    if (fileira && fileira !== fim.origem) {
      fim.aoSoltar(fim.cartao.getAttribute("data-id"), fileira.getAttribute("data-tier"));
    }
  }

  function cancelar(evento) {
    if (arraste && evento.pointerId === arraste.ponteiro) {
      encerrar();
    }
  }

  // Esc cancela o arraste, e só ele: o modo de edição continua.
  function teclar(evento) {
    if (evento.key === "Escape") {
      evento.preventDefault();
      evento.stopPropagation();
      // O botão do mouse ainda está apertado: o clique que vem ao soltar também é ignorado.
      if (encerrar().fantasma) {
        window.addEventListener("pointerup", engolirClique, { capture: true, once: true });
      }
    }
  }

  function cancelarArraste() {
    if (arraste) {
      encerrar();
    }
  }

  // Mouse: pela alça ou pela capa. Toque e caneta: só pela alça, para a página continuar rolando.
  function ligar(destino, aoSoltar) {
    destino.addEventListener("pointerdown", function (evento) {
      var alca = evento.target.closest(".cartao-tier__alca");
      var pega = alca || (evento.pointerType === "mouse" && evento.target.closest(".cartao-tier .mini"));
      if (!pega || arraste || evento.button !== 0) {
        return;
      }
      var cartao = pega.closest(".cartao-tier");
      if (cartao.querySelector(".cartao-tier__menu").disabled) {
        return;
      }
      if (alca) {
        evento.preventDefault();
      }
      arraste = {
        ponteiro: evento.pointerId, cartao: cartao, origem: cartao.closest(".fileira"), aoSoltar: aoSoltar,
        x0: evento.clientX, y0: evento.clientY, x: evento.clientX, y: evento.clientY, fantasma: null
      };
      window.addEventListener("pointermove", mover);
      window.addEventListener("pointerup", soltar);
      window.addEventListener("pointercancel", cancelar);
      window.addEventListener("keydown", teclar, true);
    });
    destino.addEventListener("dragstart", function (evento) {
      evento.preventDefault();
    });
  }

  return { montar: montar, ligar: ligar, iniciais: iniciais };
})();
