(function () {
  "use strict";

  var AVATAR_PADRAO = "img/avatar.svg";
  var FUNDO_PADRAO = "img/banner.webp";
  var ERROS_FUNDO = {
    tipo: "Escolha uma imagem JPG, PNG ou WebP.",
    tamanho: "A imagem passa de 20 MB.",
    corrompido: "Não foi possível abrir a imagem. O arquivo pode estar corrompido.",
    grande: "A imagem ficou grande demais mesmo reduzida. Escolha outra.",
    falha: "Não foi possível preparar a imagem neste navegador."
  };
  var pedidoDeFundo = null;

  var ERROS_FOTO = {
    tipo: "Escolha uma imagem JPG, PNG ou WebP.",
    tamanho: "A imagem pode ter no máximo 20 MB.",
    corrompido: "Não foi possível abrir a imagem. O arquivo pode estar corrompido.",
    grande: "A foto ficou grande demais mesmo reduzida. Escolha outra.",
    falha: "Não foi possível preparar a foto neste navegador."
  };

  var ERROS_CAPA = {
    tipo: ERROS_FOTO.tipo,
    tamanho: ERROS_FOTO.tamanho,
    corrompido: ERROS_FOTO.corrompido,
    grande: "A capa ficou grande demais mesmo reduzida. Escolha outra.",
    falha: "Não foi possível preparar a capa neste navegador."
  };

  var ERROS_GRAVAR_CAPA = {
    teto: "o limite de 150 capas foi atingido",
    espaco: "falta espaço no navegador",
    invalida: "a imagem não pôde ser guardada"
  };

  var ERROS_BUSCA = {
    limite: "Limite de buscas do mês quase atingido: a busca automática pausou.",
    recusada: "Chave recusada: troque a chave na configuração.",
    pausa: "O RAWG pediu uma pausa. A busca automática volta quando a página for recarregada.",
    desligado: "A busca automática foi desligada nesta sessão: o RAWG não respondeu a este navegador.",
    tempo: "O RAWG demorou demais para responder.",
    rede: "Não foi possível falar com o RAWG.",
    servidor: "O RAWG não respondeu como esperado.",
    "proxy-limite": "Você chegou ao limite de buscas de hoje.",
    "proxy-cota": "A cota de buscas do site acabou por enquanto.",
    "proxy-fora": "A busca automática está fora do ar."
  };

  var RESULTADOS_TESTE = {
    ok: "Chave funcionando.",
    recusada: "Chave recusada: troque a chave na configuração.",
    cors: "O RAWG não aceita pedidos deste navegador. Também pode ser falta de conexão ou chave errada.",
    limite: "Limite de buscas do mês quase atingido: o teste não foi feito.",
    falha: "Não foi possível testar agora. Tente de novo mais tarde."
  };

  var ESPERA_BUSCA_MS = 450;
  var MIN_BUSCA = 3;
  var TEMPO_IMAGEM_MS = 8000;

  var TEMPO_SUCESSO_MS = 4000;
  var VISTAS = ["inicio", "jogos", "tierlist"];
  var TITULOS_DAS_VISTAS = { inicio: "perfil-nome", jogos: "titulo-jogos", tierlist: "titulo-tierlist" };
  // Depois de remover, o próximo card sobe para o mesmo lugar: um duplo clique logo em seguida
  // cairia no botão dele e abriria outro confirm().
  var BLOQUEIO_APOS_REMOVER_MS = 500;

  var ERROS_ARQUIVO = {
    grande: "O arquivo passa de 8 MB. Nada foi alterado.",
    json: "O arquivo não é um JSON válido ou está incompleto. Nada foi alterado.",
    formato: "Este arquivo não é um backup do SavePoint. Nada foi alterado.",
    futuro: "O arquivo vem de uma versão mais nova do SavePoint. Recarregue a página e tente de novo.",
    capas: "O arquivo tem mais de 150 capas. Nada foi alterado.",
    abrir: "Não foi possível abrir o arquivo. Nada foi alterado.",
    leitura: "Os dados salvos neste navegador não puderam ser lidos. Nada foi alterado.",
    mudou: "Os dados mudaram depois da cópia; nada foi alterado. Baixe ou compartilhe uma nova cópia.",
    espaco: "Não coube no espaço do navegador; nada foi alterado. Libere espaço removendo jogos ou capas e tente de novo."
  };

  var armazenamento;
  var regras;
  var transferencia;
  var backup = null; // estado da janela "Backup"; um objeto novo a cada abertura
  var dados;
  var estado;
  var perfil;
  var rawg;
  var rascunho = null; // o que está na janela "Editar perfil"; um objeto novo a cada abertura
  var processandoCapa = false; // "Trocar capa" em andamento
  var adicionando = false; // esperando a capa para adicionar
  var capaArquivo = null; // { promessa } da capa enviada no formulário
  var capaSugerida = null; // { promessa } da capa da sugestão escolhida
  var sugestoes = [];
  var sugestaoAtiva = -1;
  var buscaNumero = 0;
  var buscaControle = null;
  var buscaEspera = null;
  var testandoChave = false;
  var trocandoChave = false;
  var ocupado = false; // há uma confirmação aberta
  var aoConfirmar = null; // { sim, nao } da confirmação aberta
  var ficha = null; // rascunho da janela "Editar jogo": nada é gravado até "Salvar alterações"
  var estrelasDoJogo;
  var idDoRepetido = null; // jogo com o mesmo título, para "Abrir jogo"
  var idNoMover = null;
  var bloqueadoAte = 0; // até quando Remover, Importar e "Começar coleção vazia" ignoram cliques
  var idNaJanela = null; // jogo aberto na janela "Editar jogo"
  var acaoDeOrigem = "abrir"; // o botão que abriu a janela, para o foco voltar a ele
  var filtro = ""; // status mostrado na aba Jogos; "" é "Todos". Não é gravado.
  var convite = false; // a troca de aba veio de "Adicionar um jogo"
  var busca = ""; // texto da busca na coleção; não é gravado
  var editandoTier = false; // modo de edição da Tier List
  var focoDoEditor = "editar-perfil"; // quem abriu "Editar perfil"
  var notaDesenhos;
  var relogios = {}; // temporizadores dos avisos de sucesso, por id

  function tem(mapa, chave) {
    return Object.prototype.hasOwnProperty.call(mapa, chave);
  }

  function elemento(id) {
    return document.getElementById(id);
  }

  function criar(tag, classe, texto) {
    var novo = document.createElement(tag);
    if (classe) {
      novo.setAttribute("class", classe);
    }
    if (texto !== undefined) {
      novo.textContent = texto;
    }
    return novo;
  }

  function contar(jogos, status) {
    return jogos.filter(function (jogo) {
      return jogo.status === status;
    }).length;
  }

  function plural(quantidade, um, varios) {
    return quantidade + " " + (quantidade === 1 ? um : varios);
  }

  function rotuloStatus(valor) {
    var achado = armazenamento.STATUS.filter(function (status) {
      return status.valor === valor;
    })[0];
    return achado ? achado.rotulo : "Status desconhecido";
  }

  function preencherStatus(select) {
    armazenamento.STATUS.forEach(function (status) {
      var opcao = criar("option", "", status.rotulo);
      opcao.value = status.valor;
      select.appendChild(opcao);
    });
  }

  function podeEditar() {
    return estado.podeGravar && (estado.situacao === "salvo" || estado.situacao === "novo");
  }

  function mostrarFoto(id, foto) {
    var imagem = elemento(id);
    var origem = foto || AVATAR_PADRAO;
    if (imagem.getAttribute("src") !== origem) {
      imagem.setAttribute("src", origem);
    }
    pintarIniciais(imagem);
  }

  function pintarFundo() {
    var origem = armazenamento.lerFundo() || FUNDO_PADRAO;
    document.querySelectorAll(".perfil__banner, .retrato__fundo").forEach(function (imagem) {
      if (imagem.getAttribute("src") !== origem) {
        imagem.setAttribute("src", origem);
      }
    });
  }

  function abrirFundo() {
    pedidoDeFundo = null;
    elemento("mensagem-fundo").textContent = "";
    elemento("escolher-fundo").disabled = false;
    elemento("fundo-padrao").disabled = !armazenamento.lerFundo();
    elemento("folha-fundo").showModal();
    elemento("escolher-fundo").focus();
  }

  function aplicarFundo(url, aviso) {
    if (!armazenamento.gravarFundo(url)) {
      elemento("mensagem-fundo").textContent = "Não foi possível salvar: falta espaço no navegador.";
      elemento("escolher-fundo").disabled = false;
      return;
    }
    exigirNovaCopia();
    pintarFundo();
    elemento("folha-fundo").close();
    mensagemPerfil(aviso, true);
  }

  function trocarFundo() {
    var entrada = elemento("campo-fundo");
    var arquivo = entrada.files && entrada.files[0];
    entrada.value = "";
    if (!arquivo) {
      return;
    }
    var meu = pedidoDeFundo = {};
    elemento("mensagem-fundo").textContent = "Preparando a imagem…";
    elemento("escolher-fundo").disabled = true;
    window.SAVEPOINT.foto.preparar(arquivo, "fundo").then(function (url) {
      // Quem fechou a folha desistiu.
      if (meu === pedidoDeFundo && elemento("folha-fundo").open) {
        aplicarFundo(url, "Capa de fundo atualizada.");
      }
    }, function (erro) {
      if (meu === pedidoDeFundo) {
        elemento("mensagem-fundo").textContent = ERROS_FUNDO[erro] || ERROS_FUNDO.falha;
        elemento("escolher-fundo").disabled = false;
      }
    });
  }

  // A logo volta ao Início. Numa tela aberta, vale o mesmo que o "Voltar" dela.
  function tocarNaLogo(evento) {
    var janela = evento.currentTarget.closest("dialog");
    if (ocupado) {
      return;
    }
    if (janela.id === "folha-nota") {
      notaDesenhos.fechar();
      janela = elemento("editar-jogo").open ? elemento("editar-jogo") : null;
    }
    var ir = function () {
      if (janela && janela.open) {
        janela.close();
      }
      location.hash = "inicio";
    };
    if (janela && janela.id === "editar-jogo" && textoMudou()) {
      confirmar({ titulo: "Descartar o que você escreveu?", texto: "As alterações deste jogo não foram salvas.", sim: "Descartar", perigo: true }, ir);
    } else {
      ir();
    }
  }

  function darNotaAoNovo(id) {
    var jogo = estado.jogos[posicaoDe(id)];
    if (!jogo) {
      return;
    }
    elemento("nota-titulo").textContent = jogo.titulo;
    elemento("nota-capa").replaceChildren(criarCapa(jogo));
    notaDesenhos.abrir(null, {
      salvar: function (nota) {
        recarregar();
        if (!podeEditar() || posicaoDe(id) < 0) {
          return false;
        }
        var salvou = gravar(estado.jogos.map(function (item) {
          if (item.id !== id) {
            return item;
          }
          var copia = armazenamento.copiarJogo(item);
          copia.nota = nota;
          copia.atualizadoEm = new Date().toISOString();
          return copia;
        }));
        if (salvou) {
          mensagemPerfil("Nota salva.", true);
        }
        return salvou;
      }
    });
  }

  // Sem foto, as iniciais do nome cobrem a imagem padrão.
  function pintarIniciais(imagem) {
    var semFoto = imagem.getAttribute("src") === AVATAR_PADRAO;
    var letras = imagem.nextElementSibling;
    imagem.classList.toggle("sem-foto", semFoto);
    letras.hidden = !semFoto;
    letras.textContent = semFoto ? window.SAVEPOINT.tierlist.iniciais(perfil.nome) : "";
  }

  // Só a página: a janela de edição não é tocada, a pessoa pode estar digitando nela.
  function montarPerfil() {
    mostrarFoto("perfil-avatar", perfil.foto);
    mostrarFoto("topo-avatar", perfil.foto);
    elemento("perfil-nome").textContent = perfil.nome;

    elemento("editar-perfil").disabled = !perfil.podeGravar;
    elemento("trocar-fundo").disabled = !perfil.podeGravar;
    pintarFundo();
    elemento("menu-editar").disabled = !perfil.podeGravar;
    elemento("perfil").hidden = false;
  }

  // Escreve um aviso. "some": é um aviso de sucesso e sai sozinho; erros ficam.
  function escrever(id, texto, some) {
    clearTimeout(relogios[id]);
    elemento(id).textContent = texto;
    if (some && texto) {
      relogios[id] = setTimeout(function () {
        elemento(id).textContent = "";
      }, TEMPO_SUCESSO_MS);
    }
  }

  // Fica fora das abas: aparece em qualquer uma.
  function mensagemPerfil(texto, some) {
    escrever("mensagem-perfil", texto, some);
  }

  // Relê o perfil antes de alterar, para não apagar o que outra aba gravou.
  function recarregarPerfil() {
    perfil = armazenamento.carregarPerfil(dados);
    montarAvisos();
    montarPerfil();
    return perfil.podeGravar;
  }

  // Grava só o que mudou sobre o perfil relido. Se falhar, o perfil fica como estava.
  function gravarPerfil(mudanca) {
    if (!recarregarPerfil()) {
      return false;
    }
    var novo = {
      nome: tem(mudanca, "nome") ? mudanca.nome : perfil.nome,
      foto: tem(mudanca, "foto") ? mudanca.foto : perfil.foto,
      podeGravar: true,
      futuro: false
    };
    if (!armazenamento.salvarPerfil(novo)) {
      return false;
    }
    perfil = novo;
    montarPerfil();
    return true;
  }

  function mensagemEditor(texto) {
    elemento("mensagem-editor").textContent = texto;
  }

  function montarEditor() {
    mostrarFoto("editor-avatar", rascunho.foto);
    elemento("alterar-foto").setAttribute("aria-label", rascunho.foto ? "Trocar foto" : "Adicionar foto");
    elemento("alterar-foto").disabled = rascunho.processando;
    contarNome();
    elemento("campo-foto").disabled = rascunho.processando;
    elemento("remover-foto").disabled = rascunho.processando || !rascunho.foto;
    elemento("salvar-perfil").disabled = rascunho.processando;
  }

  function contarNome() {
    var usados = armazenamento.contarVisiveis(elemento("campo-nome").value);
    elemento("nome-conta").textContent = usados >= 30 ? usados + "/40" : "";
  }

  // O foco volta a quem abriu; se o lápis não dá para focar, ao avatar do cabeçalho.
  function devolverFoco() {
    var origem = elemento(focoDoEditor);
    (origem.disabled || !origem.getClientRects().length ? elemento("menu-perfil") : origem).focus();
  }

  function abrirEditor() {
    mensagemPerfil("");
    if (!recarregarPerfil()) {
      mensagemPerfil("Não foi possível salvar");
      devolverFoco();
      return;
    }
    rascunho = { nomeInicial: perfil.nome, fotoInicial: perfil.foto, foto: perfil.foto, processando: false };
    elemento("campo-nome").value = perfil.nome;
    mensagemEditor("");
    montarEditor();
    elemento("editor").showModal();
  }

  // Cancelar, ✕ e Esc só fecham: o rascunho é descartado e nada é gravado.
  function fecharEditor() {
    elemento("editor").close();
  }

  function salvarEdicao(evento) {
    evento.preventDefault();
    if (rascunho.processando) {
      return;
    }
    var campo = elemento("campo-nome");
    var nome = armazenamento.limparTitulo(campo.value);
    var mudanca = {};
    if (nome !== rascunho.nomeInicial) {
      if (!nome || !armazenamento.nomeCabe(nome)) {
        mensagemEditor(nome ? "O nome pode ter no máximo 40 caracteres." : "Escreva um nome. O nome anterior foi mantido.");
        campo.focus();
        return;
      }
      mudanca.nome = nome;
    }
    if (rascunho.foto !== rascunho.fotoInicial) {
      mudanca.foto = rascunho.foto;
    }
    // Sem nenhuma mudança não há o que gravar.
    if (!Object.keys(mudanca).length) {
      fecharEditor();
      return;
    }
    if (!gravarPerfil(mudanca)) {
      mensagemEditor("Não foi possível salvar");
      return;
    }
    fecharEditor();
    mensagemPerfil("Perfil atualizado.", true);
  }

  function escolherArquivo() {
    elemento("campo-foto").click();
  }

  function trocarFoto() {
    var entrada = elemento("campo-foto");
    var arquivo = entrada.files && entrada.files[0];
    entrada.value = ""; // permite escolher o mesmo arquivo de novo
    var meu = rascunho;
    if (!arquivo || !meu || meu.processando) {
      return;
    }
    meu.processando = true;
    montarEditor();
    mensagemEditor("Processando a foto…");

    function terminar(acao) {
      // A janela foi fechada (ou reaberta) enquanto a foto era preparada: o resultado não vale mais.
      if (rascunho !== meu || !elemento("editor").open) {
        return;
      }
      meu.processando = false;
      acao();
      montarEditor();
      // Desabilitar o botão tirou o foco dele; devolve só se ninguém o levou para outro lugar.
      var ativo = document.activeElement;
      if (ativo === document.body || ativo === elemento("editor")) {
        elemento("alterar-foto").focus();
      }
    }

    window.SAVEPOINT.foto.preparar(arquivo).then(function (url) {
      terminar(function () {
        meu.foto = url;
        mensagemEditor("Foto pronta. Salve para aplicar.");
      });
    }, function (codigo) {
      terminar(function () {
        mensagemEditor(tem(ERROS_FOTO, codigo) ? ERROS_FOTO[codigo] : ERROS_FOTO.falha);
      });
    });
  }

  function removerFoto() {
    rascunho.foto = null;
    montarEditor();
    mensagemEditor("Foto removida. Salve para aplicar.");
    elemento("alterar-foto").focus(); // "Remover foto" acabou de ser desabilitado
  }

  // "tag": dentro de botão a capa é um span. Sem imagem, aparecem as iniciais.
  function criarCapa(jogo, tag) {
    var capa = criar(tag || "div", "capa");
    capa.classList.add("capa--padrao");
    var letras = criar("span", "capa__iniciais", window.SAVEPOINT.tierlist.iniciais(jogo.titulo));
    letras.setAttribute("aria-hidden", "true");
    capa.appendChild(letras);
    var url = jogo.capa ? armazenamento.lerCapa(jogo.capa) : null;
    if (url) {
      var imagem = criar("img", "capa__imagem");
      imagem.alt = "";
      // Se a imagem salva não abrir, voltam as iniciais.
      imagem.addEventListener("error", function () {
        capa.classList.remove("capa--imagem");
        imagem.remove();
      });
      imagem.src = url;
      capa.classList.add("capa--imagem");
      capa.appendChild(imagem);
    }
    return capa;
  }

  // Status e nota numa linha. A "★" fica no texto; na tela, o CSS põe o ícone por cima.
  function criarMeta(jogo, comCheck) {
    var meta = criar("span", "meta");
    var classe = "status status--" + jogo.status + (comCheck && jogo.status === "finalizado" ? " status--check" : "");
    meta.appendChild(criar("span", classe, rotuloStatus(jogo.status)));
    if (jogo.nota !== null) {
      var nota = criar("span", "meta__nota");
      var estrela = criar("span", "estrela-nota", "★");
      estrela.setAttribute("aria-hidden", "true");
      nota.appendChild(estrela);
      nota.appendChild(document.createTextNode(" " + regras.formatarNota(jogo.nota)));
      meta.appendChild(nota);
    }
    return meta;
  }

  // O card só se lê: um único botão, esticado sobre ele, abre a janela "Editar jogo".
  function criarCard(jogo) {
    var titulo = criar("h3", "capa__titulo", jogo.titulo);
    titulo.dir = "auto";

    var meta = criarMeta(jogo);
    if (jogo.nota !== null) {
      meta.lastChild.setAttribute("aria-hidden", "true"); // o leitor de tela usa o p.nota
    }
    var texto = criar("div", "card__texto");
    texto.appendChild(titulo);
    texto.appendChild(meta);
    texto.appendChild(criar("p", "nota so-leitor", jogo.nota === null ? "Sem nota" : "Nota: " + regras.formatarNota(jogo.nota) + " de 5"));

    var mais = criar("span", "card__mais");
    mais.setAttribute("aria-hidden", "true");
    mais.appendChild(criar("span", "icone icone--trespontos"));

    var abrir = criar("button", "card__abrir");
    abrir.type = "button";
    abrir.setAttribute("data-id", jogo.id);
    abrir.setAttribute("data-acao", "abrir");
    abrir.setAttribute("aria-label", "Editar " + jogo.titulo);
    abrir.setAttribute("aria-haspopup", "dialog");
    abrir.title = jogo.titulo; // na tela o título é cortado

    var card = criar("li", jogo.nota === null ? "card" : "card card--" + (jogo.nota < 3 ? "coral" : jogo.nota < 5 ? "ciano" : "dourado"));
    card.appendChild(criarCapa(jogo));
    card.appendChild(mais);
    card.appendChild(texto);
    card.appendChild(abrir);
    return card;
  }

  // ---------- Confirmação (no lugar da janela do navegador) ----------

  // opcoes: { titulo, texto, sim, perigo }
  function confirmar(opcoes, sim, nao) {
    var janela = elemento("confirmar");
    if (janela.open) {
      return;
    }
    ocupado = true;
    aoConfirmar = { sim: sim, nao: nao, aceito: false };
    elemento("confirmar-titulo").textContent = opcoes.titulo;
    elemento("confirmar-texto").textContent = opcoes.texto;
    var botao = elemento("confirmar-sim");
    botao.textContent = opcoes.sim;
    botao.className = "botao botao--largo " + (opcoes.perigo ? "botao--perigo" : "botao--principal");
    janela.showModal();
    elemento("confirmar-nao").focus();
  }

  // Botão, Cancelar ou Esc: a ação só roda depois de a confirmação fechar (o foco já voltou).
  function aoFecharConfirmacao() {
    var pedido = aoConfirmar;
    if (!pedido || elemento("confirmar").open) {
      return;
    }
    aoConfirmar = null;
    ocupado = false;
    var acao = pedido.aceito ? pedido.sim : pedido.nao;
    if (acao) {
      acao();
    }
  }

  // ---------- Janela "Editar jogo" ----------

  function seletorDaJanela() {
    return elemento("editar-jogo").querySelector('select[data-acao="status"]');
  }

  function textoMudou() {
    return Boolean(ficha) && armazenamento.limparComentario(ficha.comentario) !== ficha.base.comentario;
  }

  function fichaMudou() {
    return Boolean(ficha) && (ficha.status !== ficha.base.status || ficha.nota !== ficha.base.nota ||
      ficha.capa !== null || textoMudou());
  }

  function descartarJanela() {
    ficha = null;
    idNaJanela = null;
    notaDesenhos.fechar();
    elemento("editar-jogo").close();
  }

  // O que a pessoa não mexeu acompanha o que está gravado (outra aba pode ter mudado).
  function acompanhar(jogo) {
    ["status", "nota"].forEach(function (campo) {
      if (ficha[campo] === ficha.base[campo]) {
        ficha[campo] = jogo[campo];
      }
    });
    if (!textoMudou()) {
      ficha.comentario = jogo.comentario || "";
    }
    ficha.base = { status: jogo.status, nota: jogo.nota, comentario: jogo.comentario };
  }

  function mostrarCapaDaJanela(jogo) {
    var capa = criarCapa(ficha.capa ? { titulo: jogo.titulo, capa: null } : jogo);
    if (ficha.capa) {
      var imagem = criar("img", "capa__imagem");
      imagem.alt = "";
      imagem.src = ficha.capa;
      capa.classList.add("capa--imagem");
      capa.appendChild(imagem);
    }
    capa.classList.add("janela__capa");
    elemento("jogo-capa").replaceChildren(capa);
    var tem = capa.classList.contains("capa--imagem");
    elemento("editar-jogo").classList.toggle("tela--sem-capa", !tem);
    elemento("trocar-capa-texto").textContent = tem ? "Trocar capa" : "Adicionar capa";
  }

  function atualizarJanela() {
    var janela = elemento("editar-jogo");
    if (!janela.open || !ficha) {
      return;
    }
    var jogo = estado.jogos[posicaoDe(ficha.id)];
    if (!jogo) {
      // Coleção ilegível ou bloqueada não é remoção: o rascunho fica na tela.
      if (podeEditar()) {
        descartarJanela();
        mensagemPerfil("Este jogo já foi removido em outra aba.");
        focarTitulo();
      } else {
        elemento("mensagem-jogo").textContent = textosDeAviso().join(" ");
      }
      return;
    }
    acompanhar(jogo);
    var editavel = podeEditar();
    var bloqueado = !editavel && !fichaMudou();
    mostrarCapaDaJanela(jogo);
    elemento("jogo-titulo").textContent = jogo.titulo;

    var status = seletorDaJanela();
    var rotulo = elemento("rotulo-jogo-status");
    status.id = "status-" + jogo.id;
    status.setAttribute("data-id", jogo.id);
    status.className = "status--" + ficha.status;
    status.disabled = bloqueado;
    status.value = ficha.status;
    status.parentNode.htmlFor = status.id;
    rotulo.querySelector("span").textContent = " de " + jogo.titulo;

    var botaoNota = elemento("abrir-nota");
    botaoNota.disabled = bloqueado;
    botaoNota.setAttribute("data-id", jogo.id);
    botaoNota.setAttribute("aria-label", "Dar nota a " + jogo.titulo + ". " +
      (ficha.nota === null ? "Sem nota" : "Nota atual: " + regras.formatarNota(ficha.nota) + " de 5"));
    elemento("nota-valor").textContent = regras.formatarNota(ficha.nota);
    estrelasDoJogo.mostrar(ficha.nota, !bloqueado);

    var comentario = elemento("campo-comentario");
    if (comentario.value !== ficha.comentario) {
      comentario.value = ficha.comentario;
    }
    comentario.readOnly = !editavel;
    contarComentario();

    var trocar = elemento("trocar-capa-jogo");
    var remover = elemento("remover-jogo");
    elemento("trocar-capa-de").textContent = " de " + jogo.titulo;
    elemento("remover-de").textContent = " " + jogo.titulo;
    [trocar, remover].forEach(function (botao) {
      botao.setAttribute("data-id", jogo.id);
      botao.disabled = !editavel;
    });
    elemento("salvar-jogo").disabled = bloqueado || ficha.processando;

    // Os avisos da página ficam atrás da janela: são repetidos aqui.
    if (!editavel || estado.falhaGravacao) {
      elemento("mensagem-jogo").textContent = textosDeAviso().join(" ");
    }
    if (document.activeElement && document.activeElement.disabled) {
      elemento("fechar-jogo").focus();
    }
  }

  function contarComentario() {
    elemento("comentario-conta").textContent = elemento("campo-comentario").value.length + "/" + armazenamento.MAX_COMENTARIO;
  }

  function abrirJogo(id, acao) {
    if (ocupado || posicaoDe(id) < 0) {
      return;
    }
    var jogo = estado.jogos[posicaoDe(id)];
    var janela = elemento("editar-jogo");
    idNaJanela = id;
    ficha = {
      id: id, status: jogo.status, nota: jogo.nota, comentario: jogo.comentario || "", capa: null, processando: false,
      base: { status: jogo.status, nota: jogo.nota, comentario: jogo.comentario }
    };
    acaoDeOrigem = acao || "abrir";
    elemento("mensagem-jogo").textContent = "";
    elemento("capa-rascunho").textContent = "";
    elemento("salvar-jogo-texto").textContent = "Salvar alterações";
    janela.showModal();
    atualizarJanela();
    janela.scrollTop = 0;
    // Nunca num select ou textarea: o iOS abre a lista (ou o teclado) sozinho.
    elemento("fechar-jogo").focus({ preventScroll: true });
  }

  // X e Esc descartam; só há pergunta quando o texto foi mexido.
  function pedirParaFechar() {
    if (!textoMudou()) {
      elemento("editar-jogo").close();
      return;
    }
    confirmar({ titulo: "Descartar o que você escreveu?", texto: "As alterações deste jogo não foram salvas.", sim: "Descartar", perigo: true }, function () {
      elemento("editar-jogo").close();
    });
  }

  // O foco volta ao card do jogo.
  function aoFecharJanela() {
    var id = idNaJanela;
    if (id === null || elemento("editar-jogo").open) {
      return;
    }
    idNaJanela = null;
    ficha = null;
    if (!focarControle(acaoDeOrigem, id) && !focarControle("abrir", id)) {
      focarTitulo();
    }
  }

  function falhaAoSalvar(texto) {
    elemento("mensagem-jogo").textContent = texto;
    elemento("salvar-jogo-texto").textContent = "Tentar salvar de novo";
    elemento("salvar-jogo").disabled = false;
  }

  function salvarJogo(evento) {
    evento.preventDefault();
    if (!ficha || ocupado || ficha.processando) {
      return;
    }
    var meu = ficha;
    mostrarMensagem("");
    recarregar();
    if (ficha !== meu) {
      return;
    }
    var posicao = posicaoDe(meu.id);
    if (!podeEditar() || posicao < 0) {
      falhaAoSalvar(textosDeAviso().join(" ") + " O que você escreveu continua aqui.");
      return;
    }
    if (!fichaMudou()) {
      elemento("editar-jogo").close();
      return;
    }
    var anterior = estado.jogos[posicao].capa;
    var nova = null;
    if (meu.capa) {
      var gravada = armazenamento.gravarCapa(meu.capa, anterior);
      if (!gravada.id) {
        meu.capa = null;
        atualizarJanela();
        elemento("capa-rascunho").textContent = "";
        falhaAoSalvar("A capa não foi trocada: " + ERROS_GRAVAR_CAPA[gravada.erro] + ". As outras alterações continuam aqui.");
        return;
      }
      nova = gravada.id;
    }
    var atividade = meu.status !== meu.base.status || meu.nota !== meu.base.nota || textoMudou();
    var salvou = gravar(estado.jogos.map(function (jogo) {
      if (jogo.id !== meu.id) {
        return jogo;
      }
      var novo = armazenamento.copiarJogo(jogo);
      novo.status = meu.status;
      novo.nota = meu.nota;
      novo.comentario = armazenamento.limparComentario(meu.comentario);
      if (nova) {
        novo.capa = nova;
      }
      if (atividade) {
        novo.atualizadoEm = new Date().toISOString();
      }
      return novo;
    }));
    if (!salvou) {
      armazenamento.apagarCapa(nova);
      falhaAoSalvar("Não foi possível salvar. O que você escreveu continua aqui.");
      return;
    }
    if (nova) {
      descartarCapa(anterior);
    }
    elemento("editar-jogo").close();
    mensagemPerfil("Alterações salvas.", true);
  }

  // Estado vazio da aba Jogos: { icone, titulo, texto, botao, elo, acao } ou null.
  function mostrarVazio(opcoes) {
    var caixa = elemento("estado");
    caixa.hidden = !opcoes;
    if (!opcoes) {
      caixa.replaceChildren();
      return;
    }
    var icone = criar("span", "vazio__icone icone icone--" + opcoes.icone);
    icone.setAttribute("aria-hidden", "true");
    var partes = [icone, criar("h2", "vazio__titulo", opcoes.titulo)];
    if (opcoes.texto) {
      partes.push(criar("p", "", opcoes.texto));
    }
    if (opcoes.acao) {
      var botao = criar("button", opcoes.elo ? "elo" : "botao botao--principal botao--largo", opcoes.botao);
      botao.type = "button";
      botao.id = "acao-vazio";
      botao.addEventListener("click", opcoes.acao);
      partes.push(botao);
    }
    caixa.replaceChildren.apply(caixa, partes);
  }

  function falhaGeral(mensagem) {
    elemento("aviso").appendChild(criar("p", "estado estado--erro", mensagem));
  }

  function textosDeAviso() {
    var avisos = [];
    if (estado.situacao === "ilegivel") {
      avisos.push("Não foi possível ler os jogos salvos neste navegador. Eles não foram alterados e a coleção está só para leitura." +
        (estado.podeGravar ? " Para recomeçar, use “Começar coleção vazia”." : ""));
    } else if (estado.situacao === "futuro") {
      avisos.push("Os jogos salvos vêm de uma versão mais nova do SAVEPOINT. Eles não foram alterados. Recarregue a página para usar a versão mais nova.");
    } else if (estado.situacao === "indisponivel") {
      avisos.push("O navegador não permite acessar o armazenamento local. A página está só para leitura e nada será salvo.");
    }
    if (!estado.podeGravar && estado.situacao !== "indisponivel") {
      avisos.push("Não é possível gravar neste navegador. A página está em modo somente leitura.");
    }
    if (perfil.futuro) {
      avisos.push("O perfil salvo vem de uma versão mais nova do SAVEPOINT. Ele não foi alterado e está só para leitura.");
    }
    if (estado.falhaBackup) {
      avisos.push("Não foi possível guardar uma cópia dos dados atuais. Nada foi alterado.");
    }
    if (estado.falhaGravacao) {
      avisos.push("Não foi possível salvar. A última alteração foi desfeita.");
    }
    if (estado.descartados > 0) {
      avisos.push(plural(estado.descartados, "item salvo era inválido e foi descartado", "itens salvos eram inválidos e foram descartados") +
        ". O que está gravado só muda na sua próxima alteração.");
    }
    return avisos;
  }

  function montarAvisos() {
    var destino = elemento("aviso");
    var avisos = textosDeAviso();
    // Só troca o conteúdo quando muda, para o leitor de tela não repetir o mesmo aviso.
    if (destino.textContent !== avisos.join("")) {
      destino.replaceChildren.apply(destino, avisos.map(function (texto) {
        return criar("p", "estado estado--erro", texto);
      }));
    }
  }

  // ---------- Abas e filtros ----------

  function vistaAtual() {
    var nome = window.location.hash.slice(1);
    return VISTAS.indexOf(nome) >= 0 ? nome : VISTAS[0];
  }

  function focarTitulo() {
    var titulo = elemento(TITULOS_DAS_VISTAS[vistaAtual()]);
    // No Início vazio o perfil continua visível; sem ele, o título do convite.
    titulo.focus();
  }

  function visiveis() {
    var procurado = armazenamento.normalizarTitulo(busca);
    return estado.jogos.filter(function (jogo) {
      return (!filtro || jogo.status === filtro) &&
        (!procurado || armazenamento.normalizarTitulo(jogo.titulo).indexOf(procurado) >= 0);
    });
  }

  function rotuloFiltro(status) {
    return status.valor === "finalizado" ? "Finalizados" : status.rotulo;
  }

  // Os botões são criados uma vez só: redesenhar não tira o foco deles.
  function criarFiltros() {
    [{ valor: "", rotulo: "Todos" }].concat(armazenamento.STATUS).forEach(function (status) {
      var botao = criar("button", "filtros__botao");
      botao.type = "button";
      botao.setAttribute("data-filtro", status.valor);
      botao.appendChild(criar("span", "", rotuloFiltro(status)));
      botao.appendChild(document.createTextNode(" "));
      botao.appendChild(criar("span", "filtros__conta"));
      botao.addEventListener("click", function () {
        filtro = status.valor;
        renderizar();
      });
      elemento("filtros-lista").appendChild(botao);
    });
  }

  function limparFiltro() {
    filtro = "";
    renderizar();
  }

  function limparBusca() {
    busca = "";
    elemento("busca-colecao").value = "";
    renderizar();
    elemento("busca-colecao").focus();
  }

  function abrirPainel() {
    var painel = elemento("painel-adicionar");
    if (painel.open || !podeEditar()) {
      return;
    }
    elemento("mensagem-adicionar").textContent = "";
    elemento("abrir-repetido").hidden = true;
    painel.showModal();
    elemento("novo-titulo").focus();
  }

  function fecharPainel() {
    elemento("painel-adicionar").close();
  }

  function montarJogos() {
    elemento("filtros-lista").querySelectorAll("button").forEach(function (botao) {
      var valor = botao.getAttribute("data-filtro");
      botao.setAttribute("aria-pressed", String(valor === filtro));
      botao.querySelector(".filtros__conta").textContent = String(valor ? contar(estado.jogos, valor) : estado.jogos.length);
    });
    elemento("abrir-filtros").classList.toggle("botao--ativo", Boolean(filtro));
    var chip = elemento("filtro-ativo");
    chip.hidden = !filtro;
    if (filtro) {
      var nome = rotuloFiltro({ valor: filtro, rotulo: rotuloStatus(filtro) });
      elemento("filtro-ativo-texto").textContent = nome + " · " + contar(estado.jogos, filtro);
      chip.setAttribute("aria-label", "Limpar o filtro " + nome);
    }
    // Coleção vazia: o único botão azul é o do convite.
    elemento("abrir-adicionar").classList.toggle("botao--principal", estado.jogos.length > 0);
    var jogos = visiveis();
    var lista = elemento("lista-jogos");
    lista.replaceChildren.apply(lista, jogos.map(criarCard));
    lista.hidden = jogos.length === 0;
    if (jogos.length) {
      mostrarVazio(null);
    } else if (!estado.jogos.length) {
      // Sem poder gravar, o aviso de recuperação é o que importa.
      mostrarVazio(podeEditar() ? {
        icone: "controle", titulo: "Nenhum jogo na coleção", texto: "Adicione um jogo para começar sua biblioteca.",
        botao: "Adicionar um jogo", acao: abrirPainel
      } : null);
    } else if (busca.trim()) {
      mostrarVazio({
        icone: "lupa-cinza", titulo: "Nenhum jogo encontrado",
        texto: "Não há jogos que correspondam a “" + busca.trim() + "”" + (filtro ? " com o status “" + rotuloStatus(filtro) + "”." : "."),
        botao: "Limpar busca", elo: true, acao: limparBusca
      });
    } else {
      mostrarVazio({
        icone: "lupa-cinza", titulo: "Nenhum jogo com o status “" + rotuloStatus(filtro) + "”",
        botao: "Limpar filtro", elo: true, acao: function () {
          limparFiltro();
          elemento("abrir-filtros").focus();
        }
      });
    }
  }

  function aoBuscarNaColecao() {
    busca = elemento("busca-colecao").value;
    renderizar();
  }

  // Lupa do cabeçalho: leva à busca na coleção.
  function irParaBusca() {
    function focar() {
      elemento("busca-colecao").focus();
    }
    if (vistaAtual() === "jogos") {
      focar();
      return;
    }
    window.addEventListener("hashchange", focar, { once: true });
    window.location.hash = "jogos";
  }

  // ---------- Menu do avatar ----------

  function itensDoMenu() {
    return Array.from(elemento("menu-lista").querySelectorAll('[role="menuitem"]')).filter(function (item) {
      return !item.hidden && !item.disabled;
    });
  }

  function menuAberto() {
    return !elemento("menu-lista").hidden;
  }

  function fecharMenu(devolver) {
    elemento("menu-lista").hidden = true;
    elemento("menu-perfil").setAttribute("aria-expanded", "false");
    if (devolver) {
      elemento("menu-perfil").focus();
    }
  }

  function abrirMenu(ultimo) {
    elemento("menu-lista").hidden = false;
    elemento("menu-perfil").setAttribute("aria-expanded", "true");
    var itens = itensDoMenu();
    if (itens.length) {
      itens[ultimo ? itens.length - 1 : 0].focus();
    }
  }

  function aoTeclarNoMenu(evento) {
    var itens = itensDoMenu();
    var atual = itens.indexOf(document.activeElement);
    var destino = null;
    if (!menuAberto()) {
      if (evento.key === "ArrowDown" || evento.key === "ArrowUp") {
        evento.preventDefault();
        abrirMenu(evento.key === "ArrowUp");
      }
      return;
    }
    if (evento.key === "Escape") {
      evento.preventDefault();
      fecharMenu(true);
    } else if (evento.key === "Tab") {
      fecharMenu(true); // o Tab segue a partir do avatar
    } else if (evento.key === "ArrowDown") {
      destino = (atual + 1) % itens.length;
    } else if (evento.key === "ArrowUp") {
      destino = (atual <= 0 ? itens.length : atual) - 1;
    } else if (evento.key === "Home") {
      destino = 0;
    } else if (evento.key === "End") {
      destino = itens.length - 1;
    }
    if (destino !== null) {
      evento.preventDefault();
      itens[destino].focus();
    }
  }

  function ligarMenu() {
    var botao = elemento("menu-perfil");
    botao.addEventListener("click", function () {
      if (menuAberto()) {
        fecharMenu(true);
      } else {
        abrirMenu();
      }
    });
    botao.parentNode.addEventListener("keydown", aoTeclarNoMenu);
    // Antes da ação de cada item: o menu fecha e o avatar fica como origem do foco.
    elemento("menu-lista").addEventListener("click", function () {
      fecharMenu(true);
    }, true);
    document.addEventListener("click", function (evento) {
      if (menuAberto() && !botao.parentNode.contains(evento.target)) {
        fecharMenu(false);
      }
    });
    elemento("menu-editar").addEventListener("click", function () {
      focoDoEditor = "menu-perfil";
      abrirEditor();
    });
  }

  function ferramentas() {
    return {
      criar: criar,
      criarCapa: function (jogo) {
        return criarCapa(jogo, "span");
      },
      meta: function (jogo) {
        return criarMeta(jogo, true);
      },
      plural: plural,
      edicao: editandoTier,
      editavel: podeEditar()
    };
  }

  function temMovido() {
    return estado.jogos.some(function (jogo) {
      return jogo.tierManual !== null;
    });
  }

  function montarTierList() {
    if (!podeEditar() || !estado.jogos.length) {
      editandoTier = false;
    }
    var semJogos = !estado.jogos.length;
    window.SAVEPOINT.tierlist.montar(elemento("fileiras"), estado.jogos, ferramentas());
    elemento("fileiras").hidden = semJogos;
    elemento("editar-tier").hidden = editandoTier || semJogos;
    elemento("editar-tier").disabled = !podeEditar();
    elemento("concluir-tier").hidden = !editandoTier;
    elemento("barra-tier").hidden = !editandoTier;
    elemento("voltar-automatico").disabled = !podeEditar() || !temMovido();
    elemento("estado-tierlist").hidden = !semJogos;
    elemento("tier-adicionar").hidden = !podeEditar();
  }

  function editarTier(editar) {
    editandoTier = editar;
    mostrarMensagem("");
    recarregar();
    elemento(editandoTier ? "concluir-tier" : "editar-tier").focus();
  }

  // Menu "Mover para…" ou arraste: "" volta ao automático. A data do jogo não muda.
  function escolherFileira(id, tier) {
    mudarTier(id, tier || null);
    focarControle("tier-cartao", id);
  }

  function abrirMover(id) {
    var jogo = estado.jogos[posicaoDe(id)];
    if (!jogo || !podeEditar()) {
      return;
    }
    idNoMover = id;
    elemento("mover-jogo").textContent = jogo.titulo;
    var automatico = "Automático (" + (regras.tierDe({ nota: jogo.nota }) || "Sem nota") + ")";
    var atual = jogo.tierManual || "";
    var opcoes = regras.TIERS.map(function (tier) {
      return tier.valor;
    }).concat("").map(function (valor) {
      var botao = criar("button", "mover__opcao" + (valor ? " mover__opcao--" + valor : " mover__opcao--auto"), valor || automatico);
      botao.type = "button";
      botao.setAttribute("data-tier", valor);
      botao.setAttribute("aria-pressed", String(valor === atual));
      if (valor) {
        botao.setAttribute("aria-label", "Fileira " + valor);
      }
      return botao;
    });
    elemento("mover-opcoes").replaceChildren.apply(elemento("mover-opcoes"), opcoes);
    elemento("mover").showModal();
    elemento("mover-opcoes").querySelector('[aria-pressed="true"]').focus();
  }

  function aoEscolherNoMover(evento) {
    var botao = evento.target.closest("[data-tier]");
    if (botao) {
      elemento("mover").close();
      escolherFileira(idNoMover, botao.getAttribute("data-tier"));
    }
  }

  function aoTeclarNaPagina(evento) {
    if (evento.key === "Escape" && !evento.defaultPrevented && editandoTier && vistaAtual() === "tierlist" &&
      !document.querySelector("dialog[open]") && !menuAberto()) {
      evento.preventDefault();
      editarTier(false);
    }
  }

  function voltarAoAutomatico() {
    if (ocupado) {
      return;
    }
    confirmar({
      titulo: "Voltar tudo ao automático?",
      texto: "Todos os jogos voltam à fileira automática. As fileiras escolhidas à mão serão perdidas.",
      sim: "Voltar ao automático"
    }, function () {
      mostrarMensagem("");
      recarregar();
      if (!podeEditar() || !temMovido()) {
        return;
      }
      if (gravar(estado.jogos.map(function (jogo) {
        var novo = armazenamento.copiarJogo(jogo);
        novo.tierManual = null;
        return novo;
      }))) {
        mensagemPerfil("Fileiras de volta ao automático.", true);
        focarTitulo();
      }
    });
  }

  function aoMudarDeAba() {
    // Com texto não salvo, a janela do jogo continua aberta.
    if (elemento("editar-jogo").open && !textoMudou()) {
      descartarJanela();
    }
    var ativo = document.activeElement;
    var adicionar = convite;
    convite = false;
    if (vistaAtual() !== "tierlist") {
      editandoTier = false;
    }
    fecharMenu(false);
    renderizar();
    window.scrollTo(0, 0);
    // "Adicionar um jogo" leva direto ao campo do título.
    if (adicionar && vistaAtual() === "jogos") {
      abrirPainel();
    } else if (ativo && ativo !== document.body && !ativo.getClientRects().length) {
      // O que estava focado ficou na aba escondida: o foco vai para o título da nova.
      focarTitulo();
    }
  }

  function renderizar() {
    montarAvisos();
    montarPerfil();

    var vista = vistaAtual();
    VISTAS.forEach(function (nome) {
      elemento("vista-" + nome).hidden = nome !== vista;
    });
    document.querySelectorAll(".abas__link").forEach(function (link) {
      if (link.getAttribute("data-vista") === vista) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
    elemento("comecar-vazia").hidden = !(estado.situacao === "ilegivel" && estado.podeGravar);

    var editavel = podeEditar();
    elemento("novo-titulo").disabled = !editavel;
    elemento("novo-status").disabled = !editavel;
    elemento("nova-capa").disabled = !editavel;
    elemento("adicionar").disabled = !editavel || adicionando;
    elemento("abrir-adicionar").disabled = !editavel;
    if (!editavel && elemento("painel-adicionar").open) {
      fecharPainel();
    }
    elemento("colecao").hidden = false;

    if (vista === "inicio") {
      window.SAVEPOINT.inicio.montar(estado.jogos, ferramentas());
    } else if (vista === "jogos") {
      montarJogos();
    } else if (vista === "tierlist") {
      montarTierList();
    }
    atualizarJanela();
    montarBackup();
  }

  // Grava e redesenha. Se a gravação falhar, a tela continua com o estado anterior.
  function gravar(jogos) {
    var salvou = armazenamento.salvar(jogos);
    if (salvou) {
      estado = { situacao: "salvo", jogos: jogos, descartados: 0, podeGravar: true };
    }
    estado.falhaGravacao = !salvou;
    renderizar();
    return salvou;
  }

  function focarControle(acao, id) {
    var controles = elemento("vista-" + vistaAtual()).querySelectorAll('[data-acao="' + acao + '"]');
    for (var i = 0; i < controles.length; i += 1) {
      if (controles[i].getAttribute("data-id") === id) {
        controles[i].focus();
        return true;
      }
    }
    return false;
  }

  function mostrarMensagem(texto, some) {
    escrever("mensagem", texto, some);
    // Com uma janela aberta, a mensagem também aparece nela.
    if (elemento("editar-jogo").open) {
      escrever("mensagem-jogo", texto, some);
    } else if (elemento("painel-adicionar").open) {
      escrever("mensagem-adicionar", texto, some);
    } else if (texto && vistaAtual() !== "jogos") {
      mensagemPerfil(texto, some); // o aviso da aba Jogos está escondido
    }
  }

  // Outra aba pode ter mudado a coleção: relê antes de calcular qualquer alteração.
  function recarregar() {
    estado = armazenamento.carregar();
    renderizar();
  }

  function posicaoDe(id) {
    return estado.jogos.map(function (jogo) {
      return jogo.id;
    }).indexOf(id);
  }

  // Relê a coleção e devolve a posição do jogo, ou -1 se não der para alterá-lo.
  function localizarParaAlterar(id) {
    mostrarMensagem("");
    recarregar();
    var posicao = podeEditar() ? posicaoDe(id) : -1;
    if (posicao < 0) {
      if (podeEditar()) {
        mostrarMensagem("Este jogo já foi removido em outra aba.");
      }
      focarTitulo();
    }
    return posicao;
  }

  // Só apaga a capa que nenhum jogo da lista atual usa mais.
  function descartarCapa(id) {
    var emUso = estado.jogos.some(function (jogo) {
      return jogo.capa === id;
    });
    if (id && !emUso) {
      armazenamento.apagarCapa(id);
    }
  }

  // Muda a fileira do jogo, sobre a coleção relida. Escolher a fileira não é atividade: a data não muda.
  function mudarTier(id, tier) {
    if (ocupado || localizarParaAlterar(id) < 0) {
      return;
    }
    gravar(estado.jogos.map(function (jogo) {
      if (jogo.id !== id) {
        return jogo;
      }
      var novo = armazenamento.copiarJogo(jogo);
      novo.tierManual = tier;
      return novo;
    }));
  }

  function removerJogo(id) {
    if (ocupado || Date.now() < bloqueadoAte) {
      return;
    }
    var atual = posicaoDe(id);
    if (atual < 0) {
      return;
    }
    confirmar({
      titulo: "Remover " + estado.jogos[atual].titulo + "?",
      texto: "O jogo sai da biblioteca, com a nota e o que você escreveu. Não dá para desfazer.",
      sim: "Remover", perigo: true
    }, function () {
      try {
        concluirRemocao(id);
      } finally {
        bloqueadoAte = Date.now() + BLOQUEIO_APOS_REMOVER_MS;
      }
    });
  }

  function concluirRemocao(id) {
    var posicao = localizarParaAlterar(id);
    if (posicao < 0) {
      return;
    }
    var capaRemovida = estado.jogos[posicao].capa;
    var tituloRemovido = estado.jogos[posicao].titulo;
    var posicaoNaTela = Math.max(0, visiveis().map(function (jogo) {
      return jogo.id;
    }).indexOf(id));
    var restantes = estado.jogos.filter(function (jogo) {
      return jogo.id !== id;
    });
    if (!gravar(restantes)) {
      if (idNaJanela === id) {
        elemento("remover-jogo").focus();
      }
      return;
    }
    descartarCapa(capaRemovida);
    if (ficha) {
      descartarJanela();
    }
    mensagemPerfil("“" + tituloRemovido + "” saiu da biblioteca.", true);
    var naTela = visiveis();
    var proximo = naTela[posicaoNaTela] || naTela[posicaoNaTela - 1];
    if (!proximo || !focarControle("abrir", proximo.id)) {
      focarTitulo();
    }
  }

  function problemaDoTitulo(titulo) {
    var chave = armazenamento.normalizarTitulo(titulo);
    var repetido = estado.jogos.some(function (jogo) {
      return armazenamento.normalizarTitulo(jogo.titulo) === chave;
    });
    if (!titulo) {
      return "Escreva o título do jogo.";
    }
    if (!armazenamento.tituloCabe(titulo)) {
      return "O título pode ter no máximo 80 caracteres.";
    }
    return repetido ? "“" + titulo + "” já está na sua coleção." : "";
  }

  // Relê a coleção e confere se o título ainda pode entrar.
  function podeAdicionar(titulo) {
    recarregar();
    if (!podeEditar()) {
      return false;
    }
    var problema = problemaDoTitulo(titulo);
    mostrarMensagem(problema);
    var chave = armazenamento.normalizarTitulo(titulo);
    var repetido = problema && estado.jogos.filter(function (jogo) {
      return armazenamento.normalizarTitulo(jogo.titulo) === chave;
    })[0];
    idDoRepetido = repetido ? repetido.id : null;
    elemento("abrir-repetido").hidden = !repetido;
    if (problema) {
      elemento("novo-titulo").focus();
    }
    return !problema;
  }

  function adicionarJogo(evento) {
    evento.preventDefault();
    if (ocupado || adicionando) {
      return;
    }
    cancelarBusca();
    var titulo = armazenamento.limparTitulo(elemento("novo-titulo").value);
    var status = elemento("novo-status").value;
    if (!podeAdicionar(titulo)) {
      return;
    }
    // O arquivo enviado vale mais que a capa da sugestão.
    var pendente = capaArquivo || capaSugerida;
    if (!pendente) {
      concluirAdicao(titulo, status, { url: null });
      return;
    }
    adicionando = true;
    elemento("adicionar").disabled = true;
    mostrarMensagem("Preparando a capa…");
    pendente.promessa.then(function (capa) {
      adicionando = false;
      elemento("adicionar").disabled = !podeEditar();
      if (podeAdicionar(titulo)) {
        concluirAdicao(titulo, status, capa);
      }
    });
  }

  function concluirAdicao(titulo, status, capa) {
    var jogo = { id: armazenamento.novoId(estado.jogos), titulo: titulo, status: status, nota: null, comentario: null, capa: null, atualizadoEm: new Date().toISOString(), tierManual: null };
    var motivo = capa.aviso || "";
    var pedirNota = false;
    // A capa é gravada antes da coleção; se não couber, só ela falha.
    if (capa.url) {
      var gravada = armazenamento.gravarCapa(capa.url);
      if (gravada.id) {
        jogo.capa = gravada.id;
      } else {
        motivo = ERROS_GRAVAR_CAPA[gravada.erro];
      }
    }
    filtro = ""; // o jogo novo precisa aparecer
    busca = "";
    elemento("busca-colecao").value = "";
    var salvou = gravar(estado.jogos.concat(jogo));
    if (!salvou && jogo.capa) {
      armazenamento.apagarCapa(jogo.capa);
      jogo.capa = null;
      salvou = gravar(estado.jogos.concat(jogo));
      motivo = ERROS_GRAVAR_CAPA.espaco;
    }
    var campo = elemento("novo-titulo");
    // Se não salvou, o título e a capa continuam na tela para uma nova tentativa.
    if (!salvou) {
      elemento("mensagem-adicionar").textContent = "Não foi possível salvar. O título continua aqui.";
      campo.focus();
      return;
    }
    // Durante a espera a pessoa pode já ter começado outro título: esse não é apagado.
    if (armazenamento.limparTitulo(campo.value) === titulo) {
      campo.value = "";
      limparCapasDoFormulario();
      contarTitulo();
      if (elemento("painel-adicionar").open) {
        fecharPainel();
        pedirNota = status === "finalizado" || status === "abandonado";
      }
    }
    mostrarMensagem(motivo ? "Jogo adicionado sem capa: " + motivo + "." : "");
    if (!motivo) {
      mensagemPerfil("“" + titulo + "” adicionado.", true);
    }
    if (pedirNota) {
      darNotaAoNovo(jogo.id);
    }
  }

  function contarTitulo() {
    var valor = elemento("novo-titulo").value;
    var usados = armazenamento.contarVisiveis(valor);
    elemento("titulo-conta").textContent = usados >= 60 ? usados + "/80" : "";
    elemento("limpar-titulo").hidden = !valor;
  }

  function limparCapasDoFormulario() {
    capaArquivo = null;
    capaSugerida = null;
    elemento("nova-capa").value = "";
    mostrarCapaEscolhida();
  }

  function mostrarCapaEscolhida(semCapa) {
    var pendente = capaArquivo || capaSugerida;
    elemento("capa-escolhida").textContent = capaArquivo ? "O arquivo escolhido será a capa."
      : capaSugerida ? "A capa da sugestão será usada." : semCapa || "Capa do jogo";
    var previa = elemento("previa-capa");
    previa.style.backgroundImage = "";
    previa.classList.remove("escolha-capa__previa--imagem");
    elemento("nova-capa").nextElementSibling.firstChild.textContent = pendente ? "Trocar capa" : "Capa";
    if (pendente) {
      pendente.promessa.then(function (capa) {
        if (capa.url && pendente === (capaArquivo || capaSugerida)) {
          previa.style.backgroundImage = 'url("' + capa.url + '")';
          previa.classList.add("escolha-capa__previa--imagem");
        }
      });
    }
  }

  function mensagemDeCapa(codigo) {
    return tem(ERROS_CAPA, codigo) ? ERROS_CAPA[codigo] : ERROS_CAPA.falha;
  }

  function escolherArquivoDeCapa() {
    var entrada = elemento("nova-capa");
    var arquivo = entrada.files && entrada.files[0];
    mostrarMensagem("");
    capaArquivo = null;
    if (arquivo) {
      var escolha = {};
      capaArquivo = escolha;
      escolha.promessa = window.SAVEPOINT.foto.preparar(arquivo, "capa").then(function (url) {
        return { url: url };
      }, function (codigo) {
        if (capaArquivo === escolha) {
          capaArquivo = null;
          entrada.value = "";
          mostrarCapaEscolhida();
          mostrarMensagem(mensagemDeCapa(codigo));
        }
        return { url: null, aviso: "o arquivo de capa não pôde ser usado" };
      });
    }
    mostrarCapaEscolhida();
  }

  function pedirCapa() {
    if (ocupado || processandoCapa || !ficha) {
      return;
    }
    elemento("campo-capa").click();
  }

  // A capa nova fica no rascunho: só é gravada em "Salvar alterações".
  function trocarCapa() {
    var entrada = elemento("campo-capa");
    var arquivo = entrada.files && entrada.files[0];
    entrada.value = "";
    var meu = ficha;
    if (!arquivo || processandoCapa || !meu) {
      return;
    }
    processandoCapa = true;
    meu.processando = true;
    elemento("salvar-jogo").disabled = true;
    elemento("mensagem-jogo").textContent = "";
    elemento("capa-rascunho").textContent = "Preparando a capa…";

    function terminar(url, erro) {
      processandoCapa = false;
      if (ficha !== meu) {
        return;
      }
      meu.processando = false;
      if (url) {
        meu.capa = url;
      }
      elemento("capa-rascunho").textContent = meu.capa ? "Capa nova escolhida. Salve para aplicar." : "";
      elemento("mensagem-jogo").textContent = erro;
      atualizarJanela();
    }

    window.SAVEPOINT.foto.preparar(arquivo, "capa").then(function (url) {
      terminar(url, "");
    }, function (codigo) {
      terminar(null, mensagemDeCapa(codigo));
    });
  }

  // ---------- Sugestões do RAWG (combobox do título) ----------

  function estadoDaBusca(texto) {
    var destino = elemento("busca-estado");
    if (destino.textContent !== texto) {
      destino.textContent = texto;
    }
  }

  function fecharSugestoes() {
    var campo = elemento("novo-titulo");
    elemento("usar-titulo").hidden = true;
    sugestaoAtiva = -1;
    elemento("sugestoes").hidden = true;
    campo.setAttribute("aria-expanded", "false");
    campo.removeAttribute("aria-activedescendant");
    Array.from(elemento("sugestoes-lista").children).forEach(function (opcao) {
      opcao.setAttribute("aria-selected", "false");
    });
  }

  // Descarta a espera e a requisição em andamento.
  function interromperBusca() {
    buscaNumero += 1;
    clearTimeout(buscaEspera);
    if (buscaControle) {
      buscaControle.abort();
      buscaControle = null;
    }
  }

  function cancelarBusca() {
    interromperBusca();
    sugestoes = [];
    elemento("sugestoes-lista").replaceChildren();
    fecharSugestoes();
    estadoDaBusca("");
  }

  // Carrega a miniatura e, se falhar, a original. Sem imagem, a promessa é rejeitada.
  function carregarImagem(img, item) {
    return new Promise(function (resolver, rejeitar) {
      var tentouOriginal = item.miniatura === item.original;
      img.addEventListener("load", function () {
        resolver(img);
      });
      img.addEventListener("error", function () {
        if (!tentouOriginal) {
          tentouOriginal = true;
          img.src = item.original;
          return;
        }
        img.classList.add("sugestao__imagem--vazia");
        img.removeAttribute("src");
        rejeitar("imagem");
      });
      img.crossOrigin = "anonymous";
      img.src = item.miniatura;
    });
  }

  function criarOpcao(item, indice) {
    var opcao = criar("li", "sugestao");
    opcao.id = "sugestao-" + indice;
    opcao.setAttribute("role", "option");
    opcao.setAttribute("aria-selected", "false");

    var img = criar("img", "sugestao__imagem");
    img.alt = "";
    item.imagem = null;
    if (item.miniatura) {
      item.imagem = carregarImagem(img, item);
      // A falha só importa se a sugestão for escolhida.
      item.imagem.catch(function () {});
    } else {
      img.classList.add("sugestao__imagem--vazia");
    }
    var nome = criar("span", "sugestao__nome", item.nome);
    nome.dir = "auto";
    opcao.appendChild(img);
    opcao.appendChild(nome);
    opcao.addEventListener("click", function () {
      escolherSugestao(indice);
    });
    return opcao;
  }

  function abrirSugestoes() {
    elemento("sugestoes").hidden = false;
    elemento("usar-titulo").hidden = false;
    elemento("novo-titulo").setAttribute("aria-expanded", "true");
  }

  function marcarSugestao(indice) {
    sugestaoAtiva = indice;
    var opcoes = elemento("sugestoes-lista").children;
    for (var i = 0; i < opcoes.length; i += 1) {
      opcoes[i].setAttribute("aria-selected", String(i === indice));
    }
    elemento("novo-titulo").setAttribute("aria-activedescendant", opcoes[indice].id);
    opcoes[indice].scrollIntoView({ block: "nearest" });
  }

  function capaDaSugestao(item) {
    var semImagem = { url: null, aviso: "a imagem do RAWG não pôde ser copiada" };
    return new Promise(function (resolver) {
      var relogio = setTimeout(function () {
        resolver(semImagem);
      }, TEMPO_IMAGEM_MS);
      item.imagem.then(function (img) {
        clearTimeout(relogio);
        try {
          resolver({ url: window.SAVEPOINT.foto.copiarImagem(img, "capa") });
        } catch (erro) {
          resolver(semImagem);
        }
      }, function () {
        clearTimeout(relogio);
        resolver(semImagem);
      });
    });
  }

  function escolherSugestao(indice) {
    var item = sugestoes[indice];
    if (!item) {
      return;
    }
    var campo = elemento("novo-titulo");
    cancelarBusca();
    campo.value = item.nome;
    capaSugerida = item.imagem ? { promessa: capaDaSugestao(item) } : null;
    mostrarCapaEscolhida("Esta sugestão não tem capa.");
    estadoDaBusca("“" + item.nome + "” escolhido.");
    campo.focus();
  }

  function buscarSugestoes(texto) {
    var numero = buscaNumero;
    buscaControle = new AbortController();
    estadoDaBusca("Buscando no RAWG…");
    rawg.buscar(texto, buscaControle.signal).then(function (itens) {
      atualizarUso();
      // Uma resposta antiga nunca substitui a nova.
      if (numero !== buscaNumero) {
        return;
      }
      buscaControle = null;
      sugestoes = itens;
      elemento("sugestoes-lista").replaceChildren.apply(elemento("sugestoes-lista"), itens.map(criarOpcao));
      if (itens.length) {
        abrirSugestoes();
      }
      estadoDaBusca(itens.length
        ? plural(itens.length, "sugestão", "sugestões") + " do RAWG. Use as setas e Enter para escolher."
        : "Nenhum resultado no RAWG. O título digitado continua valendo.");
      elemento("usar-titulo").hidden = false;
    }, function (codigo) {
      atualizarUso();
      if (numero !== buscaNumero || codigo === "abortado") {
        return;
      }
      buscaControle = null;
      estadoDaBusca(tem(ERROS_BUSCA, codigo) ? ERROS_BUSCA[codigo] + " Você pode digitar o título e escolher a capa à mão." : "");
      elemento("usar-titulo").hidden = false;
    });
  }

  function aoDigitarTitulo() {
    // Outro título: a capa da sugestão anterior não vale mais.
    capaSugerida = null;
    mostrarCapaEscolhida();
    cancelarBusca();
    contarTitulo();
    elemento("abrir-repetido").hidden = true;
    elemento("mensagem-adicionar").textContent = "";
    var texto = armazenamento.limparTitulo(elemento("novo-titulo").value);
    if (armazenamento.contarVisiveis(texto) < MIN_BUSCA || !armazenamento.tituloCabe(texto)) {
      return;
    }
    if (!rawg.podeBuscar()) {
      estadoDaBusca("Busca automática só no site publicado ou com a sua chave.");
      return;
    }
    buscaEspera = setTimeout(function () {
      buscarSugestoes(texto);
    }, ESPERA_BUSCA_MS);
  }

  // Ao sair do campo, nada abre depois. Um aviso de erro continua visível.
  function aoSairDoTitulo(evento) {
    // Tab até "Usar título digitado" não pode escondê-lo.
    if (evento.relatedTarget === elemento("usar-titulo")) {
      return;
    }
    var pendente = buscaControle !== null;
    interromperBusca();
    fecharSugestoes();
    if (pendente) {
      estadoDaBusca("");
    }
  }

  function aoTeclarNoTitulo(evento) {
    if (evento.isComposing) {
      return;
    }
    var aberta = !elemento("sugestoes").hidden;
    var total = sugestoes.length;
    if (evento.key === "ArrowDown" || evento.key === "ArrowUp") {
      if (!total) {
        return;
      }
      evento.preventDefault();
      var descer = evento.key === "ArrowDown";
      abrirSugestoes();
      if (sugestaoAtiva < 0) {
        marcarSugestao(descer ? 0 : total - 1);
      } else {
        marcarSugestao((sugestaoAtiva + (descer ? 1 : total - 1)) % total);
      }
    } else if (evento.key === "Enter" && aberta && sugestaoAtiva >= 0) {
      evento.preventDefault();
      escolherSugestao(sugestaoAtiva);
    } else if (evento.key === "Escape" && aberta) {
      evento.preventDefault();
      fecharSugestoes();
    }
  }

  // ---------- Chave do RAWG ----------

  function abrirConfig() {
    elemento("bloco-chave").open = rawg.temChave();
    elemento("config-rawg").showModal();
  }

  function fecharConfig() {
    elemento("config-rawg").close();
  }

  function devolverFocoDaConfig() {
    elemento("menu-perfil").focus();
  }

  function mensagemChave(texto, some) {
    escrever("mensagem-chave", texto, some);
  }

  function atualizarUso() {
    elemento("uso-rawg").hidden = !rawg.temChave();
    elemento("uso-rawg").textContent = "Buscas neste mês (estimativa deste navegador): " +
      rawg.usoDoMes().toLocaleString("pt-BR") + " de 20.000. A busca pausa em " + rawg.LIMITE_MES.toLocaleString("pt-BR") + ".";
  }

  function montarChave() {
    var salva = rawg.temChave();
    var editando = !salva || trocandoChave;
    elemento("formulario-chave").hidden = !editando;
    elemento("chave-salva").hidden = editando;
    elemento("cancelar-chave").hidden = !salva;
    elemento("testar-chave").disabled = testandoChave;
    var situacao = salva && rawg.chaveRecusada() ? ["alerta", "Chave recusada"]
      : salva ? ["ok", "Busca automática com a sua chave"]
        : rawg.podeBuscar() ? ["ok", "Busca automática disponível"]
          : ["alerta", "Busca automática só no site publicado ou com a sua chave"];
    var destino = elemento("estado-busca");
    var icone = criar("span", "icone icone--" + situacao[0]);
    icone.setAttribute("aria-hidden", "true");
    destino.className = "situacao situacao--" + situacao[0];
    destino.replaceChildren(icone, document.createTextNode(situacao[1]));
    atualizarUso();
    if (salva && rawg.chaveRecusada()) {
      mensagemChave(RESULTADOS_TESTE.recusada);
    }
  }

  function salvarChaveDigitada(evento) {
    evento.preventDefault();
    var campo = elemento("campo-chave");
    if (!rawg.salvarChave(campo.value)) {
      mensagemChave(campo.value.trim() ? "Não foi possível salvar a chave. Confira se ela está sem espaços." : "Cole a sua chave do RAWG.");
      campo.focus();
      return;
    }
    campo.value = "";
    trocandoChave = false;
    montarChave();
    mensagemChave("Chave salva neste navegador.", true);
    elemento("testar-chave").focus();
  }

  function trocarChave() {
    trocandoChave = true;
    elemento("bloco-chave").open = true;
    mensagemChave("");
    montarChave();
    elemento("campo-chave").focus();
  }

  function cancelarTrocaDeChave() {
    trocandoChave = false;
    elemento("campo-chave").value = "";
    mensagemChave("");
    montarChave();
    elemento("trocar-chave").focus();
  }

  function apagarChaveSalva() {
    confirmar({ titulo: "Apagar a chave do RAWG?", texto: "A chave sai deste navegador.", sim: "Apagar", perigo: true }, function () {
      var apagou = rawg.apagarChave();
      cancelarBusca();
      trocandoChave = false;
      montarChave();
      mensagemChave(apagou ? "Chave apagada." : "Não foi possível apagar a chave.", apagou);
      if (apagou) {
        elemento("campo-chave").focus();
      }
    });
  }

  function testarChaveSalva() {
    if (testandoChave) {
      return;
    }
    var botao = elemento("testar-chave");
    testandoChave = true;
    botao.disabled = true;
    mensagemChave("Testando a chave…");
    rawg.testar().then(function (resultado) {
      testandoChave = false;
      montarChave();
      mensagemChave(RESULTADOS_TESTE[resultado], resultado === "ok");
      if (document.activeElement === document.body) {
        botao.focus();
      }
    });
  }

  // ---------- Janela "Backup" ----------

  function mensagemBackup(texto, some) {
    escrever("mensagem-backup", texto, some);
  }

  function arquivoJson(texto, nome) {
    return new File([texto], nome, { type: "application/json" });
  }

  function podeCompartilhar() {
    try {
      return Boolean(navigator.share && navigator.canShare && navigator.canShare({ files: [arquivoJson("{}", "savepoint.json")] }));
    } catch (falha) {
      return false;
    }
  }

  function montarBackup() {
    if (!backup) {
      return;
    }
    var editavel = podeEditar();
    var importar = elemento("importar");
    importar.disabled = !editavel || !backup.copiou || backup.lendo;
    elemento("importar-cadeado").hidden = !importar.disabled;
    elemento("exportar").classList.toggle("botao--feito", backup.copiou);
    elemento("importar-ajuda").textContent = !editavel
      ? "A página está em modo somente leitura: não é possível importar."
      : backup.copiou
        ? "Substitui a coleção atual pela do arquivo."
        : "Salve uma cópia primeiro. Importar substitui a coleção atual.";
  }

  function abrirBackup() {
    if (ocupado) {
      return;
    }
    backup = { copiou: false, lendo: false };
    mensagemBackup("");
    elemento("ver-colecao").hidden = true;
    elemento("compartilhar").hidden = !podeCompartilhar();
    montarBackup();
    elemento("backup").showModal();
  }

  function fecharBackup() {
    elemento("backup").close();
  }

  function aoFecharBackup() {
    if (!elemento("backup").open) {
      backup = null;
      elemento("menu-perfil").focus();
    }
  }

  // A coleção ou o perfil mudou: a cópia baixada antes já não é a atual.
  function exigirNovaCopia() {
    if (backup) {
      backup.copiou = false;
      montarBackup();
    }
  }

  function liberarImportacao(minha, saida, texto) {
    if (backup !== minha) {
      return;
    }
    minha.copiou = true;
    minha.conteudo = saida.conteudo; // conferido de novo depois da confirmação
    montarBackup();
    mensagemBackup(texto, true);
  }

  function baixarCopia() {
    var saida = transferencia.exportar();
    if (saida.erro) {
      mensagemBackup("Não foi possível ler os dados salvos; nada foi exportado.");
      return;
    }
    var endereco = URL.createObjectURL(new Blob([saida.texto], { type: "application/json" }));
    var link = criar("a");
    link.href = endereco;
    link.download = saida.nome;
    elemento("backup").appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () {
      URL.revokeObjectURL(endereco);
    }, 60000);
    liberarImportacao(backup, saida, "Cópia gerada: " + saida.nome + ". Confira se o arquivo foi salvo.");
  }

  function compartilharCopia() {
    var saida = transferencia.exportar();
    if (saida.erro) {
      mensagemBackup("Não foi possível ler os dados salvos; nada foi exportado.");
      return;
    }
    var minha = backup;
    function falhou(erro) {
      // "AbortError": a pessoa fechou o menu de compartilhar.
      if (backup === minha && (!erro || erro.name !== "AbortError")) {
        mensagemBackup("Não foi possível compartilhar. Use “Baixar cópia atual”.");
      }
    }
    try {
      navigator.share({ files: [arquivoJson(saida.texto, saida.nome)] }).then(function () {
        liberarImportacao(minha, saida, "Cópia compartilhada: " + saida.nome + ".");
      }, falhou);
    } catch (erro) {
      falhou(erro);
    }
  }

  function escolherImportacao() {
    if (ocupado || Date.now() < bloqueadoAte) {
      return;
    }
    mensagemBackup("");
    elemento("campo-importar").click();
  }

  function textoDosExemplos(quantidade) {
    return plural(quantidade, "exemplo removido", "exemplos removidos") + ".";
  }

  function resumoDaImportacao(analise) {
    var data = new Date(analise.exportadoEm);
    var capas = Object.keys(analise.capas).length;
    var linhas = [
      "Importar este arquivo" + (isNaN(data.getTime()) ? "" : ", exportado em " + data.toLocaleDateString("pt-BR")) + "?",
      "",
      "No arquivo: " + plural(analise.jogos.length, "jogo", "jogos") + ", " + plural(capas, "capa", "capas") + ", " +
        (analise.perfil ? "perfil “" + analise.perfil.nome + "”." : "sem perfil (o atual é mantido).")
    ];
    if (analise.descartados) {
      linhas.push(plural(analise.descartados, "item inválido será descartado", "itens inválidos serão descartados") + ".");
    }
    if (analise.semCapa) {
      linhas.push(plural(analise.semCapa, "jogo ficará sem capa", "jogos ficarão sem capa") + " (imagem ausente ou inválida).");
    }
    if (analise.exemplosRemovidos) {
      linhas.push(textoDosExemplos(analise.exemplosRemovidos));
    }
    if (analise.fundo !== undefined) {
      linhas.push(analise.fundo ? "A capa de fundo será trocada pela do arquivo." : "A capa de fundo volta à padrão.");
    }
    linhas.push("", "A coleção atual (" + plural(estado.jogos.length, "jogo", "jogos") + ") será substituída.");
    return linhas.join("\n");
  }

  function lerArquivoDeImportacao() {
    var entrada = elemento("campo-importar");
    var arquivo = entrada.files && entrada.files[0];
    entrada.value = ""; // permite escolher o mesmo arquivo de novo
    var minha = backup;
    if (!arquivo || !minha || minha.lendo || !minha.copiou || ocupado) {
      return;
    }
    minha.lendo = true;
    montarBackup();
    mensagemBackup("Lendo o arquivo…");

    // Grande demais nem é lido.
    var leitura = arquivo.size > transferencia.MAX_BYTES ? Promise.resolve("") : arquivo.text();
    leitura.then(function (texto) {
      concluirLeitura(minha, transferencia.analisar(texto, arquivo.size));
    }, function () {
      concluirLeitura(minha, { erro: "abrir" });
    });
  }

  function concluirLeitura(minha, analise) {
    // A janela foi fechada (ou reaberta) durante a leitura: o resultado não vale mais.
    if (backup !== minha) {
      return;
    }
    minha.lendo = false;
    montarBackup();
    if (analise.erro) {
      mensagemBackup(ERROS_ARQUIVO[analise.erro]);
      elemento("importar").focus();
      return;
    }
    mensagemBackup("");
    if (ocupado || !podeEditar() || !minha.copiou) {
      return;
    }
    var copia = minha.conteudo;
    var linhas = resumoDaImportacao(analise).split("\n");
    confirmar({ titulo: linhas[0], texto: linhas.slice(2).join("\n"), sim: "Importar e substituir", perigo: true }, function () {
      if (backup !== minha) {
        return;
      }
      try {
        concluirImportacao(analise, copia);
      } finally {
        bloqueadoAte = Date.now() + BLOQUEIO_APOS_REMOVER_MS;
      }
    }, function () {
      mensagemBackup("Importação cancelada. Nada foi alterado.");
      elemento("importar").focus();
    });
  }

  function concluirImportacao(analise, copia) {
    mostrarMensagem("");
    recarregar();
    if (!podeEditar()) {
      return;
    }
    var resultado = transferencia.aplicar(analise, copia);
    recarregarPerfil();
    recarregar();
    mensagemBackup(resultado.erro ? ERROS_ARQUIVO[resultado.erro]
      : "Coleção importada: " + plural(estado.jogos.length, "jogo", "jogos") + "." +
        (analise.exemplosRemovidos ? " " + textoDosExemplos(analise.exemplosRemovidos) : "") +
        (resultado.perfilMantido ? " O perfil atual foi mantido: ele é de uma versão mais nova." : ""), !resultado.erro);
    var pedirCopia = !resultado.erro || resultado.erro === "mudou";
    if (pedirCopia) {
      exigirNovaCopia();
    }
    elemento("ver-colecao").hidden = Boolean(resultado.erro);
    if (elemento("backup").open) {
      // Sem cópia atual, "Importar" fica desativado: o foco vai para o passo seguinte.
      elemento(pedirCopia ? "exportar" : "importar").focus();
    }
  }

  // ---------- "Começar coleção vazia" (só para dados ilegíveis) ----------

  function comecarVazia() {
    if (ocupado || Date.now() < bloqueadoAte) {
      return;
    }
    var chaveBackup = armazenamento.destinoBackup();
    confirmar({
      titulo: "Começar uma coleção vazia?",
      texto: "Não dá para desfazer, e as capas guardadas serão apagadas. Antes disso, o texto salvo hoje será copiado para \"" + chaveBackup + "\".",
      sim: "Começar vazia", perigo: true
    }, function () {
      concluirColecaoVazia(chaveBackup);
    });
  }

  function concluirColecaoVazia(chaveBackup) {
    mostrarMensagem("");
    recarregar();
    // Outra aba pode já ter resolvido: dados legíveis ou de versão mais nova não são substituídos.
    if (!estado.podeGravar || estado.situacao !== "ilegivel") {
      return;
    }
    // Sem a cópia de segurança, nada é sobrescrito.
    if (!armazenamento.guardarBackup(chaveBackup)) {
      estado.falhaBackup = true;
      renderizar();
      return;
    }
    if (gravar([])) {
      armazenamento.varrerCapas();
      focarTitulo();
    }
  }

  // Outra aba mudou os dados: recarrega e devolve o foco ao mesmo controle, se ele ainda existir.
  function sincronizar(evento) {
    // key === null é um localStorage.clear() em outra aba.
    if (evento.key === null || evento.key === armazenamento.CHAVE || evento.key === armazenamento.CHAVE_PERFIL || evento.key === armazenamento.CHAVE_FUNDO) {
      exigirNovaCopia();
    }
    if (evento.key === armazenamento.CHAVE_FUNDO) {
      pintarFundo();
    }
    if (evento.key === null || evento.key === armazenamento.CHAVE_PERFIL) {
      recarregarPerfil();
    }
    if (evento.key === null || evento.key === armazenamento.CHAVE_RAWG) {
      rawg.reiniciarSessao();
      trocandoChave = false;
      cancelarBusca();
      montarChave();
    } else if (evento.key === armazenamento.CHAVE_USO) {
      atualizarUso();
    }
    if (evento.key !== null && evento.key !== armazenamento.CHAVE) {
      return;
    }
    var ativo = document.activeElement;
    var id = ativo && ativo.getAttribute("data-id");
    var acao = id ? ativo.getAttribute("data-acao") : "";
    var naJanela = elemento("editar-jogo").open;

    recarregar();

    // Com a janela aberta, o renderizar já a atualizou (ou fechou).
    if (!naJanela && id && !focarControle(acao, id)) {
      focarTitulo();
    }
  }

  function iniciar() {
    dados = window.SAVEPOINT && window.SAVEPOINT.dados;
    armazenamento = window.SAVEPOINT && window.SAVEPOINT.armazenamento;
    rawg = window.SAVEPOINT && window.SAVEPOINT.rawg;
    regras = window.SAVEPOINT && window.SAVEPOINT.regras;
    transferencia = window.SAVEPOINT && window.SAVEPOINT.transferencia;
    notaDesenhos = window.SAVEPOINT && window.SAVEPOINT.nota;
    if (!dados || !dados.perfil || !regras || !armazenamento || !window.SAVEPOINT.foto || !rawg || !transferencia || !notaDesenhos) {
      falhaGeral("Não foi possível carregar a página. Confira os arquivos da pasta v6.");
      return;
    }

    preencherStatus(elemento("novo-status"));
    elemento("confirmar-sim").addEventListener("click", function () {
      aoConfirmar.aceito = true;
      elemento("confirmar").close();
    });
    elemento("confirmar-nao").addEventListener("click", function () {
      elemento("confirmar").close();
    });
    elemento("confirmar").addEventListener("close", aoFecharConfirmacao);
    elemento("formulario").addEventListener("submit", adicionarJogo);
    elemento("comecar-vazia").addEventListener("click", comecarVazia);
    criarFiltros();
    window.addEventListener("hashchange", aoMudarDeAba);
    elemento("editar-perfil").addEventListener("click", function () {
      focoDoEditor = "editar-perfil";
      abrirEditor();
    });
    ligarMenu();
    document.querySelectorAll("[data-inicio]").forEach(function (botao) {
      botao.addEventListener("click", tocarNaLogo);
    });
    document.querySelector("a.marca").addEventListener("click", function () {
      window.scrollTo(0, 0);
    });
    elemento("trocar-fundo").addEventListener("click", abrirFundo);
    elemento("escolher-fundo").addEventListener("click", function () {
      elemento("campo-fundo").click();
    });
    elemento("campo-fundo").addEventListener("change", trocarFundo);
    elemento("fundo-padrao").addEventListener("click", function () {
      pedidoDeFundo = null;
      aplicarFundo(null, "Capa de fundo padrão.");
    });
    elemento("fechar-fundo").addEventListener("click", function () {
      elemento("folha-fundo").close();
    });
    elemento("folha-fundo").addEventListener("close", function () {
      pedidoDeFundo = null;
    });
    // Fundo salvo que não abre volta para a paisagem.
    document.querySelectorAll(".perfil__banner, .retrato__fundo").forEach(function (imagem) {
      imagem.addEventListener("error", function () {
        if (imagem.getAttribute("src") !== FUNDO_PADRAO) {
          imagem.setAttribute("src", FUNDO_PADRAO);
        }
      });
    });
    elemento("ir-busca").addEventListener("click", irParaBusca);
    elemento("busca-colecao").addEventListener("input", aoBuscarNaColecao);
    elemento("abrir-filtros").addEventListener("click", function () {
      elemento("filtros").showModal();
      elemento("filtros-lista").querySelector('[aria-pressed="true"]').focus();
    });
    elemento("ver-jogos").addEventListener("click", function () {
      elemento("filtros").close();
    });
    elemento("limpar-filtros").addEventListener("click", limparFiltro);
    elemento("filtro-ativo").addEventListener("click", function () {
      limparFiltro();
      elemento("abrir-filtros").focus();
    });
    elemento("abrir-adicionar").addEventListener("click", abrirPainel);
    elemento("fechar-adicionar").addEventListener("click", fecharPainel);
    elemento("painel-adicionar").addEventListener("close", function () {
      cancelarBusca();
      // Um erro do cadastro não fica para trás na coleção.
      if (elemento("mensagem").textContent === elemento("mensagem-adicionar").textContent) {
        escrever("mensagem", "");
      }
    });
    elemento("limpar-titulo").addEventListener("click", function () {
      elemento("novo-titulo").value = "";
      aoDigitarTitulo();
      elemento("novo-titulo").focus();
    });
    elemento("usar-titulo").addEventListener("click", function () {
      cancelarBusca();
      capaSugerida = null;
      mostrarCapaEscolhida();
      elemento("adicionar").focus();
    });
    elemento("abrir-repetido").addEventListener("click", function () {
      fecharPainel();
      abrirJogo(idDoRepetido);
    });
    elemento("campo-nome").addEventListener("input", contarNome);
    elemento("editar-tier").addEventListener("click", function () {
      editarTier(true);
    });
    elemento("concluir-tier").addEventListener("click", function () {
      editarTier(false);
    });
    elemento("fileiras").addEventListener("click", function (evento) {
      var botao = evento.target.closest('[data-acao="tier-cartao"]');
      if (botao) {
        abrirMover(botao.getAttribute("data-id"));
      }
    });
    elemento("mover-opcoes").addEventListener("click", aoEscolherNoMover);
    elemento("fechar-mover").addEventListener("click", function () {
      elemento("mover").close();
    });
    window.SAVEPOINT.tierlist.ligar(elemento("fileiras"), escolherFileira);
    document.addEventListener("keydown", aoTeclarNaPagina);
    elemento("formulario-perfil").addEventListener("submit", salvarEdicao);
    elemento("fechar-editor").addEventListener("click", fecharEditor);
    elemento("editor").addEventListener("close", devolverFoco);
    elemento("alterar-foto").addEventListener("click", escolherArquivo);
    elemento("remover-foto").addEventListener("click", removerFoto);
    elemento("campo-foto").addEventListener("change", trocarFoto);
    // Uma foto salva que não abre volta para o avatar padrão.
    ["perfil-avatar", "editor-avatar", "topo-avatar"].forEach(function (id) {
      elemento(id).addEventListener("error", function (evento) {
        if (evento.target.getAttribute("src") !== AVATAR_PADRAO) {
          evento.target.setAttribute("src", AVATAR_PADRAO);
          pintarIniciais(evento.target);
        }
      });
    });
    var titulo = elemento("novo-titulo");
    titulo.addEventListener("input", aoDigitarTitulo);
    titulo.addEventListener("keydown", aoTeclarNoTitulo);
    titulo.addEventListener("blur", aoSairDoTitulo);
    // Clicar na lista não pode tirar o foco do campo antes do clique.
    ["sugestoes", "usar-titulo"].forEach(function (id) {
      elemento(id).addEventListener("mousedown", function (evento) {
        evento.preventDefault();
      });
    });
    mostrarCapaEscolhida();
    elemento("nova-capa").addEventListener("change", escolherArquivoDeCapa);
    elemento("campo-capa").addEventListener("change", trocarCapa);
    elemento("abrir-rawg").addEventListener("click", abrirConfig);
    elemento("fechar-config").addEventListener("click", fecharConfig);
    elemento("config-rawg").addEventListener("close", devolverFocoDaConfig);
    ["lista-jogos", "fileiras"].forEach(function (id) {
      elemento(id).addEventListener("click", function (evento) {
        var botao = evento.target.closest('[data-acao="abrir"]');
        if (botao) {
          abrirJogo(botao.getAttribute("data-id"));
        }
      });
    });
    function aoClicarNaTela(evento) {
      var botao = evento.target.closest("button[data-acao]");
      if (botao && botao.getAttribute("data-id") && evento.currentTarget.id === "vista-inicio") {
        abrirJogo(botao.getAttribute("data-id"), botao.getAttribute("data-acao"));
        return;
      }
      // Contagens e convites são links para a aba Jogos; o filtro vale antes de ela ser desenhada.
      var link = evento.target.closest('a[href="#jogos"]');
      if (link) {
        filtro = link.getAttribute("data-filtro") || "";
        busca = "";
        elemento("busca-colecao").value = "";
        convite = link.hasAttribute("data-convite") && estado.jogos.length === 0;
      }
    }
    ["vista-inicio", "vista-tierlist"].forEach(function (id) {
      elemento(id).addEventListener("click", aoClicarNaTela);
    });
    elemento("ver-colecao").addEventListener("click", function () {
      filtro = "";
      busca = "";
      elemento("busca-colecao").value = "";
      fecharBackup();
    });
    preencherStatus(seletorDaJanela());
    seletorDaJanela().addEventListener("change", function () {
      ficha.status = this.value;
      atualizarJanela();
    });
    elemento("voltar-automatico").addEventListener("click", voltarAoAutomatico);
    function darNota(nota) {
      ficha.nota = nota;
      atualizarJanela();
    }
    estrelasDoJogo = notaDesenhos.controle(elemento("jogo-estrelas"), darNota, function (nota) {
      elemento("nota-valor").textContent = regras.formatarNota(nota);
    });
    notaDesenhos.iniciar(darNota);
    elemento("abrir-nota").addEventListener("click", function () {
      var jogo = estado.jogos[posicaoDe(idNaJanela)];
      if (!ficha || !jogo) {
        return;
      }
      elemento("nota-titulo").textContent = jogo.titulo;
      elemento("nota-capa").replaceChildren(criarCapa(jogo));
      notaDesenhos.abrir(ficha.nota);
    });
    elemento("folha-nota").addEventListener("close", function () {
      if (elemento("editar-jogo").open) {
        elemento("abrir-nota").focus();
      }
    });
    elemento("campo-comentario").addEventListener("input", function () {
      ficha.comentario = this.value;
      contarComentario();
      elemento("salvar-jogo").disabled = false;
    });
    elemento("formulario-jogo").addEventListener("submit", salvarJogo);
    elemento("fechar-jogo").addEventListener("click", pedirParaFechar);
    // Esc pergunta antes de jogar fora o texto; sem isto a janela fecharia sozinha.
    elemento("editar-jogo").addEventListener("keydown", function (evento) {
      if (evento.key === "Escape") {
        evento.preventDefault();
        pedirParaFechar();
      }
    });
    elemento("editar-jogo").addEventListener("cancel", function (evento) {
      if (textoMudou()) {
        evento.preventDefault();
        pedirParaFechar();
      }
    });
    // O foco vai ao botão antes do confirm() ou da escolha de arquivo: há navegadores que não o focam no clique.
    elemento("trocar-capa-jogo").addEventListener("click", function () {
      this.focus();
      pedirCapa();
    });
    elemento("remover-jogo").addEventListener("click", function () {
      this.focus();
      removerJogo(idNaJanela);
    });
    elemento("editar-jogo").addEventListener("close", aoFecharJanela);
    elemento("formulario-chave").addEventListener("submit", salvarChaveDigitada);
    elemento("trocar-chave").addEventListener("click", trocarChave);
    elemento("cancelar-chave").addEventListener("click", cancelarTrocaDeChave);
    elemento("apagar-chave").addEventListener("click", apagarChaveSalva);
    elemento("testar-chave").addEventListener("click", testarChaveSalva);
    elemento("abrir-backup").addEventListener("click", abrirBackup);
    elemento("fechar-backup").addEventListener("click", fecharBackup);
    elemento("backup").addEventListener("close", aoFecharBackup);
    elemento("exportar").addEventListener("click", baixarCopia);
    elemento("compartilhar").addEventListener("click", compartilharCopia);
    elemento("importar").addEventListener("click", escolherImportacao);
    elemento("campo-importar").addEventListener("change", lerArquivoDeImportacao);
    window.addEventListener("storage", sincronizar);

    perfil = armazenamento.carregarPerfil(dados);
    estado = armazenamento.carregar();
    if (estado.podeGravar) {
      armazenamento.varrerCapas(true);
    }
    renderizar();
    if (estado.exemplosRemovidos) {
      mensagemPerfil(textoDosExemplos(estado.exemplosRemovidos), true);
    }
    montarChave();
    elemento("abrir-rawg").hidden = false;
    elemento("abrir-backup").hidden = false;
  }

  try {
    iniciar();
  } catch (falha) {
    falhaGeral("Algo deu errado ao montar a página. Recarregue para tentar de novo.");
    console.error(falha);
  }
})();
