// Proxy do RAWG para o SavePoint publicado. Nada daqui vai para o console: a URL do RAWG leva a chave.
//
// ATENÇÃO: o CORS NÃO protege a cota. Ele só impede que outras páginas leiam a resposta num
// navegador; um script ou o curl mandam a origem que quiserem. Quem protege a cota são os
// limites do Durable Object "Limites".

const ORIGEM = "https://mafia0800ux.github.io";
const API = "https://api.rawg.io/api/games";
const TEMPO_LIMITE_MS = 6000; // menor que o do site, para o 504 chegar antes
const MAX_BUSCA = 100;
const MAX_RESULTADOS = 6;
const LIMITE_IP_DIA = 50;
const LIMITE_DIA = 600;
const LIMITE_MES = 18000;

function responder(status, corpo, cabecalhos) {
  return new Response(corpo === null ? null : JSON.stringify(corpo), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Vary": "Origin",
      ...cabecalhos
    }
  });
}

// IPv4 inteiro; IPv6 só o prefixo /64, porque cada casa recebe um bloco inteiro de endereços.
function grupoDoIp(ip) {
  if (!ip.includes(":")) {
    return ip;
  }
  if (ip.includes(".")) {
    return ip.slice(ip.lastIndexOf(":") + 1); // IPv4 escrito como IPv6 (::ffff:1.2.3.4)
  }
  const [inicio, fim] = ip.toLowerCase().split("::");
  const grupos = inicio ? inicio.split(":") : [];
  if (fim !== undefined) {
    const finais = fim ? fim.split(":") : [];
    while (grupos.length + finais.length < 8) {
      grupos.push("0");
    }
    grupos.push(...finais);
  }
  return grupos.slice(0, 4).map((grupo) => parseInt(grupo, 16).toString(16)).join(":") + "::/64";
}

function hoje() {
  return new Date().toISOString().slice(0, 10); // UTC
}

async function hashDoIp(ip, dia) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(dia + "|" + grupoDoIp(ip)));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

// Só id, nome e imagem do RAWG saem daqui.
function filtrar(item) {
  if (!item || !Number.isInteger(item.id) || typeof item.name !== "string") {
    return null;
  }
  const imagem = item.background_image;
  return {
    id: item.id,
    name: item.name,
    background_image: typeof imagem === "string" && imagem.startsWith("https://media.rawg.io/") ? imagem : null
  };
}

async function buscarNoRawg(termo, chave, cors) {
  const url = API + "?search=" + encodeURIComponent(termo) + "&page_size=" + MAX_RESULTADOS +
    "&key=" + encodeURIComponent(chave);
  try {
    const resposta = await fetch(url, { signal: AbortSignal.timeout(TEMPO_LIMITE_MS) });
    if (resposta.status !== 200) {
      return responder(502, { erro: "fora" }, cors);
    }
    const corpo = await resposta.json();
    if (!corpo || !Array.isArray(corpo.results)) {
      return responder(502, { erro: "fora" }, cors);
    }
    return responder(200, { results: corpo.results.slice(0, MAX_RESULTADOS).map(filtrar).filter(Boolean) }, cors);
  } catch (falha) {
    // O erro pode citar a URL (com a chave): não é repassado.
    return responder(falha && falha.name === "TimeoutError" ? 504 : 502, { erro: "fora" }, cors);
  }
}

export default {
  async fetch(pedido, env) {
    const url = new URL(pedido.url);
    const origem = pedido.headers.get("Origin");
    const cors = origem === ORIGEM ? { "Access-Control-Allow-Origin": ORIGEM } : {};

    if (url.pathname !== "/games") {
      return responder(404, { erro: "caminho" }, cors);
    }
    if (pedido.method !== "GET" && pedido.method !== "OPTIONS") {
      return responder(405, { erro: "metodo" }, { ...cors, "Allow": "GET, OPTIONS" });
    }
    // Outra origem (inclusive "null") é recusada sem gastar a cota. Sem o cabeçalho, vale o limite.
    if (origem !== null && origem !== ORIGEM) {
      return responder(403, { erro: "origem" }, cors);
    }
    if (pedido.method === "OPTIONS") {
      return responder(204, null, { ...cors, "Access-Control-Allow-Methods": "GET", "Access-Control-Max-Age": "86400" });
    }

    const termo = (url.searchParams.get("search") || "").trim();
    if (!termo || [...termo].length > MAX_BUSCA) {
      return responder(400, { erro: "busca" }, cors);
    }
    if (!env.RAWG_KEY) {
      return responder(503, { erro: "fora" }, cors);
    }

    // A contagem vem antes da chamada ao RAWG. Se o contador falhar, nada é buscado.
    let permitido;
    try {
      const ip = pedido.headers.get("CF-Connecting-IP") || "";
      const limites = env.LIMITES.get(env.LIMITES.idFromName("global"));
      const resposta = await limites.fetch("https://limites/contar", { method: "POST", body: JSON.stringify({ ip }) });
      permitido = (await resposta.json()).resultado;
    } catch (falha) {
      return responder(503, { erro: "fora" }, cors);
    }
    if (permitido === "limite") {
      return responder(429, { erro: "limite" }, cors);
    }
    if (permitido !== "ok") {
      return responder(503, { erro: "cota" }, cors);
    }
    return buscarNoRawg(termo, env.RAWG_KEY, cors);
  }
};

// Uma instância só ("global"). O SQL é síncrono: entre ler e somar não entra outro pedido.
// O dia e o mês são calculados aqui dentro, na hora de contar.
export class Limites {
  constructor(ctx) {
    this.sql = ctx.storage.sql;
    this.diaLimpo = null; // dia da última limpeza das linhas antigas
    this.sql.exec("CREATE TABLE IF NOT EXISTS contagem (periodo TEXT, chave TEXT, total INTEGER, PRIMARY KEY (periodo, chave))");
  }

  async fetch(pedido) {
    const { ip } = await pedido.json();
    return new Response(JSON.stringify({ resultado: await this.contar(ip) }));
  }

  total(periodo, chave) {
    const linha = this.sql.exec("SELECT total FROM contagem WHERE periodo = ? AND chave = ?", periodo, chave).toArray()[0];
    return linha ? linha.total : 0;
  }

  // "ok" (e soma), "limite" (deste IP) ou "cota" (do site). Recusa não soma.
  // O IP em claro só passa pela memória: o que se grava é o hash.
  async contar(endereco) {
    let dia;
    let ip;
    do { // se o dia virar durante o hash, refaz
      dia = hoje();
      ip = await hashDoIp(endereco, dia);
    } while (dia !== hoje());

    // Daqui em diante não há await: nenhum outro pedido entra no meio.
    const mes = dia.slice(0, 7);
    if (this.diaLimpo !== dia) {
      this.sql.exec("DELETE FROM contagem WHERE periodo <> ? AND periodo <> ?", dia, mes);
      this.diaLimpo = dia;
    }
    if (this.total(dia, ip) >= LIMITE_IP_DIA) {
      return "limite";
    }
    if (this.total(dia, "*") >= LIMITE_DIA || this.total(mes, "*") >= LIMITE_MES) {
      return "cota";
    }
    for (const [periodo, chave] of [[dia, ip], [dia, "*"], [mes, "*"]]) {
      this.sql.exec("INSERT INTO contagem VALUES (?, ?, 1) ON CONFLICT (periodo, chave) DO UPDATE SET total = total + 1", periodo, chave);
    }
    return "ok";
  }
}
