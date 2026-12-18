/* Direção da missão e área sugerida (Parte 4, decisão de 17/12).
   Tudo aqui roda no aparelho: regras simples de palavras, sem IA e sem
   mandar a frase para lugar nenhum. A pessoa sempre confirma ou troca.

   - pareceParar(frase): true quando a frase soa como «parar / fazer menos».
     A Parte 5 usa a mesma regra para decidir se mostra o convite.
   - pareceSaude(frase): true quando a frase fala de fumo, álcool, drogas,
     aposta ou remédio (Parte 5). Só decide se a tela mostra o aviso «é um
     compromisso diário, não um tratamento». NÃO decide consentimento: toda
     missão «menos» pede o consentimento da tela 5-C (parecer do Pirro).
   - sugerirArea(frase): "mente", "corpo" ou "rotina". Sem pista,
     "rotina" (o padrão decidido).
   - guardar(id, valor) e daMissao(missao): a direção fica neste aparelho
     (localStorage, chave nexus_v2_direcao, mapa id → "mais" | "menos") até
     o servidor ter o campo. Se a missão vier com direction do servidor,
     ela vale mais do que a cópia local. Sair da conta apaga a cópia local
     (api.js limpa toda chave nexus_v2_*). */
(function () {
  var CHAVE = "nexus_v2_direcao";
  var VALORES = ["mais", "menos"];
  var AREA_PADRAO = "rotina";

  /* Palavra terminada em * vale como começo de palavra (trein* pega treino,
     treinar, treinos). Sem *, só a palavra inteira. Sem acento. */
  var PALAVRAS = {
    corpo: ["trein*", "academia", "correr", "corrida*", "caminh*", "nadar", "natacao", "muscula*", "alonga*",
      "yoga", "ioga", "exercic*", "dieta", "comer", "aliment*", "agua", "acucar", "doce", "doces",
      "refrigerante*", "fumar", "fumo", "cigarro*", "vape", "alcool", "beber", "bebida*", "peso",
      "pedalar", "bicicleta", "flexoes", "abdominais"],
    mente: ["estud*", "ler", "leitura", "livro*", "pagina*", "ingles", "espanhol", "frances", "alemao",
      "idioma*", "lingua*", "aprend*", "curso*", "prova*", "concurso*", "enem", "vestibular",
      "program*", "codigo", "escrev*", "escrita", "medit*", "piano", "violao", "guitarra",
      "musica", "instrumento", "desenh*", "faculdade", "matematica", "filosofia"],
    rotina: ["dorm*", "sono", "acord*", "celular", "tela", "telas", "video*", "redes", "instagram",
      "tiktok", "youtube", "scroll*", "organiz*", "arrum*", "limp*", "dinheiro", "gast*",
      "econom*", "poup*", "agenda", "planej*"]
  };

  function normalizar(frase) {
    if (typeof frase !== "string") return "";
    return frase.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ").trim();
  }

  function palavras(frase) {
    var limpa = normalizar(frase);
    return limpa ? limpa.split(" ") : [];
  }

  function bate(palavra, regra) {
    if (regra.charAt(regra.length - 1) === "*") return palavra.indexOf(regra.slice(0, -1)) === 0;
    return palavra === regra;
  }

  /* Conta as palavras de cada área. Vence a que tem mais; no empate, a da
     primeira palavra reconhecida (em geral o verbo: «Ler antes de dormir»
     é Mente). Nenhuma pista: "" (sugerirArea troca por Rotina). */
  function pistaDeArea(frase) {
    var lista = palavras(frase);
    var pontos = { mente: 0, corpo: 0, rotina: 0 };
    var primeira = {};
    lista.forEach(function (p, i) {
      Object.keys(PALAVRAS).forEach(function (area) {
        if (PALAVRAS[area].some(function (regra) { return bate(p, regra); })) {
          pontos[area] += 1;
          if (!(area in primeira)) primeira[area] = i;
        }
      });
    });
    var maior = Math.max(pontos.mente, pontos.corpo, pontos.rotina);
    if (maior === 0) return "";
    var empatadas = ["mente", "corpo", "rotina"].filter(function (a) { return pontos[a] === maior; });
    empatadas.sort(function (a, b) { return primeira[a] - primeira[b]; });
    return empatadas[0];
  }

  function sugerirArea(frase) {
    return pistaDeArea(frase) || AREA_PADRAO;
  }

  /* Sinais de «parar / fazer menos». «pelo menos» e «ao menos» não contam. */
  var EM_QUALQUER_LUGAR = /(^| )(parar|largar|deixar de|reduzir|diminuir|cortar|evitar|abandonar|ficar sem|no maximo)( |$)/;
  var NO_COMECO = /^(nao|zero|nada de|chega de|sem) /;

  function pareceParar(frase) {
    var limpa = normalizar(frase);
    if (!limpa) return false;
    if (EM_QUALQUER_LUGAR.test(limpa) || NO_COMECO.test(limpa + " ")) return true;
    var semPeloMenos = limpa.replace(/(^| )(pelo|ao) menos( |$)/g, " ");
    return /(^| )menos( |$)/.test(semPeloMenos);
  }

  /* Palavras de saúde e dependência (sem acento). Lista curta de propósito:
     na dúvida, o aviso aparece de qualquer jeito em toda missão de parar
     com estas palavras; nunca muda o que é guardado. */
  var SAUDE = ["fum*", "cigarr*", "tabaco", "nicotina", "vape*", "vaper", "pod", "narguile*", "alcool*",
    "beber", "bebida*", "cerveja*", "vinho*", "drink*", "porre", "droga*", "maconha", "cocaina",
    "baseado*", "aposta*", "apostar", "bet", "bets", "cassino*", "jogo", "jogos", "remedio*",
    "calmante*", "comprimido*", "vicio*", "viciad*", "dependencia", "compulsa*"];

  function pareceSaude(frase) {
    return palavras(frase).some(function (p) {
      return SAUDE.some(function (regra) { return bate(p, regra); });
    });
  }

  function valida(valor) {
    return VALORES.indexOf(valor) === -1 ? "" : valor;
  }

  function lerMapa() {
    try {
      var bruto = localStorage.getItem(CHAVE);
      var mapa = bruto ? JSON.parse(bruto) : {};
      return mapa && typeof mapa === "object" && !Array.isArray(mapa) ? mapa : {};
    } catch (erro) {
      return {};
    }
  }

  function guardar(id, valor) {
    var certo = valida(valor);
    if (!certo || id === undefined || id === null || String(id) === "") return false;
    var mapa = lerMapa();
    mapa[String(id)] = certo;
    try {
      localStorage.setItem(CHAVE, JSON.stringify(mapa));
      return true;
    } catch (erro) {
      return false;
    }
  }

  function daMissao(missao) {
    if (!missao || typeof missao !== "object") return "";
    var doServidor = valida(missao.direction);
    if (doServidor) return doServidor;
    if (missao.id === undefined || missao.id === null) return "";
    return valida(lerMapa()[String(missao.id)]);
  }

  window.NexusDirecao = {
    VALORES: VALORES.slice(),
    AREA_PADRAO: AREA_PADRAO,
    normalizar: normalizar,
    pistaDeArea: pistaDeArea,
    sugerirArea: sugerirArea,
    pareceParar: pareceParar,
    pareceSaude: pareceSaude,
    valida: valida,
    guardar: guardar,
    daMissao: daMissao
  };
})();
