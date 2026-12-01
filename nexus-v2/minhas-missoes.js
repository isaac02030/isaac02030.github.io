/* Porta para as missões atuais. Linhas curtas: nome, dia N de 30 e modo.
   O toque abre a tela de detalhe que já existe; nada muda nela. */

(function () {
  var MS_DIA = 24 * 60 * 60 * 1000;
  var ciclo = 0;

  function extra() {
    return NexusAbas.busca(["tema", "cenario", "rede"]);
  }

  function diaDe(missao) {
    var inicio = new Date(missao.started_at);
    var duracao = Number(missao.duration_days) || 30;
    if (!missao.started_at || isNaN(inicio.getTime())) return 1;
    var dia = Math.floor((Date.now() - inicio.getTime()) / MS_DIA) + 1;
    if (dia < 1) return 1;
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

  function falhar() {
    var lista = document.getElementById("lista");
    lista.replaceChildren();
    document.getElementById("erro-lista").hidden = false;
    document.getElementById("btn-tentar").hidden = false;
  }

  async function carregar() {
    var meu = ++ciclo;
    document.getElementById("erro-lista").hidden = true;
    document.getElementById("btn-tentar").hidden = true;
    var resultado = await NexusApi.listarMissoes();
    if (meu !== ciclo) return;
    if (!resultado || !resultado.ok || !Array.isArray(resultado.dados)) {
      falhar();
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
    document.getElementById("voltar-hoje").href = "hoje.html" + (extra() ? extra() : "");
    NexusAbas.montar("missao");
    NexusAbas.focar(document.getElementById("titulo"));
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    }
    carregar();
  }

  iniciar();
})();
