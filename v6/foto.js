window.SAVEPOINT = window.SAVEPOINT || {};
window.SAVEPOINT.foto = (function () {
  "use strict";

  var TIPOS = ["image/jpeg", "image/png", "image/webp"];
  var MAX_ARQUIVO = 20 * 1024 * 1024;
  var MAX_SAIDA = 100 * 1024;
  var FORMATOS = {
    avatar: { largura: 256, altura: 256 },
    capa: { largura: 320, altura: 180 },
    fundo: { largura: 960, altura: 400 }
  };

  // Recorte central na proporção do formato.
  function recortar(imagem, largura, altura, formato) {
    var canvas = document.createElement("canvas");
    canvas.width = formato.largura;
    canvas.height = formato.altura;
    var contexto = canvas.getContext("2d");
    contexto.fillStyle = "#151928";
    contexto.fillRect(0, 0, canvas.width, canvas.height);
    var escala = Math.min(largura / formato.largura, altura / formato.altura);
    var corteL = formato.largura * escala;
    var corteA = formato.altura * escala;
    contexto.drawImage(imagem, (largura - corteL) / 2, (altura - corteA) / 2, corteL, corteA, 0, 0, canvas.width, canvas.height);

    // Imagem cheia de detalhe: baixa a qualidade até caber.
    var url;
    [0.8, 0.6, 0.4].some(function (qualidade) {
      url = canvas.toDataURL("image/webp", qualidade);
      // Sem suporte a WebP, o navegador devolve PNG.
      if (url.indexOf("data:image/webp") !== 0) {
        url = canvas.toDataURL("image/jpeg", qualidade);
      }
      return !grandeDemais(url);
    });
    return url;
  }

  function grandeDemais(url) {
    var base64 = url.slice(url.indexOf(",") + 1);
    return base64.length * 3 / 4 - (base64.match(/=*$/)[0].length) > MAX_SAIDA;
  }

  // Resolve com a data URL; rejeita com "tipo", "tamanho", "corrompido", "grande" ou "falha".
  // Sem "formato", gera o avatar; com "capa", a capa de um jogo.
  function preparar(file, formato) {
    if (TIPOS.indexOf(file.type) < 0) {
      return Promise.reject("tipo");
    }
    if (file.size > MAX_ARQUIVO) {
      return Promise.reject("tamanho");
    }
    if (typeof window.createImageBitmap !== "function") {
      return Promise.reject("falha");
    }
    return window.createImageBitmap(file).then(function (imagem) {
      var url;
      try {
        url = recortar(imagem, imagem.width, imagem.height, FORMATOS[formato || "avatar"]);
      } catch (erro) {
        return Promise.reject("falha");
      } finally {
        imagem.close();
      }
      return grandeDemais(url) ? Promise.reject("grande") : url;
    }, function () {
      return Promise.reject("corrompido");
    });
  }

  // Copia uma <img> já carregada. Lança "contaminado" (imagem de outra origem sem CORS), "grande" ou "falha".
  function copiarImagem(img, formato) {
    var url;
    try {
      url = recortar(img, img.naturalWidth, img.naturalHeight, FORMATOS[formato || "avatar"]);
    } catch (erro) {
      throw erro && erro.name === "SecurityError" ? "contaminado" : "falha";
    }
    if (grandeDemais(url)) {
      throw "grande";
    }
    return url;
  }

  return { preparar: preparar, copiarImagem: copiarImagem };
})();
