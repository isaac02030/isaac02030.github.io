/* Missão de parar (Parte 5, decisão de 17/12 e opção A de 18/12).
   Textos e regras pequenas usadas no onboarding, no check-in, no Hoje, na
   Missão e em Meus dados. Frases: PROPOSTAS para o sim do dono do projeto.

   - O limite por dia é o daily_minimum (pode ser zero). Não depende de
     consentimento.
   - O «quando der vontade» e a marca «passei do limite» só existem com o
     consentimento separado da tela 5-C (parecer do Pirro). Sem ele, a missão
     de parar funciona sem os dois. Quem decide é o servidor (403); a tela só
     não oferece.
   - Troca única: missão começada vira «de parar» uma vez, sem zerar os dias.
     Nunca no Rival. O convite no Hoje só aparece se a frase parece de parar
     (direcao.js) e a missão é Solo; senão, a troca fica só no menu da Missão.
   - Nada aqui manda texto para fora: só lê a missão que já veio do servidor.
   Sem innerHTML: todo texto entra por textContent. */
(function () {
  var TEXTOS = {
    rotuloMinimo: "Qual é o mínimo de cada dia?",
    dicaMinimo: "Precisa ser pequeno o bastante para um dia difícil, cerca de 5 minutos ou o equivalente.",
    previaMinimo: "O mínimo de cada dia",
    erroMinimo: "Escreva o mínimo de cada dia.",
    rotuloLimite: "Qual é o seu limite por dia?",
    dicaLimite: "Pode ser zero. Ex.: 0 cigarros.",
    previaLimite: "Seu limite por dia",
    erroLimite: "Escreva o seu limite por dia. Pode ser zero.",
    avisoTratamento: "É um compromisso diário, não um tratamento. Para ajuda de saúde, fale com um profissional.",
    avisoDuoTipo: "Se você convidar alguém para Duo, ele vê que esta é uma missão de parar.",

    consentTitulo: "Guardar o seu plano e as vezes que você passou do limite?",
    consentSaude: "Isso pode revelar algo sobre sua saúde.",
    consentOque: "O que é guardado: o texto do plano (até 200 letras) e a marca “passei do limite” do dia.",
    consentQuem: "Quem vê: só você e o servidor do Nexus. Seu parceiro do Duo vê o dia como registrado, sem a marca e sem o plano. O Grande Irmão não recebe.",
    consentTempo: "Por quanto tempo: até o fim da missão + 12 meses, ou até você desligar.",
    consentRetirar: "Como retirar: em Ajustes › Meus dados, desligue. Desligar apaga o plano e a marca.",
    consentSem: "Se você não marcar, a missão de parar funciona sem isso.",
    consentRotulo: "Autorizo guardar o meu plano e a marca “passei do limite”.",
    consentJaDado: "Você já autorizou guardar o plano e a marca. Para retirar, vá em Ajustes › Meus dados.",
    consentFalhou: "Não deu para guardar sua autorização agora. A missão foi criada sem o plano; você pode autorizar depois em Ajustes › Meus dados.",

    rotuloVontade: "Quando der vontade, eu faço…",
    dicaVontade: "Ex.: bebo um copo d'água e saio 5 minutos. Não escreva remédio, diagnóstico nem nomes de pessoas.",

    rotuloLimiteHoje: "O seu limite de hoje:",
    perguntaParar: "Ficou no limite?",
    btnNoLimite: "Fiquei no limite",
    btnPassou: "Passei do limite hoje",
    btnPassouCarregando: "Registrando…",
    sucessoRecaida: "Registrado. Passar do limite não zera seus dias. Amanhã continua.",
    falhaRecaida: "Não deu para registrar agora. Tente de novo daqui a pouco.",

    conviteTitulo: "Esta missão parece de parar.",
    conviteTexto: "Quer transformar em missão de parar? Seus dias continuam.",
    conviteBotao: "Ver como fica",
    trocaTitulo: "Transformar em missão de parar",
    trocaTexto: "Dá para fazer isso uma vez. Seus dias continuam.",
    trocaDuo: "Seu parceiro do Duo vai ver que a missão mudou e o novo tipo.",
    trocaLimiteRotulo: "Seu limite por dia",
    trocaLimiteDica: "Pode ser zero. Ex.: 0 cigarros.",
    trocaBotao: "Transformar",
    trocaCarregando: "Transformando…",
    trocaCancelar: "Cancelar",
    trocaFeita: "Pronto. Agora é uma missão de parar, e seus dias continuam.",
    trocaFalha: "Não deu para trocar a missão agora. Tente de novo daqui a pouco.",
    trocaSemRede: "Sem internet. Conecte e tente de novo.",
    jaDeParar: "Esta é uma missão de parar.",

    duoCartao: "A missão do seu Duo virou missão de parar. Os dias continuam.",
    duoEntendi: "Entendi",

    dadosTitulo: "Plano e limite da missão de parar",
    dadosSim: "Você autorizou guardar o plano e a marca “passei do limite”.",
    dadosNao: "Você não autorizou. A missão de parar funciona sem o plano e sem a marca.",
    dadosIndisponivel: "Esta escolha ainda não está disponível. Tente de novo mais tarde.",
    dadosDesligar: "Desligar e apagar",
    dadosConfirmarTitulo: "Desligar e apagar o plano e as marcas?",
    dadosConfirmarTexto: "O plano “quando der vontade” e as marcas “passei do limite” serão apagados, e isso não dá para desfazer. Seus dias continuam registrados.",
    dadosDesligando: "Desligando…",
    dadosDesligado: "Desligado. O plano e as marcas foram apagados. Seus dias continuam registrados.",
    dadosGuardar: "Guardar escolha",
    dadosGuardando: "Guardando…",
    dadosLigado: "Autorização guardada.",
    dadosErro: "Não foi possível guardar sua escolha. Tente de novo.",
    dadosCarregarErro: "Não foi possível carregar sua escolha sobre o plano e o limite. Tente de novo."
  };

  var CHAVE_VISTA = "nexus_v2_troca_vista";

  function texto(chave) {
    return Object.prototype.hasOwnProperty.call(TEXTOS, chave) ? TEXTOS[chave] : "";
  }

  function aplicar(raiz) {
    var alvo = raiz || document;
    Array.prototype.forEach.call(alvo.querySelectorAll("[data-texto-parar]"), function (el) {
      var valor = texto(el.getAttribute("data-texto-parar"));
      if (valor) el.textContent = valor;
    });
  }

  function direcao(missao) {
    if (window.NexusDirecao) return window.NexusDirecao.daMissao(missao);
    return missao && (missao.direction === "mais" || missao.direction === "menos") ? missao.direction : "";
  }

  function ehDeParar(missao) {
    return direcao(missao) === "menos";
  }

  function ehRival(missao) {
    var modo = String(missao && missao.mode || "").toLowerCase();
    var pref = String(missao && missao.match_preference || "").toLowerCase();
    return modo === "rival" || pref === "rival";
  }

  function ativa(missao) {
    return !!missao && (missao.status === "active" || missao.status === undefined || missao.status === "");
  }

  function jaTrocou(missao) {
    return !!(missao && missao.direction_switched_at);
  }

  function ehSolo(missao) {
    var modo = String(missao && missao.mode || "solo").toLowerCase();
    return modo === "solo" && !(missao && missao.partner_id);
  }

  /* Menu da Missão: dono, ativa, não Rival, ainda não trocou, ainda não é de parar. */
  function podeTrocar(missao, souParceiro) {
    return ativa(missao) && !ehRival(missao) && !jaTrocou(missao) && !ehDeParar(missao) && souParceiro !== true;
  }

  /* Convite no Hoje: além disso, só Solo (o dono) e só se a frase parece de parar. */
  function podeConvidar(missao) {
    var titulo = missao && typeof missao.title === "string" ? missao.title : "";
    var parece = window.NexusDirecao ? window.NexusDirecao.pareceParar(titulo) : false;
    return podeTrocar(missao, false) && ehSolo(missao) && parece;
  }

  /* Botão «Passei do limite hoje»: missão de parar, não Rival, com o sim da 5-C. */
  function podeMarcarRecaida(missao, escolhaSaude) {
    return ativa(missao) && ehDeParar(missao) && !ehRival(missao) && escolhaSaude === "yes";
  }

  function lerVistas() {
    try {
      var bruto = localStorage.getItem(CHAVE_VISTA);
      var mapa = bruto ? JSON.parse(bruto) : {};
      return mapa && typeof mapa === "object" && !Array.isArray(mapa) ? mapa : {};
    } catch (erro) {
      return {};
    }
  }

  function marcarTrocaVista(missao) {
    if (!missao || missao.id == null || !missao.direction_switched_at) return;
    var mapa = lerVistas();
    mapa[String(missao.id)] = String(missao.direction_switched_at);
    try { localStorage.setItem(CHAVE_VISTA, JSON.stringify(mapa)); } catch (erro) { /* segue */ }
  }

  /* Cartão do Duo: a missão é Duo, trocou, e este aparelho ainda não viu esta troca.
     Quem trocou marca como vista na hora (não recebe o próprio aviso). */
  function deveAvisarDuo(missao) {
    var modo = String(missao && missao.mode || "").toLowerCase();
    if (modo !== "parceiro" && modo !== "duo") return false;
    if (!jaTrocou(missao) || !ativa(missao)) return false;
    return lerVistas()[String(missao.id)] !== String(missao.direction_switched_at);
  }

  /* Escolha da 5-C vinda do servidor: "yes", "no" (não autorizou),
     "indisponivel" (antes da 026) ou "desconhecida" (falha/sem rede). */
  function lerEscolha(resposta) {
    if (!resposta || !resposta.ok || !resposta.dados) return "desconhecida";
    if (resposta.dados.available === false) return "indisponivel";
    return resposta.dados.health_consent === "yes" ? "yes" : "no";
  }

  window.NexusParar = {
    TEXTOS: TEXTOS,
    texto: texto,
    aplicar: aplicar,
    ehDeParar: ehDeParar,
    ehRival: ehRival,
    jaTrocou: jaTrocou,
    podeTrocar: podeTrocar,
    podeConvidar: podeConvidar,
    podeMarcarRecaida: podeMarcarRecaida,
    marcarTrocaVista: marcarTrocaVista,
    deveAvisarDuo: deveAvisarDuo,
    lerEscolha: lerEscolha
  };
})();
