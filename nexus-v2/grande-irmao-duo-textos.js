/* Textos do Grande Irmão do Duo (bloco A, aprovado pelo Isaac em 07/12:
   «Sim, nos blocos A e B.»). {Nome} é o nome do parceiro. Num lugar só: a
   tela da dupla, a Missão e o Hoje leem daqui.
   Frases que já existiam e não ficam aqui: o contador, «Respondendo…» e a
   linha de crise (assistente.js), a conversa («Voltar», «Tentar de novo»,
   «Hoje», «Ontem», em chat-textos.js), o aviso de IA e «Ver ajuda» (no
   próprio HTML, como no Hoje). «Você perguntou» já existia no Hoje e entra
   aqui para as notas.
   As frases de erro do servidor (PR 75) chegam do servidor e são mostradas
   como vêm: o site não cria outras. */
(function () {
  var TEXTOS = {
    /* Aceite (só na primeira vez). A última frase entrou na beta-4 (decisão
       do Isaac de 11/12, «sim na 1 e na 2»,
       memoria/decisoes/2026-12-11-beta-4-frases-botao.md). */
    titulo: "Grande Irmão da dupla",
    aceiteTexto: "Suas perguntas ao Grande Irmão e as respostas ficam nas notas da dupla. {Nome} também vê. O filtro de crise pode errar: se uma frase difícil passar, {Nome} vai ver. Se um de vocês sair do Duo, as notas da dupla são apagadas para os dois.",
    aceiteCaixa: "Entendi e aceito que {Nome} veja as minhas perguntas e as respostas.",
    continuar: "Continuar",

    /* Tela */
    perguntar: "Perguntar ao Grande Irmão",
    aviso: "Sua pergunta e a resposta ficam nas notas da dupla. {Nome} também vê.",
    enviar: "Enviar para os dois",
    notas: "Notas da dupla",
    vocePerguntou: "Você perguntou",
    elePerguntou: "{Nome} perguntou",
    verMais: "Ver mais antigas",
    vazio: "Ainda não há notas. As perguntas que vocês fizerem aparecem aqui.",

    /* Hoje e saída */
    hojeDuo: "Esta missão é Duo. As perguntas ficam para os dois.",
    abrir: "Abrir o Grande Irmão da dupla",
    rival: "O Grande Irmão ainda não acompanha o Rival.",
    semPar: "O Grande Irmão da dupla só funciona enquanto o Duo estiver ativo.",
    sairNotas: "As notas da dupla serão apagadas para os dois. O que {Nome} já leu não se desfaz.",

    /* Nota não gravada (duo_note_save_failed). Aprovada pelo Isaac em 11/12
       (memoria/decisoes/2026-12-11-pr86-pr74-frase.md). */
    naoGravou: "A resposta ficou só com você. Não foi para as notas da dupla.",

    /* Parar de usar (beta-4): frases da Clara (visual/beta-4/botao-desistir-gi-duo.md),
       aprovadas pelo Isaac em 11/12 (memoria/decisoes/2026-12-11-beta-4-frases-botao.md).
       Rota DELETE /api/assistant/duo/:id/consent (PR 75 do servidor). */
    desistir: "Parar de usar o Grande Irmão da dupla",
    desistirTitulo: "Parar de usar o Grande Irmão da dupla?",
    desistirTexto: "Vamos apagar as suas perguntas e as respostas a elas das notas da dupla. O que {Nome} já leu não se desfaz. As perguntas de {Nome} continuam. Você pode aceitar de novo quando quiser.",
    manter: "Manter como está",
    apagar: "Apagar e parar",
    desistiuOk: "Pronto. Suas perguntas foram apagadas.",
    desistirErro: "Não deu certo agora. Nada foi apagado. Tente de novo."
  };

  /* {Nome} vira o nome do parceiro (sempre texto, nunca HTML). */
  function comNome(texto, nome) {
    return String(texto).split("{Nome}").join(String(nome || ""));
  }

  /* Duo com par ativo: o Grande Irmão da dupla vale. Rival e Duo à espera, não. */
  function duoAtivo(missao) {
    var modo = String(missao && missao.mode || "").toLowerCase();
    if (modo !== "parceiro" && modo !== "duo") return false;
    return !!(window.NexusChat && window.NexusChat.temPar(missao));
  }

  function rivalAtivo(missao) {
    var modo = String(missao && missao.mode || "").toLowerCase();
    return modo === "rival" && !!(window.NexusChat && window.NexusChat.temPar(missao));
  }

  /* Endereço da tela da dupla, com os parâmetros de teste que já passam
     entre as telas (tema, cenario, rede). Só o número da missão. */
  function endereco(missaoId) {
    var base = window.NexusAbas ? NexusAbas.busca(["tema", "cenario", "rede"]) : "";
    var id = String(missaoId == null ? "" : missaoId);
    if (!/^[1-9][0-9]{0,9}$/.test(id)) return "grande-irmao-duo.html" + base;
    return "grande-irmao-duo.html" + (base ? base + "&" : "?") + "missao=" + id;
  }

  /* Preenche [data-texto-gi-duo] por textContent. */
  function aplicar(raiz) {
    var lista = (raiz || document).querySelectorAll("[data-texto-gi-duo]");
    for (var i = 0; i < lista.length; i++) {
      var chave = lista[i].getAttribute("data-texto-gi-duo");
      if (Object.prototype.hasOwnProperty.call(TEXTOS, chave)) lista[i].textContent = TEXTOS[chave];
    }
  }

  window.NexusGiDuo = {
    TEXTOS: TEXTOS,
    aplicar: aplicar,
    comNome: comNome,
    duoAtivo: duoAtivo,
    rivalAtivo: rivalAtivo,
    endereco: endereco
  };
})();
