window.SAVEPOINT = window.SAVEPOINT || {};
window.SAVEPOINT.armazenamento = (function () {
  "use strict";

  var CHAVE = "savepoint:colecao";
  var CHAVE_BACKUP = "savepoint:colecao:backup";
  var CHAVE_TESTE = "savepoint:teste";
  var VERSAO = 4;
  var CHAVE_PERFIL = "savepoint:perfil";
  var VERSAO_PERFIL = 1;
  var MAX_TITULO = 80;
  var MAX_NOME = 40;
  var MAX_BRUTO = 200; // teto em .length: barra textos enormes feitos de invisíveis
  var MAX_FOTO = 140000;
  var FORMATO_FOTO = /^data:image\/(webp|jpeg);base64,([A-Za-z0-9+\/]+={0,2})$/;
  var INVISIVEIS = /\p{Default_Ignorable_Code_Point}/gu;
  var FORMATO_ID = /^[a-z0-9-]{1,40}$/;
  var FORMATO_CAPA = /^c-[a-z0-9-]{1,40}$/;
  var PREFIXO_CAPA = "savepoint:capa:";
  var MAX_CAPAS = 150;
  var CHAVE_RAWG = "savepoint:rawg:chave";
  var CHAVE_USO = "savepoint:rawg:uso";
  var CHAVE_BUSCAS = "savepoint:rawg:buscas";
  var CHAVE_RECUSADA = "savepoint:rawg:recusada";

  var STATUS = [
    { valor: "quero-jogar", rotulo: "Quero jogar" },
    { valor: "em-andamento", rotulo: "Em andamento" },
    { valor: "finalizado", rotulo: "Finalizado" },
    { valor: "abandonado", rotulo: "Abandonado" }
  ];

  var contador = 0;

  function semInvisiveis(texto) {
    return texto.replace(INVISIVEIS, "");
  }

  function temVisivel(texto) {
    return /[\p{L}\p{N}\p{P}\p{S}]/u.test(semInvisiveis(texto));
  }

  // Controles viram espaço; os invisíveis ficam (emoji com ZWJ, persa com ZWNJ).
  // Devolve "" se não sobrar nada visível.
  function limparTitulo(titulo) {
    var limpo = titulo.replace(/\p{Cc}/gu, " ").trim();
    return temVisivel(limpo) ? limpo : "";
  }

  // Só a faixa de acentos latinos: remover todas as marcas Unicode apagaria o dakuten do japonês.
  function normalizarTitulo(titulo) {
    return semInvisiveis(limparTitulo(titulo)).replace(/\s+/g, " ").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function contarVisiveis(texto) {
    if (window.Intl && window.Intl.Segmenter) {
      return Array.from(new window.Intl.Segmenter().segment(texto)).filter(function (parte) {
        return semInvisiveis(parte.segment) !== "";
      }).length;
    }
    return Array.from(semInvisiveis(texto)).length;
  }

  function tituloCabe(titulo) {
    return titulo.length <= MAX_BRUTO && contarVisiveis(titulo) <= MAX_TITULO;
  }

  function nomeCabe(nome) {
    return nome.length <= MAX_BRUTO && contarVisiveis(nome) <= MAX_NOME;
  }

  function notaValida(nota) {
    return Number.isInteger(nota) && nota >= 0 && nota <= 10;
  }

  function novoId(jogos) {
    var id;
    function usado(jogo) {
      return jogo.id === id;
    }
    do {
      contador += 1;
      id = "j-" + Date.now().toString(36) + "-" + contador;
    } while ((jogos || []).some(usado));
    return id;
  }

  function statusValido(valor) {
    return STATUS.some(function (status) {
      return status.valor === valor;
    });
  }

  function copiar(jogo, titulo) {
    return { id: jogo.id, titulo: titulo, status: jogo.status, nota: notaValida(jogo.nota) ? jogo.nota : null, comentario: null, capa: capaValida(jogo.capa) ? jogo.capa : null };
  }

  function capaValida(capa) {
    return typeof capa === "string" && FORMATO_CAPA.test(capa);
  }

  // Corta em caracteres inteiros até caber no limite do título.
  function cortarTitulo(titulo) {
    if (tituloCabe(titulo)) {
      return titulo;
    }
    var partes = window.Intl && window.Intl.Segmenter
      ? Array.from(new window.Intl.Segmenter().segment(titulo), function (parte) { return parte.segment; })
      : Array.from(titulo);
    while (partes.length && !tituloCabe(partes.join(""))) {
      partes.pop();
    }
    return limparTitulo(partes.join(""));
  }

  function validar(itens) {
    var ids = Object.create(null);
    var titulos = Object.create(null);
    var jogos = [];

    itens.forEach(function (item) {
      if (!item || typeof item !== "object" || typeof item.id !== "string" || typeof item.titulo !== "string") {
        return;
      }
      var titulo = limparTitulo(item.titulo);
      if (!FORMATO_ID.test(item.id) || ids[item.id] || !titulo || !tituloCabe(titulo) || !statusValido(item.status)) {
        return;
      }
      var chaveTitulo = normalizarTitulo(titulo);
      if (titulos[chaveTitulo]) {
        return;
      }
      ids[item.id] = true;
      titulos[chaveTitulo] = true;
      jogos.push(copiar(item, titulo));
    });

    return { jogos: jogos, descartados: itens.length - jogos.length };
  }

  // Converte um formato antigo para o atual.
  function migrar(dados) {
    if (dados.versao === 1) {
      dados = { versao: 2, jogos: dados.jogos };
    }
    if (dados.versao === 2) {
      dados = { versao: 3, jogos: dados.jogos };
    }
    if (dados.versao === 3) {
      dados = { versao: 4, jogos: dados.jogos };
    }
    return dados.versao === VERSAO ? dados : null;
  }

  // Devolve null quando o texto salvo não está em um formato reconhecido.
  function interpretar(texto) {
    var dados;
    try {
      dados = JSON.parse(texto);
    } catch (falha) {
      return null;
    }
    if (!dados || typeof dados !== "object" || typeof dados.versao !== "number") {
      return null;
    }
    if (dados.versao > VERSAO) {
      return { situacao: "futuro" };
    }
    if (dados.versao < VERSAO) {
      dados = migrar(dados);
    }
    if (!dados || !Array.isArray(dados.jogos)) {
      return null;
    }
    var resultado = validar(dados.jogos);
    resultado.situacao = "salvo";
    return resultado;
  }

  function testarGravacao() {
    try {
      window.localStorage.setItem(CHAVE_TESTE, "1");
      window.localStorage.removeItem(CHAVE_TESTE);
      return true;
    } catch (falha) {
      return false;
    }
  }

  function carregar(semente) {
    function comExemplos(situacao, podeGravar) {
      return { situacao: situacao, jogos: validar(semente.jogos).jogos, descartados: 0, podeGravar: podeGravar };
    }

    var texto;
    try {
      // Ler vem antes de testar a gravação: com o disco cheio os dados ainda aparecem.
      texto = window.localStorage.getItem(CHAVE);
    } catch (falha) {
      return comExemplos("indisponivel", false);
    }
    var podeGravar = testarGravacao();

    if (texto === null) {
      return comExemplos("novo", podeGravar);
    }
    var lido = interpretar(texto);
    if (!lido) {
      return comExemplos("ilegivel", podeGravar);
    }
    if (lido.situacao === "futuro") {
      return comExemplos("futuro", podeGravar);
    }
    lido.podeGravar = podeGravar;
    return lido;
  }

  function formatoAntigo() {
    var texto = window.localStorage.getItem(CHAVE);
    if (texto === null) {
      return false;
    }
    try {
      var versao = JSON.parse(texto).versao;
      return versao === 1 || versao === 2 || versao === 3;
    } catch (falha) {
      return false;
    }
  }

  function chaves(prefixo) {
    var achadas = [];
    for (var i = 0; i < window.localStorage.length; i += 1) {
      var chave = window.localStorage.key(i);
      if (chave.indexOf(prefixo) === 0) {
        achadas.push(chave);
      }
    }
    return achadas;
  }

  // O mesmo texto antigo não é copiado duas vezes (ex.: nova tentativa depois de faltar espaço).
  function jaCopiado() {
    var texto = window.localStorage.getItem(CHAVE);
    return chaves(CHAVE_BACKUP).some(function (chave) {
      return window.localStorage.getItem(chave) === texto;
    });
  }

  function salvar(jogos) {
    try {
      // Antes da primeira gravação no formato atual, guarda o texto antigo numa chave datada.
      // Sem a cópia, nada é sobrescrito.
      if (formatoAntigo() && !jaCopiado() && !guardarBackup(CHAVE_BACKUP + ":" + new Date().toISOString())) {
        return false;
      }
      window.localStorage.setItem(CHAVE, JSON.stringify({
        versao: VERSAO,
        jogos: jogos.map(function (jogo) {
          return copiar(jogo, jogo.titulo);
        })
      }));
      return true;
    } catch (falha) {
      return false;
    }
  }

  function ocupada(chave, texto) {
    var atual = window.localStorage.getItem(chave);
    return atual !== null && atual !== "" && atual !== texto;
  }

  // Chave em que a cópia pode ser gravada sem apagar um backup anterior.
  function chaveLivre(preferida, texto) {
    var chave = preferida;
    var tentativa = 1;
    while (ocupada(chave, texto)) {
      chave = CHAVE_BACKUP + ":" + new Date().toISOString() + (tentativa > 1 ? "-" + tentativa : "");
      tentativa += 1;
    }
    return chave;
  }

  // Devolve a chave que o próximo backup usaria, para avisar o usuário antes.
  function destinoBackup() {
    try {
      return chaveLivre(CHAVE_BACKUP, window.localStorage.getItem(CHAVE));
    } catch (falha) {
      return CHAVE_BACKUP;
    }
  }

  // Copia o texto salvo, sem interpretar, antes de ele ser sobrescrito.
  function guardarBackup(preferida) {
    try {
      var texto = window.localStorage.getItem(CHAVE);
      if (texto !== null) {
        window.localStorage.setItem(chaveLivre(preferida, texto), texto);
      }
      return true;
    } catch (falha) {
      return false;
    }
  }

  function fotoValida(foto) {
    if (typeof foto !== "string" || foto.length > MAX_FOTO) {
      return false;
    }
    var partes = FORMATO_FOTO.exec(foto);
    return Boolean(partes) && partes[2].length % 4 === 0;
  }

  function carregarPerfil(semente) {
    var perfil = { nome: semente.perfil.nome, foto: null, podeGravar: false, futuro: false };
    var texto;
    try {
      texto = window.localStorage.getItem(CHAVE_PERFIL);
    } catch (falha) {
      return perfil;
    }
    perfil.podeGravar = testarGravacao();

    var salvo = interpretarPerfil(texto);
    if (!salvo) {
      return perfil;
    }
    if (salvo.situacao === "futuro") {
      perfil.futuro = true;
      perfil.podeGravar = false;
      return perfil;
    }
    if (salvo.nome) {
      perfil.nome = salvo.nome;
    }
    perfil.foto = salvo.foto;
    return perfil;
  }

  // Devolve null quando o texto não está em um formato reconhecido. "nome" null: nome inválido.
  function interpretarPerfil(texto) {
    var salvo = null;
    try {
      salvo = JSON.parse(texto);
    } catch (falha) {
      return null;
    }
    if (!salvo || typeof salvo !== "object" || typeof salvo.versao !== "number") {
      return null;
    }
    if (salvo.versao > VERSAO_PERFIL) {
      return { situacao: "futuro" };
    }
    var nome = typeof salvo.nome === "string" ? limparTitulo(salvo.nome) : "";
    return {
      situacao: "salvo",
      nome: nome && nomeCabe(nome) ? nome : null,
      foto: fotoValida(salvo.foto) ? salvo.foto : null
    };
  }

  function salvarPerfil(perfil) {
    try {
      window.localStorage.setItem(CHAVE_PERFIL, JSON.stringify({ versao: VERSAO_PERFIL, nome: perfil.nome, foto: perfil.foto }));
      return true;
    } catch (falha) {
      return false;
    }
  }

  // Devolve a data URL da capa, ou null.
  function lerCapa(id) {
    if (!capaValida(id)) {
      return null;
    }
    try {
      var url = window.localStorage.getItem(PREFIXO_CAPA + id);
      return fotoValida(url) ? url : null;
    } catch (falha) {
      return null;
    }
  }

  // Devolve { id } ou { erro: "teto" | "espaco" | "invalida" }. "substituida" não conta no teto.
  function gravarCapa(url, substituida) {
    if (!fotoValida(url)) {
      return { erro: "invalida" };
    }
    try {
      var existentes = chaves(PREFIXO_CAPA).filter(function (chave) {
        return chave !== PREFIXO_CAPA + substituida;
      });
      if (existentes.length >= MAX_CAPAS) {
        return { erro: "teto" };
      }
      var id;
      do {
        contador += 1;
        id = "c-" + Date.now().toString(36) + "-" + contador;
      } while (window.localStorage.getItem(PREFIXO_CAPA + id) !== null);
      window.localStorage.setItem(PREFIXO_CAPA + id, url);
      return { id: id };
    } catch (falha) {
      return { erro: "espaco" };
    }
  }

  function apagarCapa(id) {
    if (!capaValida(id)) {
      return;
    }
    try {
      window.localStorage.removeItem(PREFIXO_CAPA + id);
    } catch (falha) {
      // A varredura da próxima abertura tenta de novo.
    }
  }

  // Apaga as capas sem jogo. Com a coleção ilegível ou de versão futura, não toca em nada.
  function varrerCapas() {
    try {
      var texto = window.localStorage.getItem(CHAVE);
      var usadas = Object.create(null);
      if (texto !== null) {
        var lido = interpretar(texto);
        if (!lido || lido.situacao === "futuro") {
          return;
        }
        // Olha o texto gravado: um item descartado na leitura ainda está lá.
        JSON.parse(texto).jogos.forEach(function (jogo) {
          if (jogo && capaValida(jogo.capa)) {
            usadas[PREFIXO_CAPA + jogo.capa] = true;
          }
        });
      }
      chaves(PREFIXO_CAPA).forEach(function (chave) {
        if (!usadas[chave]) {
          window.localStorage.removeItem(chave);
        }
      });
    } catch (falha) {
      // Sem acesso ao armazenamento não há o que limpar.
    }
  }

  function ler(chave) {
    try {
      return window.localStorage.getItem(chave);
    } catch (falha) {
      return null;
    }
  }

  function gravarTexto(chave, texto) {
    try {
      window.localStorage.setItem(chave, texto);
      return true;
    } catch (falha) {
      return false;
    }
  }

  function lerJson(chave) {
    try {
      return JSON.parse(ler(chave));
    } catch (falha) {
      return null;
    }
  }

  function lerChave() {
    return ler(CHAVE_RAWG) || "";
  }

  // A recusa vale para a chave atual: salvar outra ou apagar limpa a marca.
  function esquecerRecusa() {
    try {
      window.localStorage.removeItem(CHAVE_RECUSADA);
    } catch (falha) {
      // Sem armazenamento, também não há marca gravada.
    }
  }

  function marcarRecusada() {
    return gravarTexto(CHAVE_RECUSADA, "1");
  }

  function chaveRecusada() {
    return ler(CHAVE_RECUSADA) === "1";
  }

  function salvarChave(chave) {
    if (!gravarTexto(CHAVE_RAWG, chave)) {
      return false;
    }
    esquecerRecusa();
    return true;
  }

  function apagarChave() {
    try {
      window.localStorage.removeItem(CHAVE_RAWG);
      esquecerRecusa();
      return true;
    } catch (falha) {
      return false;
    }
  }

  function lerUso() {
    return lerJson(CHAVE_USO);
  }

  function gravarUso(uso) {
    return gravarTexto(CHAVE_USO, JSON.stringify(uso));
  }

  function lerBuscas() {
    var buscas = lerJson(CHAVE_BUSCAS);
    return Array.isArray(buscas) ? buscas : [];
  }

  // É só cache: se não couber, fica sem.
  function gravarBuscas(buscas) {
    gravarTexto(CHAVE_BUSCAS, JSON.stringify(buscas));
  }

  return {
    CHAVE: CHAVE,
    CHAVE_RAWG: CHAVE_RAWG,
    CHAVE_USO: CHAVE_USO,
    VERSAO: VERSAO,
    VERSAO_PERFIL: VERSAO_PERFIL,
    PREFIXO_CAPA: PREFIXO_CAPA,
    MAX_CAPAS: MAX_CAPAS,
    interpretar: interpretar,
    interpretarPerfil: interpretarPerfil,
    validar: validar,
    fotoValida: fotoValida,
    capaValida: capaValida,
    contarVisiveis: contarVisiveis,
    cortarTitulo: cortarTitulo,
    lerCapa: lerCapa,
    gravarCapa: gravarCapa,
    apagarCapa: apagarCapa,
    varrerCapas: varrerCapas,
    lerChave: lerChave,
    marcarRecusada: marcarRecusada,
    chaveRecusada: chaveRecusada,
    salvarChave: salvarChave,
    apagarChave: apagarChave,
    lerUso: lerUso,
    gravarUso: gravarUso,
    lerBuscas: lerBuscas,
    gravarBuscas: gravarBuscas,
    CHAVE_PERFIL: CHAVE_PERFIL,
    tituloCabe: tituloCabe,
    nomeCabe: nomeCabe,
    carregarPerfil: carregarPerfil,
    salvarPerfil: salvarPerfil,
    STATUS: STATUS,
    limparTitulo: limparTitulo,
    normalizarTitulo: normalizarTitulo,
    novoId: novoId,
    carregar: carregar,
    salvar: salvar,
    destinoBackup: destinoBackup,
    guardarBackup: guardarBackup
  };
})();
