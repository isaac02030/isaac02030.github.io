/* Título novo: o servidor não manda flag de subida (join traz o title atual;
   o check-in não traz título). Aqui o título visto fica guardado neste aparelho
   e a tela abre quando ele muda. Nada de nome de pessoa nem de segredo: só o
   nome do título e o nível, da lista fechada de comunidade-textos.js. */

(function () {
  var CHAVE_VISTO = "nexus_v2_titulo_visto";
  var CHAVE_PENDENTE = "nexus_v2_titulo_pendente";

  function lista() {
    return window.NexusComunidade && Array.isArray(window.NexusComunidade.TITULOS)
      ? window.NexusComunidade.TITULOS
      : [];
  }

  /* Só aceita os cinco títulos do servidor, com o nível certo e 5 marcas.
     Qualquer outro valor volta como null e nunca abre tela. */
  function valido(titulo) {
    if (!titulo || typeof titulo !== "object") return null;
    if (titulo.marks != null && Number(titulo.marks) !== 5) return null;
    var nivel = Number(titulo.level);
    if (!Number.isInteger(nivel) || nivel < 1 || nivel > 5) return null;
    var todos = lista();
    for (var i = 0; i < todos.length; i++) {
      if (todos[i].nome === titulo.name && todos[i].nivel === nivel) {
        return { name: titulo.name, level: nivel, marks: 5 };
      }
    }
    return null;
  }

  function ler(chave) {
    try {
      var bruto = localStorage.getItem(chave);
      if (!bruto) return null;
      var dados = JSON.parse(bruto);
      if (!dados || typeof dados !== "object") return null;
      if (dados.name === "") return { name: "", level: 0, marks: 5 };
      return valido(dados);
    } catch (erro) {
      return null;
    }
  }

  function salvar(chave, dados) {
    try {
      localStorage.setItem(chave, JSON.stringify(dados));
    } catch (erro) {
      /* Sem espaço no aparelho, a tela segue sem lembrar do título. */
    }
  }

  function registrar(titulo) {
    var atual = valido(titulo) || { name: "", level: 0, marks: 5 };
    salvar(CHAVE_VISTO, atual);
  }

  /* O Hoje só acompanha: um título maior que o já visto não é guardado aqui, para
     a tela «Novo título» ainda abrir no próximo registro ou entrada na comunidade. */
  function acompanhar(titulo) {
    var atual = valido(titulo);
    var visto = ler(CHAVE_VISTO);
    if (atual && visto && atual.level > visto.level) return;
    registrar(titulo);
  }

  function lerPendente() {
    return ler(CHAVE_PENDENTE);
  }

  function limparPendente() {
    try {
      localStorage.removeItem(CHAVE_PENDENTE);
    } catch (erro) {}
  }

  /* Sair da tela derruba o pedido, e a resposta volta como «sem rede» com a página
     ainda viva. Aí não decide nada: vale o limite de 2,5 s, e quem saiu, saiu. */
  function semPressa(pedido) {
    return pedido.then(function (r) {
      return r && r.semRede ? new Promise(function () {}) : r;
    });
  }

  /* Dia calmo em todas as missões ativas, confirmado pelo servidor: sem dia
     difícil, «passei do limite» nem falta. Na dúvida, não. Nada fica guardado. */
  async function diaCalmo() {
    var lista = await semPressa(window.NexusApi.listarMissoes());
    var missoes = lista && lista.ok && (Array.isArray(lista.dados) ? lista.dados : lista.dados && lista.dados.missions);
    if (!Array.isArray(missoes)) return false;
    var respostas = await Promise.all(missoes.filter(function (m) { return m && m.status === "active"; }).map(function (m) {
      return semPressa(window.NexusApi.sequenciaDaMissao(m.id));
    }));
    return respostas.every(function (r) {
      var s = r && r.ok && r.dados;
      var dia = Number(s && s.day);
      function temHoje(dias) { return Array.isArray(dias) && dias.map(Number).indexOf(dia) !== -1; }
      return !!s && dia > 0 && !temHoje(s.difficult_days) && !temHoje(s.relapse_days) && s.recovery_needed !== true && s.missed_yesterday !== true;
    });
  }

  /* A tela não espera por isso mais de 2,5 s: passou, o urso fica parado. */
  function podeComemorar() {
    return Promise.race([
      diaCalmo().catch(function () { return false; }),
      new Promise(function (pronto) { setTimeout(function () { pronto(false); }, 2500); })
    ]);
  }

  function repetido(atual) {
    var visto = ler(CHAVE_VISTO);
    return !visto || (visto.name === atual.name && visto.level === atual.level);
  }

  async function verificar(tituloDaResposta) {
    var atual = valido(tituloDaResposta);
    if (!atual && window.NexusApi && window.NexusApi.meuMerito) {
      var resultado = await window.NexusApi.meuMerito();
      if (!resultado || !resultado.ok) return false;
      atual = valido(resultado.dados && resultado.dados.title);
    }
    if (!atual) return false;

    if (repetido(atual)) {
      registrar(atual);
      return false;
    }
    /* Entrou na comunidade (o título veio na resposta): o urso só comemora em
       dia calmo. O check-in decide por conta própria (checkin.js).
       A espera vem antes de guardar: quem sai no meio ainda vê a tela depois. */
    if (valido(tituloDaResposta) && typeof nexusMarcarUrso === "function") {
      var comemora = await podeComemorar();
      /* Outra chamada (ou outra aba) já abriu a tela durante a espera. */
      if (repetido(atual)) return true;
      nexusMarcarUrso(comemora);
    }
    registrar(atual);
    salvar(CHAVE_PENDENTE, atual);
    var busca = window.NexusAbas && window.NexusAbas.busca ? window.NexusAbas.busca(["tema", "cenario", "rede"]) : "";
    location.assign("novo-titulo.html" + busca);
    return true;
  }

  window.NexusTituloNovo = {
    valido: valido,
    registrar: registrar,
    acompanhar: acompanhar,
    lerPendente: lerPendente,
    limparPendente: limparPendente,
    verificar: verificar
  };
})();
