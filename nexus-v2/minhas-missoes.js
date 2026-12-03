/* Minhas missões (aba «Missões», decisão de 01/12). Linhas curtas: nome,
   dia N de 30 e modo. O toque abre o detalhe (missao.html?missao=ID).
   «Nova missão» no fim; com 3 ativas, a frase do limite no lugar dele. */

(function () {
  var MS_DIA = 24 * 60 * 60 * 1000;
  var ciclo = 0;
  var LIMITE = 3;
  var TEXTO_LIMITE = "Você já tem {n} missões ativas. Termine ou abandone uma para abrir outra.";

  function extra() {
    return NexusAbas.busca(["tema", "cenario", "rede"]);
  }

  /* Número vindo do servidor. undefined: o campo não veio.
     null: veio vazio (o mesmo que missão sem started_at: dia 1). */
  function diaInformado(origem) {
    if (!origem || typeof origem !== "object") return undefined;
    if (!Object.prototype.hasOwnProperty.call(origem, "day")) return undefined;
    if (typeof origem.day === "number" && isFinite(origem.day) && origem.day >= 1) return Math.floor(origem.day);
    return null;
  }

  /* Fallback do servidor velho, que não manda day. Blocos de 24 h. */
  function diaPorBloco(startedAt) {
    var inicio = new Date(startedAt);
    if (!startedAt || isNaN(inicio.getTime())) return null;
    var dia = Math.floor((Date.now() - inicio.getTime()) / MS_DIA) + 1;
    if (dia < 1) return null;
    return dia;
  }

  function diaDe(missao) {
    var duracao = Number(missao && missao.duration_days) || 30;
    var informado = diaInformado(missao);
    var dia;
    if (informado === null) dia = 1;
    else if (typeof informado === "number") dia = informado;
    else {
      var bloco = diaPorBloco(missao && missao.started_at);
      dia = bloco == null ? 1 : bloco;
    }
    if (dia > duracao) return duracao;
    return dia;
  }

  function modoDe(missao) {
    if (missao.mode === "parceiro") return "Duo";
    if (missao.mode === "rival") return "Rival";
    return "Solo";
  }

  /* Seta de traço à direita: diz que a linha abre a missão (auditoria de
     30/11, item 12). Decorativa: o nome da missão já é o nome do link. */
  function seta() {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("class", "seta-missao");
    var traco = document.createElementNS("http://www.w3.org/2000/svg", "path");
    traco.setAttribute("d", "M9 6l6 6-6 6");
    traco.setAttribute("fill", "none");
    traco.setAttribute("stroke", "currentColor");
    traco.setAttribute("stroke-width", "2");
    traco.setAttribute("stroke-linecap", "round");
    traco.setAttribute("stroke-linejoin", "round");
    svg.appendChild(traco);
    return svg;
  }

  function linha(missao) {
    var item = document.createElement("li");
    var link = document.createElement("a");
    link.className = "linha-missao";
    /* A tela de detalhe que já existe abre a missão tocada, pelo id; sem rota nova. */
    var partes = [];
    var e = extra();
    if (e) partes.push(e.replace(/^\?/, ""));
    partes.push("missao=" + encodeURIComponent(missao.id));
    link.href = "missao.html?" + partes.join("&");
    var nome = document.createElement("span");
    nome.className = "nome";
    nome.textContent = typeof missao.title === "string" ? missao.title : "";
    var dia = document.createElement("span");
    dia.className = "detalhe";
    dia.textContent = "Dia " + diaDe(missao) + " de " + (Number(missao.duration_days) || 30);
    var modo = document.createElement("span");
    modo.className = "detalhe";
    modo.textContent = modoDe(missao);
    link.appendChild(nome);
    link.appendChild(dia);
    link.appendChild(modo);
    link.appendChild(seta());
    item.appendChild(link);
    return item;
  }

  function pintarNova(quantas) {
    var nova = document.getElementById("btn-nova-missao");
    var limite = document.getElementById("limite-missoes");
    var cheio = quantas >= LIMITE;
    nova.hidden = cheio;
    limite.hidden = !cheio;
    limite.textContent = cheio ? TEXTO_LIMITE.replace("{n}", String(quantas)) : "";
  }

  function esconderNova() {
    document.getElementById("btn-nova-missao").hidden = true;
    var limite = document.getElementById("limite-missoes");
    limite.hidden = true;
    limite.textContent = "";
  }

  /* Sem internet: a mesma frase do Hoje («Sem internet. Assim que a conexão
     voltar, tente de novo.»), não a de erro. */
  var TEXTO_ERRO = "Não foi possível carregar. Tente de novo.";
  var TEXTO_SEM_REDE = "Sem internet. Assim que a conexão voltar, tente de novo.";

  function falhar(semRede) {
    var lista = document.getElementById("lista");
    lista.replaceChildren();
    esconderNova();
    document.getElementById("erro-lista").textContent = semRede ? TEXTO_SEM_REDE : TEXTO_ERRO;
    document.getElementById("erro-lista").hidden = false;
    document.getElementById("btn-tentar").hidden = false;
  }

  async function carregar() {
    var meu = ++ciclo;
    document.getElementById("erro-lista").hidden = true;
    document.getElementById("btn-tentar").hidden = true;
    esconderNova();
    var resultado = await NexusApi.listarMissoes();
    if (meu !== ciclo) return;
    if (!resultado || !resultado.ok || !Array.isArray(resultado.dados)) {
      falhar(!!(resultado && resultado.semRede));
      return;
    }
    var ativas = resultado.dados.filter(function (m) {
      return m && (m.status === "active" || m.status === "waiting");
    });
    var lista = document.getElementById("lista");
    lista.replaceChildren();
    ativas.forEach(function (missao) {
      lista.appendChild(linha(missao));
    });
    document.getElementById("btn-tentar").hidden = true;
    pintarNova(ativas.length);
    NexusAbas.focar(document.getElementById("titulo"));
    NexusAbas.concluirRolagem();
  }

  function iniciar() {
    /* Como no Hoje: ?cenario= só vale em development e nunca vai à rede real. */
    if (NexusAbas.emDev()) {
      try {
        window.NEXUS_CENARIO = new URLSearchParams(location.search).get("cenario") || "";
      } catch (erro) {
        window.NEXUS_CENARIO = "";
      }
    }
    document.getElementById("btn-tentar").addEventListener("click", carregar);
    document.getElementById("btn-nova-missao").href = "onboarding.html" + NexusAbas.busca(["tema"]);
    NexusAbas.montar("missao");
    NexusAbas.focar(document.getElementById("titulo"));
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    }
    carregar();
  }

  iniciar();
})();
