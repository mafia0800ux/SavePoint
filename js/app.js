(function () {
  "use strict";

  var AVATAR_PADRAO = "img/avatar.svg";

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
  var ERRO_NOTA = "Use de 0 a 5, com uma casa. Ex.: 4,2.";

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
  var idTrocaCapa = null;
  var capaArquivo = null; // { promessa } da capa enviada no formulário
  var capaSugerida = null; // { promessa } da capa da sugestão escolhida
  var sugestoes = [];
  var sugestaoAtiva = -1;
  var buscaNumero = 0;
  var buscaControle = null;
  var buscaEspera = null;
  var testandoChave = false;
  var trocandoChave = false;
  var ocupado = false; // há uma ação confirmada esperando para ser executada
  var bloqueadoAte = 0; // até quando Remover, Importar e "Começar coleção vazia" ignoram cliques
  var idNaJanela = null; // jogo aberto na janela "Editar jogo"
  var acaoDeOrigem = "abrir"; // o botão que abriu a janela, para o foco voltar a ele
  var filtro = ""; // status mostrado na aba Jogos; "" é "Todos". Não é gravado.
  var convite = false; // a troca de aba veio de "Adicionar um jogo"
  var notaDigitada = false; // há texto no campo de nota que ainda não foi aplicado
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
  }

  // Só a página: a janela de edição não é tocada, a pessoa pode estar digitando nela.
  function montarPerfil() {
    mostrarFoto("perfil-avatar", perfil.foto);
    elemento("perfil-nome").textContent = perfil.nome;

    elemento("editar-perfil").disabled = !perfil.podeGravar;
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
    elemento("alterar-foto").disabled = rascunho.processando;
    elemento("campo-foto").disabled = rascunho.processando;
    elemento("remover-foto").disabled = rascunho.processando || !rascunho.foto;
    elemento("salvar-perfil").disabled = rascunho.processando;
  }

  // O foco volta ao lápis; se ele ficou desativado, vai para o nome.
  function devolverFoco() {
    var lapis = elemento("editar-perfil");
    (lapis.disabled ? elemento("perfil-nome") : lapis).focus();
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

  function faixaDaNota(nota) {
    if (nota === 5) {
      return 4;
    }
    return nota >= 3.5 ? 3 : nota >= 2 ? 2 : 1;
  }

  // "tag": dentro de botão a capa é um span.
  function criarCapa(jogo, tag) {
    var capa = criar(tag || "div", "capa");
    capa.classList.add("capa--padrao");
    var url = jogo.capa ? armazenamento.lerCapa(jogo.capa) : null;
    if (url) {
      var imagem = criar("img", "capa__imagem");
      imagem.alt = "";
      // Se a imagem salva não abrir, volta a capa abstrata.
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

  // O card só se lê: um único botão, esticado sobre ele, abre a janela "Editar jogo".
  function criarCard(jogo) {
    var titulo = criar("h3", "capa__titulo", jogo.titulo);
    titulo.dir = "auto";

    var estrela = criar("span", "", "★ ");
    estrela.setAttribute("aria-hidden", "true");
    var nota = criar("span", jogo.nota === null ? "meta__sem-nota" : "meta__nota", regras.formatarNota(jogo.nota));
    if (jogo.nota !== null) {
      nota.insertBefore(estrela, nota.firstChild);
    }
    nota.setAttribute("aria-hidden", "true"); // o leitor de tela usa o p.nota
    var separador = criar("span", "", "·");
    separador.setAttribute("aria-hidden", "true");

    var meta = criar("div", "meta");
    meta.appendChild(criar("span", "status status--" + jogo.status, rotuloStatus(jogo.status)));
    meta.appendChild(separador);
    meta.appendChild(nota);

    var texto = criar("div", "card__texto");
    texto.appendChild(titulo);
    texto.appendChild(meta);
    texto.appendChild(criar("p", "nota so-leitor", jogo.nota === null ? "Sem nota" : "Nota: " + regras.formatarNota(jogo.nota) + " de 5"));

    var abrir = criar("button", "card__abrir");
    abrir.type = "button";
    abrir.setAttribute("data-id", jogo.id);
    abrir.setAttribute("data-acao", "abrir");
    abrir.setAttribute("aria-label", "Editar " + jogo.titulo);
    abrir.setAttribute("aria-haspopup", "dialog");
    abrir.title = jogo.titulo; // na tela o título é cortado em 2 linhas

    var card = criar("li", "card");
    if (jogo.nota !== null) {
      card.classList.add("card--faixa-" + faixaDaNota(jogo.nota));
    }
    card.appendChild(criarCapa(jogo));
    card.appendChild(texto);
    card.appendChild(abrir);
    return card;
  }

  // ---------- Janela "Editar jogo" ----------

  function seletorDaJanela(campo) {
    return elemento("editar-jogo").querySelector('select[data-acao="' + campo + '"]');
  }

  // A primeira opção, "Automática (X)", tem o texto acertado a cada jogo.
  function preencherTier(select) {
    [""].concat(regras.TIERS.map(function (tier) {
      return tier.valor;
    })).forEach(function (valor) {
      var opcao = criar("option", "", valor || "Automática");
      opcao.value = valor;
      select.appendChild(opcao);
    });
  }

  function campoNota() {
    return elemento("editar-jogo").querySelector('input[data-acao="nota"]');
  }

  function textoDaNota(nota) {
    return nota === null ? "" : regras.formatarNota(nota);
  }

  // Só desenho: cinco estrelas com o preenchimento proporcional à nota.
  function estrelas(nota) {
    var caixa = criar("span", "estrelas", "★★★★★");
    caixa.setAttribute("aria-hidden", "true");
    var cheias = criar("span", "estrelas__cheias", "★★★★★");
    cheias.style.width = (nota === null ? 0 : nota * 20) + "%";
    caixa.appendChild(cheias);
    return caixa;
  }

  function erroDaNota(texto) {
    elemento("erro-nota").textContent = texto;
    if (texto) {
      campoNota().setAttribute("aria-invalid", "true");
    } else {
      campoNota().removeAttribute("aria-invalid");
    }
  }

  // Aplica o que está no campo. false: o texto é inválido e continua lá, com o erro.
  function aplicarNota() {
    if (!notaDigitada || idNaJanela === null || !elemento("editar-jogo").open) {
      return true;
    }
    var nota = regras.lerNota(campoNota().value);
    if (nota === undefined) {
      erroDaNota(ERRO_NOTA);
      return false;
    }
    definirNota(nota);
    return true;
  }

  function definirNota(nota) {
    var jogo = estado.jogos[posicaoDe(idNaJanela)];
    notaDigitada = false;
    erroDaNota("");
    // A mesma nota não é gravada de novo (a data de atualização não muda).
    if (jogo && jogo.nota === nota) {
      campoNota().value = textoDaNota(nota);
      return;
    }
    mudarJogo(idNaJanela, "nota", nota);
    var depois = estado.jogos[posicaoDe(idNaJanela)];
    if (depois) {
      elemento("anuncio-nota").textContent = depois.nota === null ? "Sem nota" : "Nota " + regras.formatarNota(depois.nota) + " de 5";
    }
  }

  // Botões − e +, de 0,1 em 0,1. Contas em décimos, sem erro de ponto flutuante.
  function passoDaNota(passo) {
    var jogo = estado.jogos[posicaoDe(idNaJanela)];
    if (!jogo) {
      return;
    }
    var digitada = notaDigitada ? regras.lerNota(campoNota().value) : jogo.nota;
    // Texto inválido não é descartado em silêncio: fica no campo, com o erro.
    if (digitada === undefined) {
      erroDaNota(ERRO_NOTA);
      return;
    }
    var base = digitada;
    var decimos = Math.min(50, Math.max(0, Math.round((base || 0) * 10) + passo));
    definirNota(decimos / 10);
  }

  // Fecha sem devolver o foco ao card: quem chama decide para onde ele vai.
  function descartarJanela() {
    idNaJanela = null;
    notaDigitada = false;
    elemento("editar-jogo").close();
  }

  function atualizarJanela() {
    var janela = elemento("editar-jogo");
    if (!janela.open || idNaJanela === null) {
      return;
    }
    var jogo = estado.jogos[posicaoDe(idNaJanela)];
    if (!jogo) {
      descartarJanela();
      focarTitulo();
      return;
    }
    var editavel = podeEditar();
    var capa = criarCapa(jogo);
    capa.classList.add("janela__capa");
    elemento("jogo-capa").replaceChildren(capa);
    elemento("jogo-titulo").textContent = jogo.titulo;

    var status = seletorDaJanela("status");
    var tier = seletorDaJanela("tier");
    var nota = campoNota();
    [["status", status], ["tier", tier], ["nota", nota]].forEach(function (par) {
      var rotulo = elemento("rotulo-jogo-" + par[0]);
      par[1].id = par[0] + "-" + jogo.id;
      par[1].setAttribute("data-id", jogo.id);
      par[1].disabled = !editavel;
      rotulo.htmlFor = par[1].id;
      rotulo.querySelector("span").textContent = " de " + jogo.titulo;
    });
    status.value = jogo.status;
    tier.options[0].textContent = "Automática (" + (regras.tierDe({ nota: jogo.nota }) || "Sem nota") + ")";
    tier.value = jogo.tierManual || "";
    // Outra aba pode redesenhar no meio da digitação: o texto que está sendo escrito fica.
    if (!notaDigitada && nota.value !== textoDaNota(jogo.nota)) {
      nota.value = textoDaNota(jogo.nota);
    }
    janela.querySelectorAll("[data-passo], #limpar-nota").forEach(function (botao) {
      botao.disabled = !editavel;
    });
    elemento("estrelas-jogo").replaceChildren(estrelas(jogo.nota));

    // A seção do comentário só existe quando há comentário.
    var anterior = janela.querySelector(".comentario");
    if (anterior) {
      anterior.remove();
    }
    if (jogo.comentario) {
      var comentario = criar("p", "comentario", jogo.comentario);
      comentario.dir = "auto";
      elemento("mensagem-jogo").before(comentario);
    }

    var trocar = elemento("trocar-capa-jogo");
    var remover = elemento("remover-jogo");
    trocar.querySelector("span").textContent = " de " + jogo.titulo;
    remover.querySelector("span").textContent = jogo.titulo;
    [trocar, remover].forEach(function (botao) {
      botao.setAttribute("data-id", jogo.id);
      botao.disabled = !editavel;
    });

    // Os avisos da página ficam atrás da janela: são repetidos aqui.
    if (!editavel || estado.falhaGravacao) {
      elemento("mensagem-jogo").textContent = textosDeAviso().join(" ");
    }
    if (document.activeElement && document.activeElement.disabled) {
      elemento("pronto-jogo").focus();
    }
  }

  function abrirJogo(id, acao) {
    if (ocupado || posicaoDe(id) < 0) {
      return;
    }
    var janela = elemento("editar-jogo");
    idNaJanela = id;
    acaoDeOrigem = acao || "abrir";
    notaDigitada = false;
    erroDaNota("");
    elemento("anuncio-nota").textContent = "";
    elemento("mensagem-jogo").textContent = "";
    janela.showModal();
    atualizarJanela();
    janela.scrollTop = 0;
    var primeiro = seletorDaJanela(vistaAtual() === "tierlist" ? "tier" : "status");
    (primeiro.disabled ? elemento("pronto-jogo") : primeiro).focus({ preventScroll: true });
  }

  // Esc, Pronto e ✕: o foco volta ao card do jogo.
  function aoFecharJanela() {
    var id = idNaJanela;
    if (id === null || elemento("editar-jogo").open) {
      return;
    }
    idNaJanela = null;
    notaDigitada = false;
    if (!focarControle(acaoDeOrigem, id) && !focarControle("abrir", id)) {
      focarTitulo();
    }
  }

  function mostrarEstado(mensagem, erro) {
    var caixa = elemento("estado");
    caixa.textContent = mensagem;
    caixa.classList.toggle("estado--erro", Boolean(erro));
    caixa.hidden = !mensagem;
  }

  // Erro de montagem da página: precisa aparecer fora das abas, que podem estar escondidas.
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
    elemento(TITULOS_DAS_VISTAS[vistaAtual()]).focus();
  }

  function visiveis() {
    return estado.jogos.filter(function (jogo) {
      return !filtro || jogo.status === filtro;
    });
  }

  // Os botões são criados uma vez só: redesenhar não tira o foco deles.
  function criarFiltros() {
    [{ valor: "", rotulo: "Todos" }].concat(armazenamento.STATUS).forEach(function (status) {
      var botao = criar("button", "filtros__botao");
      botao.type = "button";
      botao.setAttribute("data-filtro", status.valor);
      botao.appendChild(criar("span", "", status.rotulo));
      botao.appendChild(document.createTextNode(" "));
      botao.appendChild(criar("span", "filtros__conta"));
      botao.addEventListener("click", function () {
        filtro = status.valor;
        renderizar();
      });
      elemento("filtros").appendChild(botao);
    });
  }

  function montarJogos() {
    elemento("filtros").querySelectorAll("button").forEach(function (botao) {
      var valor = botao.getAttribute("data-filtro");
      botao.setAttribute("aria-pressed", String(valor === filtro));
      botao.querySelector(".filtros__conta").textContent = String(valor ? contar(estado.jogos, valor) : estado.jogos.length);
    });
    var jogos = visiveis();
    var lista = elemento("lista-jogos");
    lista.replaceChildren.apply(lista, jogos.map(criarCard));
    lista.hidden = jogos.length === 0;
    if (estado.jogos.length === 0) {
      mostrarEstado("Nenhum jogo por aqui ainda.", false);
    } else if (jogos.length === 0) {
      mostrarEstado("Nenhum jogo com o status “" + rotuloStatus(filtro) + "”.", false);
    }
  }

  function ferramentas() {
    return {
      criar: criar,
      criarCapa: function (jogo) {
        return criarCapa(jogo, "span");
      },
      estrelas: estrelas,
      plural: plural,
      rotuloStatus: rotuloStatus,
      editavel: podeEditar()
    };
  }

  function temMovido() {
    return estado.jogos.some(function (jogo) {
      return jogo.tierManual !== null;
    });
  }

  function montarTierList() {
    window.SAVEPOINT.tierlist.montar(elemento("fileiras"), estado.jogos, ferramentas());
    elemento("barra-tier").hidden = !temMovido();
    elemento("voltar-automatico").disabled = !podeEditar();
    var vazio = elemento("estado-tierlist");
    vazio.textContent = "Nenhum jogo por aqui ainda. Adicione na aba Jogos.";
    vazio.hidden = estado.jogos.length > 0;
  }

  function voltarAoAutomatico() {
    if (ocupado || !window.confirm("Voltar todos os jogos à fileira automática? As fileiras escolhidas à mão serão perdidas.")) {
      return;
    }
    depoisDoConfirm(function () {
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
    if (elemento("editar-jogo").open) {
      descartarJanela();
    }
    var ativo = document.activeElement;
    var adicionar = convite;
    convite = false;
    renderizar();
    window.scrollTo(0, 0);
    // "Adicionar um jogo" leva direto ao campo do título.
    if (adicionar && vistaAtual() === "jogos" && !elemento("novo-titulo").disabled) {
      elemento("novo-titulo").focus();
    } else if (ativo && ativo !== document.body && !ativo.getClientRects().length) {
      // O que estava focado ficou na aba escondida: o foco vai para o título da nova.
      focarTitulo();
    }
  }

  function renderizar() {
    mostrarEstado("", false);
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
    if (!editavel) {
      cancelarBusca();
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
    // Com a janela do jogo aberta, a mensagem também aparece nela.
    if (elemento("editar-jogo").open) {
      escrever("mensagem-jogo", texto, some);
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

  // Logo após o confirm(), o localStorage ainda pode devolver o valor antigo: a aba só recebe o que
  // as outras gravaram quando volta ao laço de eventos. São dois saltos para que mensagens pendentes
  // (e o evento storage) sejam tratadas antes; a ação sempre relê a coleção.
  function depoisDoConfirm(acao) {
    ocupado = true;
    setTimeout(function () {
      setTimeout(function () {
        try {
          acao();
        } finally {
          ocupado = false;
        }
      }, 0);
    }, 0);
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

  // Muda só um campo ("status", "nota" ou "tierManual") do jogo, sobre a coleção relida.
  function mudarJogo(id, campo, valor) {
    if (ocupado) {
      return;
    }
    if (localizarParaAlterar(id) < 0) {
      return;
    }
    gravar(estado.jogos.map(function (jogo) {
      if (jogo.id !== id) {
        return jogo;
      }
      var novo = armazenamento.copiarJogo(jogo);
      novo[campo] = valor;
      // Escolher a fileira não é atividade: a data não muda.
      if (campo !== "tierManual") {
        novo.atualizadoEm = new Date().toISOString();
      }
      return novo;
    }));
    // O foco fica no select que mudou. A nota não puxa o foco: Tab também a aplica.
    if (idNaJanela === id && campo !== "nota") {
      seletorDaJanela(campo === "tierManual" ? "tier" : campo).focus();
    }
  }

  function removerJogo(id) {
    if (ocupado || Date.now() < bloqueadoAte) {
      return;
    }
    var atual = posicaoDe(id);
    if (atual < 0 || !window.confirm("Remover " + estado.jogos[atual].titulo + "? Não dá para desfazer.")) {
      return;
    }
    depoisDoConfirm(function () {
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
    var salvou = gravar(estado.jogos.concat(jogo));
    if (!salvou && jogo.capa) {
      armazenamento.apagarCapa(jogo.capa);
      jogo.capa = null;
      salvou = gravar(estado.jogos.concat(jogo));
      motivo = ERROS_GRAVAR_CAPA.espaco;
    }
    var campo = elemento("novo-titulo");
    mostrarMensagem(salvou && motivo ? "Jogo adicionado sem capa: " + motivo + "." : "");
    // Se não salvou, o título e a capa continuam no formulário para uma nova tentativa.
    // Durante a espera a pessoa pode já ter começado outro título: esse não é apagado.
    if (salvou && armazenamento.limparTitulo(campo.value) === titulo) {
      campo.value = "";
      limparCapasDoFormulario();
    }
    campo.focus();
  }

  function limparCapasDoFormulario() {
    capaArquivo = null;
    capaSugerida = null;
    elemento("nova-capa").value = "";
    mostrarCapaEscolhida();
  }

  function mostrarCapaEscolhida(semCapa) {
    elemento("capa-escolhida").textContent = capaArquivo ? "O arquivo escolhido será a capa."
      : capaSugerida ? "A capa da sugestão será usada." : semCapa || "";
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

  function pedirCapa(id) {
    if (ocupado || processandoCapa) {
      return;
    }
    idTrocaCapa = id;
    elemento("campo-capa").click();
  }

  function trocarCapa() {
    var entrada = elemento("campo-capa");
    var arquivo = entrada.files && entrada.files[0];
    entrada.value = "";
    var id = idTrocaCapa;
    if (!arquivo || processandoCapa || !id) {
      return;
    }
    processandoCapa = true;
    mostrarMensagem("Preparando a capa…");

    window.SAVEPOINT.foto.preparar(arquivo, "capa").then(function (url) {
      processandoCapa = false;
      concluirTroca(id, url);
    }, function (codigo) {
      processandoCapa = false;
      mostrarMensagem(mensagemDeCapa(codigo));
    });
  }

  function concluirTroca(id, url) {
    // O foco só volta ao botão se a pessoa não o levou para outro controle.
    var ativo = document.activeElement;
    var devolver = ativo === document.body || (ativo && ativo.getAttribute("data-id") === id);
    var posicao = localizarParaAlterar(id);
    if (posicao < 0) {
      return;
    }
    var anterior = estado.jogos[posicao].capa;
    var gravada = armazenamento.gravarCapa(url, anterior);
    if (!gravada.id) {
      mostrarMensagem("A capa não foi trocada: " + ERROS_GRAVAR_CAPA[gravada.erro] + ".");
    } else {
      var salvou = gravar(estado.jogos.map(function (jogo) {
        if (jogo.id !== id) {
          return jogo;
        }
        var novo = armazenamento.copiarJogo(jogo);
        novo.capa = gravada.id;
        return novo;
      }));
      if (salvou) {
        descartarCapa(anterior);
        mostrarMensagem("Capa trocada.", true);
      } else {
        armazenamento.apagarCapa(gravada.id);
      }
    }
    if (devolver) {
      if (idNaJanela === id) {
        elemento("trocar-capa-jogo").focus();
      } else {
        focarControle("abrir", id);
      }
    }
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
    var nome = criar("span", "", item.nome);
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
    }, function (codigo) {
      atualizarUso();
      if (numero !== buscaNumero || codigo === "abortado") {
        return;
      }
      buscaControle = null;
      estadoDaBusca(tem(ERROS_BUSCA, codigo) ? ERROS_BUSCA[codigo] + " Você pode digitar o título e escolher a capa à mão." : "");
    });
  }

  function aoDigitarTitulo() {
    // Outro título: a capa da sugestão anterior não vale mais.
    capaSugerida = null;
    mostrarCapaEscolhida();
    cancelarBusca();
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
  function aoSairDoTitulo() {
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
    elemento("config-rawg").showModal();
  }

  function fecharConfig() {
    elemento("config-rawg").close();
  }

  function devolverFocoDaConfig() {
    elemento("abrir-rawg").focus();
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
    if (!window.confirm("Apagar a chave do RAWG deste navegador?")) {
      return;
    }
    depoisDoConfirm(function () {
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
    elemento("importar-ajuda").textContent = !editavel
      ? "A página está em modo somente leitura: não é possível importar."
      : backup.copiou
        ? "Importar substitui a coleção atual pela do arquivo."
        : "Importar substitui a coleção atual. Para não perder nada, baixe ou compartilhe a cópia atual antes; só então o botão é liberado.";
  }

  function abrirBackup() {
    if (ocupado) {
      return;
    }
    backup = { copiou: false, lendo: false };
    mensagemBackup("");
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
      elemento("abrir-backup").focus();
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
    if (!window.confirm(resumoDaImportacao(analise))) {
      mensagemBackup("Importação cancelada. Nada foi alterado.");
      elemento("importar").focus();
      return;
    }
    var copia = minha.conteudo;
    depoisDoConfirm(function () {
      try {
        concluirImportacao(analise, copia);
      } finally {
        bloqueadoAte = Date.now() + BLOQUEIO_APOS_REMOVER_MS;
      }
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
    if (!window.confirm("Começar uma coleção vazia? Não dá para desfazer, e as capas guardadas serão apagadas. " +
      "Antes disso, o texto salvo hoje será copiado para \"" + chaveBackup + "\".")) {
      return;
    }
    depoisDoConfirm(function () {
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
    if (evento.key === null || evento.key === armazenamento.CHAVE || evento.key === armazenamento.CHAVE_PERFIL) {
      exigirNovaCopia();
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
    if (!dados || !dados.perfil || !regras || !armazenamento || !window.SAVEPOINT.foto || !rawg || !transferencia) {
      falhaGeral("Não foi possível carregar a página. Confira os arquivos da pasta js.");
      return;
    }

    preencherStatus(elemento("novo-status"));
    elemento("formulario").addEventListener("submit", adicionarJogo);
    elemento("comecar-vazia").addEventListener("click", comecarVazia);
    criarFiltros();
    window.addEventListener("hashchange", aoMudarDeAba);
    elemento("editar-perfil").addEventListener("click", abrirEditor);
    elemento("formulario-perfil").addEventListener("submit", salvarEdicao);
    elemento("fechar-editor").addEventListener("click", fecharEditor);
    elemento("cancelar-perfil").addEventListener("click", fecharEditor);
    elemento("editor").addEventListener("close", devolverFoco);
    elemento("alterar-foto").addEventListener("click", escolherArquivo);
    elemento("remover-foto").addEventListener("click", removerFoto);
    elemento("campo-foto").addEventListener("change", trocarFoto);
    // Uma foto salva que não abre volta para o avatar padrão.
    ["perfil-avatar", "editor-avatar"].forEach(function (id) {
      elemento(id).addEventListener("error", function (evento) {
        if (evento.target.getAttribute("src") !== AVATAR_PADRAO) {
          evento.target.setAttribute("src", AVATAR_PADRAO);
        }
      });
    });
    var titulo = elemento("novo-titulo");
    titulo.addEventListener("input", aoDigitarTitulo);
    titulo.addEventListener("keydown", aoTeclarNoTitulo);
    titulo.addEventListener("blur", aoSairDoTitulo);
    // Clicar na lista não pode tirar o foco do campo antes do clique.
    elemento("sugestoes").addEventListener("mousedown", function (evento) {
      evento.preventDefault();
    });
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
    elemento("vista-inicio").addEventListener("click", function (evento) {
      var botao = evento.target.closest("button[data-acao]");
      if (botao && botao.getAttribute("data-id")) {
        abrirJogo(botao.getAttribute("data-id"), botao.getAttribute("data-acao"));
        return;
      }
      // Contagens e convites são links para a aba Jogos; o filtro vale antes de ela ser desenhada.
      var link = evento.target.closest('a[href="#jogos"]');
      if (link) {
        filtro = link.getAttribute("data-filtro") || "";
        convite = link.hasAttribute("data-convite") && estado.jogos.length === 0;
      }
    });
    preencherStatus(seletorDaJanela("status"));
    preencherTier(seletorDaJanela("tier"));
    seletorDaJanela("tier").addEventListener("change", function () {
      mudarJogo(idNaJanela, "tierManual", this.value || null);
    });
    elemento("voltar-automatico").addEventListener("click", voltarAoAutomatico);
    seletorDaJanela("status").addEventListener("change", function () {
      mudarJogo(idNaJanela, "status", this.value);
    });
    campoNota().addEventListener("input", function () {
      notaDigitada = true;
      erroDaNota("");
    });
    campoNota().addEventListener("change", aplicarNota);
    campoNota().addEventListener("keydown", function (evento) {
      if (evento.key === "Enter") {
        evento.preventDefault();
        aplicarNota();
      }
    });
    elemento("editar-jogo").querySelectorAll("[data-passo]").forEach(function (botao) {
      botao.addEventListener("click", function () {
        passoDaNota(Number(botao.getAttribute("data-passo")));
      });
    });
    elemento("limpar-nota").addEventListener("click", function () {
      campoNota().value = "";
      definirNota(null);
    });
    // O foco vai ao botão antes do confirm() ou da escolha de arquivo: há navegadores que não o focam no clique.
    elemento("trocar-capa-jogo").addEventListener("click", function () {
      this.focus();
      pedirCapa(idNaJanela);
    });
    elemento("remover-jogo").addEventListener("click", function () {
      this.focus();
      removerJogo(idNaJanela);
    });
    // Há navegadores que não movem o foco no clique: o texto da nota é aplicado antes de fechar.
    // "Pronto" não fecha com nota inválida; o ✕ e o Esc descartam o que não foi aplicado.
    elemento("pronto-jogo").addEventListener("click", function () {
      if (aplicarNota()) {
        elemento("editar-jogo").close();
      } else {
        campoNota().focus();
      }
    });
    elemento("fechar-jogo").addEventListener("click", function () {
      aplicarNota();
      elemento("editar-jogo").close();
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
