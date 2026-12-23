/* Perfil (spec da Clara, 22/12, parte 2): os 8 desenhos prontos, sem foto.
   Os traços vêm de visual/avatares/ (privado do conselho), copiados como estão.
   SVG em linha: o traço herda currentColor, sem cor própria e sem brilho.
   O servidor (PR 93) aceita só estas 8 chaves ou vazio; qualquer outra coisa
   que chegue vira «sem desenho» aqui também. */
(function () {
  var SVG = "http://www.w3.org/2000/svg";
  /* Ordem da grade (a mesma da spec). */
  var DESENHOS = {
    gato: { nome: "Gato", formas: [["path", { d: "M6 36c0-10 8-17 19-17 10 0 17 6 17 14 0 4-3 6-7 6H12c-4 0-6-1-6-3z" }], ["path", { d: "M8 29l1-12 6 5c3-1 5-1 7 0l5-5 1 12" }], ["path", { d: "M12 29q2 2 4 0M21 29q2 2 4 0" }], ["path", { d: "M42 33c-3 5-9 4-12 1" }]] },
    barco: { nome: "Barco", formas: [["path", { d: "M5 28h38l-8 11H13z" }], ["path", { d: "M13 28L24 9l11 19" }], ["path", { d: "M24 9v19" }], ["path", { d: "M6 44q4-3 8 0t8 0t8 0t8 0" }]] },
    xicara: { nome: "Xícara", formas: [["path", { d: "M9 21h25v9c0 6-5 10-12.5 10S9 36 9 30z" }], ["path", { d: "M34 24h2c7 0 7 10-3 10" }], ["path", { d: "M7 44h30" }], ["path", { d: "M17 15c-3-3 2-4 0-8M26 15c-3-3 2-4 0-8" }]] },
    bicicleta: { nome: "Bicicleta", formas: [["circle", { cx: "11", cy: "33", r: "8" }], ["circle", { cx: "37", cy: "33", r: "8" }], ["path", { d: "M11 33l8-14h13l5 14M19 19l6 14 7-14M11 33h14" }], ["path", { d: "M15 17h8M32 19l-2-6h6" }]] },
    regador: { nome: "Regador", formas: [["path", { d: "M12 21h21v19H12z" }], ["path", { d: "M16 21c0-9 13-9 13 0" }], ["path", { d: "M33 34l9-18M38 13l8 5" }], ["path", { d: "M12 26c-9-1-9 12 0 10" }]] },
    pipa: { nome: "Pipa", formas: [["path", { d: "M30 4l12 12-15 15-9-18z" }], ["path", { d: "M30 4l-3 27M18 13l24 3" }], ["path", { d: "M27 31c-2 7-12 2-13 8s-6 5-9 5" }], ["path", { d: "M15 34l5 5M20 34l-5 5" }]] },
    cacto: { nome: "Cacto", formas: [["path", { d: "M20 33V12c0-6 9-6 9 0v21" }], ["path", { d: "M20 26h-4c-4 0-6-2-6-6v-3M29 22h3c4 0 6-2 6-6v-3" }], ["path", { d: "M13 33h23M15 33l3 11h13l3-11" }]] },
    peixe: { nome: "Peixe", formas: [["path", { d: "M7 24c8-14 23-13 30 0-7 13-22 14-30 0z" }], ["path", { d: "M37 24l8-9v18z" }], ["circle", { cx: "16", cy: "21", r: "1.5" }], ["path", { d: "M23 16q6 8 0 16" }]] }
  };
  var CHAVES = ["gato", "barco", "xicara", "bicicleta", "regador", "pipa", "cacto", "peixe"];

  function chaveValida(valor) {
    return typeof valor === "string" && Object.prototype.hasOwnProperty.call(DESENHOS, valor) ? valor : null;
  }

  function nomeDe(chave) {
    var ok = chaveValida(chave);
    return ok ? DESENHOS[ok].nome : "";
  }

  /* Só os atributos conhecidos de cada forma; nada vem da rede. */
  function desenho(chave, classe) {
    var ok = chaveValida(chave);
    if (!ok) return null;
    var svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 48 48");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2.5");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("class", "desenho" + (classe ? " " + classe : ""));
    DESENHOS[ok].formas.forEach(function (forma) {
      var el = document.createElementNS(SVG, forma[0]);
      Object.keys(forma[1]).forEach(function (nome) { el.setAttribute(nome, forma[1][nome]); });
      svg.appendChild(el);
    });
    return svg;
  }

  function inicialDe(nome) {
    var texto = typeof nome === "string" ? nome.trim() : "";
    if (!texto) return "";
    var primeira = Array.from(texto)[0];
    return primeira.toLocaleUpperCase("pt-BR");
  }

  /* Sem desenho: círculo com a inicial do nome (só no Perfil e em Meus dados). */
  function inicial(nome, classe) {
    var circulo = document.createElement("span");
    circulo.className = "desenho-inicial" + (classe ? " " + classe : "");
    circulo.setAttribute("aria-hidden", "true");
    circulo.textContent = inicialDe(nome);
    return circulo;
  }

  /* Ao lado de um nome (comunidade, ranking, conversa, placar): 32 px,
     decorativo. Sem desenho, nada aparece: a linha fica como era. */
  function aoLadoDoNome(chave) {
    return desenho(chave, "desenho-nome");
  }

  window.NexusAvatares = {
    CHAVES: CHAVES,
    chaveValida: chaveValida,
    nomeDe: nomeDe,
    desenho: desenho,
    inicial: inicial,
    aoLadoDoNome: aoLadoDoNome
  };
})();
