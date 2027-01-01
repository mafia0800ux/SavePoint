// Folha "Dar nota": estrelas, décimos e teclado. Só desenha e avisa a nota escolhida; quem grava é o app.js.
window.SAVEPOINT = window.SAVEPOINT || {};
window.SAVEPOINT.nota = (function () {
  "use strict";

  // Menos que isso, em pixels, ainda é toque.
  var FOLGA_DO_TOQUE = 6;

  var regras = window.SAVEPOINT.regras;
  var aoEscolher;
  var atual = null; // nota gravada do jogo aberto
  var editavel = false;
  var gesto = null; // { ponteiro, x, y, arrastou, valor } enquanto as estrelas são tocadas

  function elemento(id) {
    return document.getElementById(id);
  }

  // Cinco estrelas: a vazia ao fundo e a cheia recortada pela fração da nota.
  function desenharEstrelas(caixa, nota) {
    while (caixa.children.length < 5) {
      var estrela = document.createElement("span");
      estrela.className = "estrela";
      estrela.setAttribute("aria-hidden", "true");
      var cheia = document.createElement("span");
      cheia.className = "estrela__cheia";
      estrela.appendChild(cheia);
      caixa.appendChild(estrela);
    }
    var decimos = nota === null ? 0 : Math.round(nota * 10);
    for (var i = 0; i < 5; i += 1) {
      caixa.children[i].firstChild.style.width = Math.min(10, Math.max(0, decimos - i * 10)) * 10 + "%";
    }
  }

  // Miniatura para outras telas.
  function estrelas(nota) {
    var caixa = document.createElement("span");
    caixa.className = "estrelas";
    caixa.setAttribute("aria-hidden", "true");
    desenharEstrelas(caixa, nota);
    return caixa;
  }

  function doLeitor(nota) {
    return nota === null ? "Sem nota" : "Nota " + regras.formatarNota(nota) + " de 5";
  }

  function pintar(nota) {
    elemento("nota-numero").textContent = nota === null ? "Sem nota" : regras.formatarNota(nota);
    elemento("nota-de").hidden = nota === null;
    var slider = elemento("nota-estrelas");
    desenharEstrelas(slider, nota);
    slider.setAttribute("aria-valuenow", String(nota === null ? 0 : nota));
    slider.setAttribute("aria-valuetext", doLeitor(nota));

    var decimo = nota === null ? -1 : Math.round(nota * 10) % 10;
    elemento("nota-decimos").querySelectorAll("button").forEach(function (botao, i) {
      botao.setAttribute("aria-pressed", String(i === decimo));
      botao.disabled = !editavel || (nota === 5 && i > 0);
    });
  }

  function mostrar(nota, podeEditar) {
    atual = nota;
    editavel = podeEditar;
    var slider = elemento("nota-estrelas");
    slider.setAttribute("aria-disabled", String(!editavel));
    elemento("nota-zero").disabled = !editavel;
    elemento("limpar-nota").disabled = !editavel;
    // No meio de um arraste, a prévia fica.
    pintar(gesto && gesto.valor !== undefined ? gesto.valor : nota);
  }

  // A nota escolhida vai para o app, que grava e chama mostrar() de novo.
  function escolher(nota) {
    if (!editavel) {
      return;
    }
    aoEscolher(nota);
    elemento("anuncio-nota").textContent = doLeitor(atual);
  }

  function somar(decimos) {
    escolher(Math.min(50, Math.max(0, Math.round((atual || 0) * 10) + decimos)) / 10);
  }

  function aoTeclar(evento) {
    var passos = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 };
    if (evento.altKey || evento.ctrlKey || evento.metaKey) {
      return;
    }
    if (Object.prototype.hasOwnProperty.call(passos, evento.key)) {
      somar(passos[evento.key]);
    } else if (evento.key === "Home") {
      escolher(0);
    } else if (evento.key === "End") {
      escolher(5);
    } else if (evento.key === "Delete") {
      escolher(null);
    } else {
      return;
    }
    evento.preventDefault();
  }

  // Posição horizontal -> estrela (0 a 4) e fração dela. A folga entre duas conta para a da direita.
  function posicao(x) {
    var filhos = elemento("nota-estrelas").children;
    for (var i = 0; i < filhos.length; i += 1) {
      var caixa = filhos[i].getBoundingClientRect();
      if (x < caixa.right || i === filhos.length - 1) {
        return { estrela: i, fracao: Math.min(1, Math.max(0, (x - caixa.left) / caixa.width)) };
      }
    }
    return { estrela: 0, fracao: 0 };
  }

  function valorArrastado(x) {
    var p = posicao(x);
    return Math.round((p.estrela + p.fracao) * 10) / 10;
  }

  function comecarGesto(evento) {
    if (!editavel || gesto || evento.button !== 0) {
      return;
    }
    gesto = { ponteiro: evento.pointerId, x: evento.clientX, y: evento.clientY, arrastou: false };
    try {
      evento.currentTarget.setPointerCapture(evento.pointerId);
    } catch (falha) {
      // Sem captura o gesto ainda vale enquanto o dedo ficar sobre as estrelas.
    }
  }

  function moverGesto(evento) {
    if (!gesto || evento.pointerId !== gesto.ponteiro) {
      return;
    }
    if (Math.abs(evento.clientX - gesto.x) > FOLGA_DO_TOQUE) {
      gesto.arrastou = true;
    }
    if (gesto.arrastou) {
      gesto.valor = valorArrastado(evento.clientX);
      pintar(gesto.valor);
    }
  }

  function terminarGesto(evento) {
    if (!gesto || evento.pointerId !== gesto.ponteiro) {
      return;
    }
    var fim = gesto;
    gesto = null;
    escolher(fim.arrastou ? valorArrastado(evento.clientX) : posicao(evento.clientX).estrela + 1);
  }

  // pointercancel (a tela rolou, ligação chegou): a nota volta ao que estava.
  function cancelarGesto() {
    if (gesto) {
      gesto = null;
      pintar(atual);
    }
  }

  function abrir() {
    elemento("anuncio-nota").textContent = "";
    elemento("mensagem-nota").textContent = "";
    elemento("folha-nota").showModal();
    elemento("nota-estrelas").focus();
  }

  function fechar() {
    cancelarGesto();
    elemento("folha-nota").close();
  }

  function iniciar(escolhida) {
    aoEscolher = escolhida;
    var grupo = elemento("nota-decimos");
    for (var i = 0; i < 10; i += 1) {
      var botao = document.createElement("button");
      botao.type = "button";
      botao.className = "botao";
      botao.textContent = "," + i;
      botao.setAttribute("data-decimo", String(i));
      grupo.appendChild(botao);
    }
    grupo.addEventListener("click", function (evento) {
      var alvo = evento.target.closest("[data-decimo]");
      if (alvo) {
        // Completa a parte inteira: 4,2 com ",7" vira 4,7.
        escolher((Math.floor(atual || 0) * 10 + Number(alvo.getAttribute("data-decimo"))) / 10);
      }
    });
    var slider = elemento("nota-estrelas");
    slider.addEventListener("keydown", aoTeclar);
    slider.addEventListener("pointerdown", comecarGesto);
    slider.addEventListener("pointermove", moverGesto);
    slider.addEventListener("pointerup", terminarGesto);
    slider.addEventListener("pointercancel", cancelarGesto);
    elemento("nota-zero").addEventListener("click", function () {
      escolher(0);
    });
    elemento("limpar-nota").addEventListener("click", function () {
      escolher(null);
    });
    elemento("pronto-nota").addEventListener("click", fechar);
    elemento("fechar-nota").addEventListener("click", fechar);
    elemento("folha-nota").addEventListener("close", cancelarGesto);
  }

  return { iniciar: iniciar, mostrar: mostrar, abrir: abrir, fechar: fechar, estrelas: estrelas };
})();
