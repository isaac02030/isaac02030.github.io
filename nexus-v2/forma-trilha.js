/* Moedas (spec da Clara, 22/12, parte 1): a forma dos dias cumpridos na trilha.
   Só muda .s-f e .s-d (o ponto do dia difícil fica); hoje, falta, futuro, dia
   livre e cores não mudam (trilha.css). A última forma salva fica neste
   aparelho (nexus_v2_forma, sai com a sessão); sem internet, a trilha mantém a
   última forma. O Hoje confere com o servidor em silêncio: sem a rota (404/503),
   volta ao padrão. */
(function () {
  var CHAVE = "nexus_v2_forma";
  var FORMAS = ["bolinha", "folha", "arco", "costura"];

  function valida(forma) {
    return FORMAS.indexOf(forma) !== -1 ? forma : "";
  }

  function aplicar(forma) {
    var ok = valida(forma);
    if (ok) document.documentElement.setAttribute("data-forma", ok);
    else document.documentElement.removeAttribute("data-forma");
  }

  function guardar(forma) {
    var ok = valida(forma);
    try {
      if (ok) localStorage.setItem(CHAVE, ok);
      else localStorage.removeItem(CHAVE);
    } catch (erro) {}
    aplicar(ok);
  }

  function guardada() {
    try {
      return valida(localStorage.getItem(CHAVE) || "");
    } catch (erro) {
      return "";
    }
  }

  /* Cantinho (PR 98): a mesma resposta traz o que está em uso. Servidor sem items,
     ou sem a rota: urso sem roupa. Outra falha: fica a cópia do aparelho. */
  function conferirRoupa(r, dono) {
    var U = window.NexusUrso;
    if (!U || !U.vestirTela) return;
    var semRota = r.status === 404 || (r.status === 503 && !!r.dados && r.dados.code === "coins_unavailable");
    if (!semRota && !(r.ok && r.dados)) return;
    var itens = !semRota && Array.isArray(r.dados.items) ? r.dados.items : [];
    var emUso = itens.filter(function (i) { return i && i.in_use === true; }).map(function (i) { return i.key; });
    if (U.guardarCantinho(emUso, dono)) U.vestirTela();
  }

  async function conferir() {
    if (!window.NexusApi || !NexusApi.moedas || navigator.onLine === false) return;
    try {
      var dono = localStorage.getItem("nexus_v2_token");
      var r = await NexusApi.moedas();
      /* Saiu ou trocou de conta durante o pedido: a resposta não é desta conta. */
      if (!dono || localStorage.getItem("nexus_v2_token") !== dono) return;
      conferirRoupa(r, dono);
      if (r.ok && r.dados && typeof r.dados.in_use === "string") guardar(r.dados.in_use);
      else if (r.status === 404 || r.status === 503) guardar("");
    } catch (erro) {
      /* Sem resposta, fica a última forma salva. */
    }
  }

  aplicar(guardada());
  window.NexusForma = { aplicar: aplicar, guardar: guardar, guardada: guardada, conferir: conferir };
})();
