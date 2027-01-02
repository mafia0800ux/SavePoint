// Estrelas e folha "Dar nota". Só desenha e avisa a nota escolhida; quem guarda e grava é o app.js.
window.SAVEPOINT = window.SAVEPOINT || {};
window.SAVEPOINT.nota = (function () {
  "use strict";

  // Menos que isso, em pixels, ainda é toque.
  var FOLGA_DO_TOQUE = 6;

  var regras = window.SAVEPOINT.regras;
  var folha = null; // o controle das estrelas da folha
  var nota = null; // a nota em escolha na folha; só vale depois de "Aplicar nota"
  var aoAplicar;

  function elemento(id) {
    return document.getElementById(id);
  }

  // Cinco estrelas: a vazia ao fundo e a cheia recortada pela fração da nota.
  function desenharEstrelas(caixa, valor) {
    while (caixa.children.length < 5) {
      var estrela = document.createElement("span");
      estrela.className = "estrela";
      estrela.setAttribute("aria-hidden", "true");
      var cheia = document.createElement("span");
      cheia.className = "estrela__cheia";
      estrela.appendChild(cheia);
      caixa.appendChild(estrela);
    }
    var decimos = valor === null ? 0 : Math.round(valor * 10);
    for (var i = 0; i < 5; i += 1) {
      caixa.children[i].firstChild.style.width = Math.min(10, Math.max(0, decimos - i * 10)) * 10 + "%";
    }
  }

  // Miniatura para outras telas.
  function estrelas(valor) {
    var caixa = document.createElement("span");
    caixa.className = "estrelas";
    caixa.setAttribute("aria-hidden", "true");
    desenharEstrelas(caixa, valor);
    return caixa;
  }

  function doLeitor(valor) {
    return valor === null ? "Sem nota" : "Nota " + regras.formatarNota(valor) + " de 5";
  }

  // Estrelas com toque (inteiro), arraste (décimos) e teclado.
  // "aoPintar": também durante o arraste, para o número acompanhar as estrelas.
  function controle(slider, aoEscolher, aoPintar) {
    var atual = null;
    var editavel = false;
    var gesto = null; // { ponteiro, x, arrastou, valor } enquanto as estrelas são tocadas

    function pintar(valor) {
      desenharEstrelas(slider, valor);
      slider.setAttribute("aria-valuenow", String(valor === null ? 0 : valor));
      slider.setAttribute("aria-valuetext", doLeitor(valor));
      if (aoPintar) {
        aoPintar(valor);
      }
    }

    function mostrar(valor, podeEditar) {
      atual = valor;
      editavel = podeEditar;
      slider.setAttribute("aria-disabled", String(!editavel));
      // No meio de um arraste, a prévia fica.
      pintar(gesto && gesto.valor !== undefined ? gesto.valor : valor);
    }

    function escolher(valor) {
      if (editavel) {
        atual = valor;
        pintar(valor);
        aoEscolher(valor);
      }
    }

    function somar(decimos) {
      // Diminuir o que não existe não vira 0,0.
      if (atual === null && decimos < 0) {
        return;
      }
      escolher(Math.min(50, Math.max(0, Math.round((atual || 0) * 10) + decimos)) / 10);
    }

    // Posição horizontal -> estrela (0 a 4) e fração dela. A folga entre duas conta para a da direita.
    function posicao(x) {
      var filhos = slider.children;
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

    // pointercancel (a tela rolou, ligação chegou): a nota volta ao que estava.
    function cancelar() {
      if (gesto) {
        gesto = null;
        pintar(atual);
      }
    }

    slider.addEventListener("keydown", function (evento) {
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
    });
    slider.addEventListener("pointerdown", function (evento) {
      if (!editavel || gesto || evento.button !== 0) {
        return;
      }
      gesto = { ponteiro: evento.pointerId, x: evento.clientX, arrastou: false };
      try {
        slider.setPointerCapture(evento.pointerId);
      } catch (falha) {
        // Sem captura o gesto ainda vale enquanto o dedo ficar sobre as estrelas.
      }
    });
    slider.addEventListener("pointermove", function (evento) {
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
    });
    slider.addEventListener("pointerup", function (evento) {
      if (!gesto || evento.pointerId !== gesto.ponteiro) {
        return;
      }
      var fim = gesto;
      gesto = null;
      escolher(fim.arrastou ? valorArrastado(evento.clientX) : posicao(evento.clientX).estrela + 1);
    });
    slider.addEventListener("pointercancel", cancelar);

    return { mostrar: mostrar, somar: somar, cancelar: cancelar };
  }

  // ---------- Folha "Dar nota" ----------

  var novo = null; // jogo recém-adicionado: { salvar(nota) -> bool }

  function pintarNumero(valor) {
    elemento("folha-nota").classList.toggle("sem-valor", valor === null);
    elemento("nota-numero").textContent = regras.formatarNota(valor);
    elemento("nota-de").hidden = valor === null;
    elemento("nota-passo").textContent = valor === null ? "–" : regras.formatarNota(valor);
  }

  function pintarFolha() {
    elemento("nota-menos").disabled = nota === null || nota <= 0;
    elemento("nota-mais").disabled = nota === 5;
    elemento("limpar-nota").disabled = nota === null;
    elemento("pronto-nota").disabled = Boolean(novo) && nota === null;
    folha.mostrar(nota, true);
  }

  function escolher(valor) {
    nota = valor;
    pintarFolha();
    elemento("anuncio-nota").textContent = doLeitor(nota);
  }

  function abrir(valor, jogoNovo) {
    nota = valor;
    novo = jogoNovo || null;
    elemento("folha-nota").classList.toggle("tela--nova", Boolean(novo));
    elemento("pronto-nota").textContent = novo ? "Salvar nota" : "Aplicar nota";
    elemento("agora-nao").hidden = !novo;
    elemento("mensagem-nota").textContent = "";
    elemento("anuncio-nota").textContent = "";
    pintarFolha();
    elemento("folha-nota").showModal();
    elemento("nota-estrelas").focus();
  }

  function fechar() {
    folha.cancelar();
    elemento("folha-nota").close();
  }

  function iniciar(aplicada) {
    aoAplicar = aplicada;
    folha = controle(elemento("nota-estrelas"), escolher, pintarNumero);
    [["nota-menos", -1], ["nota-mais", 1]].forEach(function (par) {
      elemento(par[0]).addEventListener("click", function () {
        folha.somar(par[1]);
        // O botão pode ter acabado de desligar no limite.
        if (this.disabled) {
          elemento("nota-estrelas").focus();
        }
      });
    });
    elemento("limpar-nota").addEventListener("click", function () {
      escolher(null);
      elemento("nota-estrelas").focus();
    });
    elemento("pronto-nota").addEventListener("click", function () {
      if (novo) {
        if (novo.salvar(nota)) {
          fechar();
        } else {
          elemento("mensagem-nota").textContent = "Não foi possível salvar a nota. O jogo já está na coleção.";
        }
        return;
      }
      fechar();
      aoAplicar(nota);
    });
    elemento("fechar-nota").addEventListener("click", fechar);
    elemento("agora-nao").addEventListener("click", fechar);
    elemento("folha-nota").addEventListener("close", folha.cancelar);
  }

  return { iniciar: iniciar, abrir: abrir, fechar: fechar, estrelas: estrelas, controle: controle };
})();
