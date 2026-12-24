/* O urso do Nexus na tela (reunião 18, leva 1, decisão do Isaac de 23/12).
   Só desenho: decorativo (aria-hidden), sem texto, sem rede e sem biblioteca.
   Um gesto curto, uma vez, e para. Nada em laço (WCAG 2.2.2).

   COMO TROCAR OU ACRESCENTAR UMA POSE
   Cada pose mora em POSES. «desenho» é o arquivo SVG inteiro, colado sem mudar:
   traço e olhos em currentColor, miolos em var(--bg), sem id nem cor própria.
   «degrade» são os dois pontos (x1, y1, x2, y2) do degradê do escuro, na medida
   do viewBox. «mexe: true» liga o gesto, que mora em urso.css nas classes do
   próprio desenho. Pose nova: acrescente aqui, em urso.css e no checar-urso.js.

   dormindo e contente: SVG finais da Eco (marketing/urso-app). firme: o mesmo
   urso com o rosto de icons/urso-firme.svg.

   acenando: SVG final da Eco (o contente com um braço). Com «-mao», o mesmo
   braço fica escondido atrás do corpo, para o aceno surpresa do Hoje.

   compreensivo: SVG final da Eco (rosto A), para o dia difícil, o «passei do
   limite», o ontem sem registro e a volta. É o mesmo desenho em todos, de
   propósito: quem olha a tela não sabe qual foi.

   Roupa: gorro e cachecol em uso no Cantinho vestem o urso em todas elas. A tela
   de crise nunca carrega este arquivo.

   Carregam este arquivo: Hoje, Missão, Comunidade, Cantinho (moedas.html), Novo
   título e Dia 30 (só troca o <img> quando há roupa). Sem
   ele, cada tela funciona igual, com o <img> de antes ou sem urso. */
(function () {
  var SVG = "http://www.w3.org/2000/svg";

  var POSES = {
    firme: {
      degrade: [30, 20, 170, 210],
      desenho: '<svg class="uc" viewBox="0 0 200 224" overflow="visible" aria-hidden="true" focusable="false"><g class="uc-pulo" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path class="uc-corpo" fill="var(--bg,#000)" d="M40 250V222Q38 166 100 160Q162 166 160 222V250"/><path stroke-width="3" d="M70 164Q100 214 130 164"/><rect x="91" y="196" width="18" height="13" rx="5" stroke-width="3.5" fill="var(--bg,#000)"/><g class="uc-cabeca"><circle cx="52" cy="52" r="22" fill="var(--bg,#000)"/><circle cx="148" cy="52" r="22" fill="var(--bg,#000)"/><path d="M44 54Q52 42 60 54M140 54Q148 42 156 54" stroke-width="3" opacity=".6"/><ellipse cx="100" cy="92" rx="64" ry="54" fill="var(--bg,#000)"/><ellipse cx="100" cy="112" rx="28" ry="21" stroke-width="3.5"/><ellipse cx="100" cy="100" rx="9" ry="6" fill="currentColor" stroke="none"/><path d="M58 70L90 78M142 70L110 78M100 104V112M84 114Q100 126 116 114"/><ellipse cx="76" cy="84" rx="5" ry="6" fill="currentColor"/><ellipse cx="124" cy="84" rx="5" ry="6" fill="currentColor"/></g></g></svg>'
    },
    contente: {
      degrade: [30, 20, 170, 210], mexe: true,
      desenho: '<svg class="uc" viewBox="0 0 200 224" overflow="visible" aria-hidden="true" focusable="false"><g class="uc-pulo" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path class="uc-corpo" fill="var(--bg,#000)" d="M40 250V222Q38 166 100 160Q162 166 160 222V250"/><path stroke-width="3" d="M70 164Q100 214 130 164"/><rect x="91" y="196" width="18" height="13" rx="5" stroke-width="3.5" fill="var(--bg,#000)"/><g class="uc-cabeca"><circle cx="52" cy="52" r="22" fill="var(--bg,#000)"/><circle cx="148" cy="52" r="22" fill="var(--bg,#000)"/><path d="M44 54Q52 42 60 54M140 54Q148 42 156 54" stroke-width="3" opacity=".6"/><ellipse cx="100" cy="92" rx="64" ry="54" fill="var(--bg,#000)"/><ellipse cx="100" cy="112" rx="28" ry="21" stroke-width="3.5"/><ellipse cx="100" cy="100" rx="9" ry="6" fill="currentColor" stroke="none"/><path d="M66 86Q76 74 86 86M114 86Q124 74 134 86M100 104V110M80 112Q100 134 120 112"/></g></g></svg>'
    },
    dormindo: {
      degrade: [150, 760, 560, 1220], mexe: true,
      desenho: '<svg class="ud" viewBox="40 740 676 496" overflow="visible" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"><path class="ud-almofada" fill="var(--bg,#000)" d="M158 1026C125 1036 104 1060 86 1093C62 1098 53 1106 54 1113C57 1124 74 1132 91 1135C135 1192 240 1221 375 1221S612 1190 667 1131C690 1127 703 1116 702 1107C699 1098 688 1091 672 1087C662 1072 652 1060 641 1051Z"/><path stroke-width="10" d="M133 1107C145 1104 160 1103 175 1106M234 1143C248 1129 262 1121 290 1119M368 1121C385 1124 397 1131 411 1139M407 1104H440M585 1097Q602 1093 622 1097"/><g class="ud-corpo"><path fill="var(--bg,#000)" d="M622 992C640 990 651 1008 651 1023C651 1045 635 1058 612 1055"/><path stroke="none" fill="var(--bg,#000)" d="M421 881C520 853 619 900 619 1007C619 1040 605 1068 584 1087L565 1112L325 1127L300 1000Z"/><path d="M421 881C520 853 619 900 619 1007C619 1040 605 1068 584 1085M537 964C490 964 474 1000 474 1030Q474 1050 485 1064"/></g><g class="ud-patas"><path fill="var(--bg,#000)" d="M581 1082C584 1097 580 1106 565 1112C540 1121 500 1124 480 1123C455 1122 442 1110 443 1095C445 1075 465 1063 490 1064Q500 1065 508 1070"/><path stroke="none" fill="var(--bg,#000)" d="M453 1038C445 1075 425 1092 400 1106C370 1121 345 1128 325 1127C305 1127 290 1112 291 1097C292 1080 302 1068 325 1058Z"/><path d="M453 1038C445 1075 425 1092 400 1106C370 1121 345 1128 325 1127C305 1127 290 1112 291 1097C292 1080 302 1068 325 1058L384 1032"/></g><g class="ud-colar"><path stroke-width="10" d="M424 884C456 905 468 950 453 990"/><rect stroke-width="10" fill="var(--bg,#000)" x="435" y="994" width="24" height="19" rx="5" transform="rotate(22 447 1003)"/></g><g class="ud-cabeca"><path fill="var(--bg,#000)" d="M298 808C250 808 205 830 175 865C150 845 118 855 102 878C85 905 90 935 108 950Q122 960 144 959C145 1000 160 1035 189 1052L275 1070C300 1070 330 1058 360 1040C405 1012 429 975 429 930C429 895 412 865 387 844C403 826 407 800 398 782C385 757 355 750 330 760C308 768 298 788 298 808Z"/><path stroke-width="10" opacity=".6" d="M158 892C140 884 124 892 122 910C122 925 132 932 146 932Q147 910 158 892ZM327 811C330 794 345 787 358 792C370 798 373 815 364 828Q348 815 327 811Z"/><path d="M208 972C222 981 238 973 238 957M317 921C331 929 348 922 348 906"/><path stroke-width="10" d="M246 1000C248 965 280 944 312 944C342 944 361 965 361 990C360 1020 325 1044 290 1044C262 1044 245 1025 246 1000ZM299 990L307 1008C323 1011 333 1003 333 991M307 1008C303 1020 288 1022 279 1015"/><path fill="currentColor" stroke="none" d="M271 977C275 965 295 958 305 959C315 962 312 975 305 983C298 991 275 991 271 977Z"/></g><g class="ud-pata"><path fill="var(--bg,#000)" d="M167 1036C150 1055 148 1090 170 1105C190 1108 205 1113 220 1119C240 1128 262 1125 275 1115C284 1105 286 1090 280 1077C270 1055 225 1044 186 1052"/><path stroke-width="8" d="M265 1090Q275 1097 276 1115M246 1102Q257 1110 257 1123M310 1093Q298 1104 300 1119M330 1104Q320 1112 321 1124M464 1092Q453 1102 455 1117M485 1099Q477 1108 477 1119"/></g></g></svg>'
    }
  };

  POSES.compreensivo = {
    degrade: [30, 20, 170, 210], mexe: true,
    desenho: '<svg class="uk" viewBox="0 0 200 224" overflow="visible" aria-hidden="true" focusable="false"><g class="uk-todo" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path class="uk-corpo" fill="var(--bg,#000)" d="M40 250V222Q38 166 100 160Q162 166 160 222V250"/><path stroke-width="3" d="M70 164Q100 214 130 164"/><rect x="91" y="196" width="18" height="13" rx="5" stroke-width="3.5" fill="var(--bg,#000)"/><g class="uk-cabeca"><circle cx="52" cy="52" r="22" fill="var(--bg,#000)"/><circle cx="148" cy="52" r="22" fill="var(--bg,#000)"/><path d="M44 54Q52 42 60 54M140 54Q148 42 156 54" stroke-width="3" opacity=".6"/><ellipse cx="100" cy="92" rx="64" ry="54" fill="var(--bg,#000)"/><ellipse cx="100" cy="112" rx="28" ry="21" stroke-width="3.5"/><ellipse cx="100" cy="100" rx="9" ry="6" fill="currentColor" stroke="none"/><path d="M67 70Q76 65 85 70M115 70Q124 65 133 70M100 104V110M87 115Q100 123 113 115"/><ellipse cx="76" cy="85" rx="6" ry="7" fill="currentColor" stroke="none"/><ellipse cx="124" cy="85" rx="6" ry="7" fill="currentColor" stroke="none"/></g></g></svg>'
  };

  /* O braço da Eco, no mesmo lugar em que ela o pôs: atrás do corpo. */
  var BRACO = '<g class="ua-braco"><path fill="var(--bg,#000)" d="M140 174C156 182 169 174 171 157C164 143 172 126 187 125C203 125 211 141 204 154C203 184 187 208 152 214"/><path stroke-width="3" d="M182 128Q184 133 183 138M193 128Q193 133 191 138"/></g>';

  function comBraco(desenho, classe) {
    return desenho.replace('class="uc" viewBox="0 0 200 224"', 'class="' + classe + '" viewBox="0 0 216 224"')
      .replace('<path class="uc-corpo"', BRACO + '<path class="uc-corpo"');
  }

  POSES.acenando = { degrade: POSES.contente.degrade, mexe: true, desenho: comBraco(POSES.contente.desenho, "uc ua") };
  ["firme", "contente"].forEach(function (nome) {
    POSES[nome + "-mao"] = { degrade: POSES[nome].degrade, desenho: comBraco(POSES[nome].desenho, "uc ua uh") };
  });

  /* Peças do Cantinho (desenhos finais da Eco, aprovados pelo Isaac em 23/12;
     «frente» serve às quatro poses de frente). O gorro entra no fim do grupo da
     cabeça, para mexer junto; o cachecol, logo antes dela e depois do colar
     (no dormindo, a plaquinha vem redesenhada por cima). «chao» é o desenho
     inteiro, com o viewBox próprio, e só aparece no Cantinho. */
  var PECAS = {
    gorro: {
      corte: "56 -3 88 66",
      frente: '<g class="cg-gorro"><path fill="var(--bg,#000)" d="M69 47C68 17 82 3 100 3S132 17 131 47Z"/><path stroke-width="3" opacity=".6" d="M87 32Q86 18 92 10M113 32Q114 18 108 10"/><path fill="var(--bg,#000)" d="M66 44Q100 30 134 44Q139 46 138 52T132 58Q100 45 68 58Q63 58 62 52T66 44Z"/><path stroke-width="3" d="M79 45L80 49M93 42V46M107 42V46M121 45L120 49"/></g>',
      dormindo: '<g transform="matrix(2.193 -1.076 1.076 2.193 -44 847)"><g stroke-width="5.4" class="cg-gorro"><path fill="var(--bg,#000)" d="M69 47C68 17 82 3 100 3S132 17 131 47Z"/><path stroke-width="3" opacity=".6" d="M87 32Q86 18 92 10M113 32Q114 18 108 10"/><path fill="var(--bg,#000)" d="M66 44Q100 30 134 44Q139 46 138 52T132 58Q100 45 68 58Q63 58 62 52T66 44Z"/><path stroke-width="4" d="M79 45L80 49M93 42V46M107 42V46M121 45L120 49"/></g></g>'
    },
    cachecol: {
      corte: "38 122 124 106", antes: true,
      frente: '<g class="cg-cachecol"><path fill="var(--bg,#000)" d="M63 168L58 214Q58 219 63 219H76Q81 219 81 214L83 172Z"/><path stroke-width="3" d="M60 207H80M66 219V224M73 219V224"/><path fill="var(--bg,#000)" d="M60 128C44 138 42 152 54 162Q76 180 100 180T146 162C158 152 156 138 140 128Z"/><path stroke-width="3" opacity=".6" d="M54 147Q74 166 104 166M112 171Q132 167 145 153"/></g>',
      dormindo: '<g class="cg-cachecol ud-colar"><path fill="var(--bg,#000)" d="M404 862C452 862 490 902 490 948C490 976 474 998 446 1004Q424 1006 404 990Z"/><path stroke-width="8" opacity=".6" d="M448 892C464 910 470 932 466 954"/><rect stroke-width="10" fill="var(--bg,#000)" x="435" y="994" width="24" height="19" rx="5" transform="rotate(22 447 1003)"/></g>'
    },
    caneca: { corte: "0 0 64 56", chao: '<path fill="var(--bg,#000)" d="M43 19H47Q58 19 58 30T44 42"/><path fill="var(--bg,#000)" d="M7 7H45V42Q45 53 34 53H18Q7 53 7 42Z"/><rect x="19" y="24" width="14" height="13" rx="4" stroke-width="3"/>' },
    vaso: { corte: "0 0 92 132", chao: '<path fill="var(--bg,#000)" d="M46 88C40 66 30 52 12 46C10 66 22 82 46 88ZM46 88C52 62 62 48 80 40C84 62 72 82 46 88ZM46 88C34 60 36 30 48 8C60 32 60 62 46 88Z"/><path stroke-width="3" opacity=".6" d="M46 82Q47 56 48 34M38 78Q30 66 23 59M55 76Q63 64 70 56"/><path fill="var(--bg,#000)" d="M24 98H68L63 123Q62 129 56 129H36Q30 129 29 123Z"/><rect fill="var(--bg,#000)" x="19" y="86" width="54" height="13" rx="5"/>' }
  };

  var contador = 0;
  /* O aceno surpresa que ainda espera a hora: { caixa, desistir }. */
  var espera = null;
  /* Quando um destes acaba, o gesto acabou. */
  var FINAIS = ["ud-corpo", "uc-pulo", "ua-aceno", "us-sim", "uh-braco", "uk-inclina"];

  function daPose(nome) {
    return Object.prototype.hasOwnProperty.call(POSES, nome) ? POSES[nome] : null;
  }

  function pecaDe(key) {
    return Object.prototype.hasOwnProperty.call(PECAS, key) ? PECAS[key] : null;
  }

  function lerSvg(texto) {
    var lido = new DOMParser().parseFromString(texto, "image/svg+xml");
    if (!lido.documentElement || lido.documentElement.localName !== "svg" || lido.getElementsByTagName("parsererror").length) return null;
    return document.importNode(lido.documentElement, true);
  }

  /* Gorro e cachecol sobre o urso que já está na caixa. Tira o que não está na
     lista e põe o que falta, sem redesenhar o urso: nada pisca e o gesto segue. */
  function vestir(caixa, lista) {
    try {
      var svg = caixa && caixa.querySelector("svg");
      var cabeca = svg && svg.querySelector(".uc-cabeca, .uk-cabeca, .ud-cabeca");
      if (!cabeca) return false;
      var lado = caixa.getAttribute("data-pose") === "dormindo" ? "dormindo" : "frente";
      ["gorro", "cachecol"].forEach(function (key) {
        var posta = svg.querySelector('[data-peca="' + key + '"]');
        var quer = Array.isArray(lista) && lista.indexOf(key) !== -1;
        if (posta && !quer) posta.remove();
        if (posta || !quer) return;
        var peca = pecaDe(key);
        var lido = lerSvg('<svg xmlns="' + SVG + '">' + peca[lado] + "</svg>");
        if (!lido || !lido.firstElementChild) return;
        var g = lido.firstElementChild;
        g.setAttribute("data-peca", key);
        if (peca.antes) cabeca.parentNode.insertBefore(g, cabeca);
        else cabeca.appendChild(g);
      });
      return true;
    } catch (erro) {
      return false;
    }
  }

  /* A peça sozinha: o item no chão da cena e a miniatura da lista. */
  function desenharPeca(key) {
    try {
      var peca = pecaDe(key);
      return peca ? lerSvg('<svg xmlns="' + SVG + '" viewBox="' + peca.corte + '" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">' + (peca.chao || peca.frente) + "</g></svg>") : null;
    } catch (erro) {
      return null;
    }
  }

  /* O que está em uso, neste aparelho: só os nomes dos itens (["gorro","caneca"]).
     Sai com a sessão, como tudo o que é nexus_v2_*. dono é o token de quando o
     pedido saiu: resposta que chega depois de sair ou de trocar de conta não fica. */
  var CHAVE_CANTINHO = "nexus_v2_cantinho";

  function guardarCantinho(lista, dono) {
    try {
      if (!dono || localStorage.getItem("nexus_v2_token") !== dono) return false;
      if (Array.isArray(lista)) localStorage.setItem(CHAVE_CANTINHO, JSON.stringify(lista.filter(pecaDe)));
      else localStorage.removeItem(CHAVE_CANTINHO);
      return true;
    } catch (erro) {
      return false;
    }
  }

  /* null: este aparelho ainda não sabe. [] : nada em uso. */
  function cantinhoGuardado() {
    try {
      var lista = JSON.parse(localStorage.getItem(CHAVE_CANTINHO) || "null");
      return Array.isArray(lista) ? lista.filter(function (k) { return typeof k === "string" && !!pecaDe(k); }) : null;
    } catch (erro) {
      return null;
    }
  }

  /* O servidor trouxe outra lista (mudou em outro aparelho): todo urso desta tela
     acompanha, sem redesenhar. O Dia 30 troca o <img> dele ao ouvir o aviso. */
  function vestirTela() {
    var lista = cantinhoGuardado();
    Array.prototype.forEach.call(document.querySelectorAll(".urso[data-pose]"), function (caixa) { vestir(caixa, lista); });
    document.dispatchEvent(new Event("nexus-cantinho"));
  }

  function montar(pose) {
    /* Texto fixo deste arquivo, lido como XML: nada da pessoa entra aqui. */
    var svg = lerSvg(pose.desenho.replace("<svg ", '<svg xmlns="' + SVG + '" '));
    if (!svg) return null;
    /* Um degradê por desenho, com id próprio: dois ursos na página não se misturam. */
    contador += 1;
    var tinta = document.createElementNS(SVG, "linearGradient");
    tinta.setAttribute("id", "urso-tinta-" + contador);
    tinta.setAttribute("gradientUnits", "userSpaceOnUse");
    ["x1", "y1", "x2", "y2"].forEach(function (nome, i) { tinta.setAttribute(nome, String(pose.degrade[i])); });
    [0, 1].forEach(function (ponto) {
      var tom = document.createElementNS(SVG, "stop");
      tom.setAttribute("offset", String(ponto));
      tom.setAttribute("class", "urso-tom-" + (ponto + 1));
      tinta.appendChild(tom);
    });
    svg.firstElementChild.setAttribute("stroke", "url(#urso-tinta-" + contador + ")");
    svg.insertBefore(tinta, svg.firstElementChild);
    return svg;
  }

  /* Põe a pose na caixa. Devolve false se algo deu errado (a tela segue sem o urso). */
  function colocar(caixa, nome) {
    try {
      if (!caixa) return false;
      if (caixa.getAttribute("data-pose") === nome && caixa.firstElementChild) return true;
      var pose = daPose(nome);
      var desenho = pose ? montar(pose) : null;
      if (!desenho) return false;
      parar(caixa);
      caixa.classList.add("urso");
      caixa.setAttribute("aria-hidden", "true");
      caixa.setAttribute("data-pose", nome);
      caixa.replaceChildren(desenho);
      /* Já nasce vestido com a cópia do aparelho, antes de a tela pintar. */
      vestir(caixa, cantinhoGuardado());
      return true;
    } catch (erro) {
      return false;
    }
  }

  /* Troca o <img> do canto pela versão que segue o tema. Se falhar, o <img> fica. */
  function trocar(atual, nome) {
    if (!atual) return null;
    if (String(atual.tagName).toLowerCase() !== "img") return colocar(atual, nome) ? atual : null;
    try {
      var caixa = document.createElement("span");
      caixa.className = atual.className;
      caixa.classList.remove("so-escuro");
      caixa.id = atual.id;
      caixa.hidden = atual.hidden;
      if (!colocar(caixa, nome)) return null;
      atual.replaceWith(caixa);
      return caixa;
    } catch (erro) {
      return null;
    }
  }

  function podeMexer() {
    try {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
      if (nexusUrsoParadoHoje()) return false;
      return nexusAnimacoesLigadas() === true;
    } catch (erro) {
      return false;
    }
  }

  function parar(caixa) {
    caixa.classList.remove("urso-mexe");
    if (espera && espera.caixa === caixa) espera.desistir();
  }

  /* Acabou, a classe sai: esconder e mostrar de novo (virar o celular) não repete. */
  function soltarNoFim(caixa, depois) {
    caixa.addEventListener("animationend", function fim(evento) {
      if (FINAIS.indexOf(evento.animationName) === -1) return;
      caixa.removeEventListener("animationend", fim);
      caixa.classList.remove("urso-mexe");
      if (depois) depois();
    });
  }

  /* Um gesto, uma vez por abertura da tela, e só quando o urso está à vista.
     diz === "sim": a cabeça diz que sim, com o rosto que o urso já tem.
     podeAgora (opcional) roda na hora de começar; se não der true, fica parado. */
  function mexer(caixa, diz, podeAgora) {
    try {
      return comecarGesto(caixa, diz, podeAgora);
    } catch (erro) {
      return false;
    }
  }

  function comecarGesto(caixa, diz, podeAgora) {
    if (!caixa || !podeMexer()) return false;
    var nome = caixa.getAttribute("data-pose");
    var pose = daPose(nome);
    if (!pose || (pose.mexe !== true && diz !== "sim") || caixa.getAttribute("data-mexeu") === nome) return false;
    caixa.setAttribute("data-mexeu", nome);
    if (typeof IntersectionObserver !== "function") return false;
    var olho = new IntersectionObserver(function (vistos) {
      if (!vistos.some(function (v) { return v.isIntersecting; })) return;
      olho.disconnect();
      if (caixa.getAttribute("data-pose") !== nome || !caixa.firstElementChild) return;
      /* A ajuda pode ter aparecido depois de armar. */
      if (nexusUrsoParadoHoje() || (podeAgora && podeAgora() !== true)) return;
      if (diz === "sim") caixa.firstElementChild.classList.add("us");
      soltarNoFim(caixa);
      caixa.classList.add("urso-mexe");
    }, { threshold: 0.6 });
    olho.observe(caixa);
    return true;
  }

  /* Aceno surpresa: a mão sai de trás, acena e se esconde (3,4 s), depois de 2 a
     6 s sorteados. O rosto é o que o urso já tem. Se a aba sumir ou a pessoa sair
     antes, desiste; se o urso sair da vista, espera ele voltar. aoComecar roda
     no começo do gesto, não no sorteio. */
  function surpreender(caixa, aoComecar) {
    if (!caixa || espera || !podeMexer() || typeof IntersectionObserver !== "function" || document.visibilityState !== "visible") return false;
    var nome = caixa.getAttribute("data-pose");
    if (!daPose(nome + "-mao")) return false;
    var olho = null;

    function sumiu() {
      if (document.visibilityState !== "visible" && espera) espera.desistir();
    }
    function comecou(evento) {
      if (evento.animationName !== "uh-braco") return;
      largar();
      /* A mão ainda está escondida: se o dia não ficou guardado, não acena. */
      if (aoComecar() !== true) desarmar();
    }
    function largar() {
      espera = null;
      olho.disconnect();
      document.removeEventListener("visibilitychange", sumiu);
      window.removeEventListener("pagehide", sumir);
      caixa.removeEventListener("animationstart", comecou);
    }
    function sumir() {
      if (espera) espera.desistir();
    }
    function desarmar() {
      caixa.classList.remove("urso-mexe", "urso-mao");
      colocar(caixa, nome);
    }

    olho = new IntersectionObserver(function (vistos) {
      if (!espera) return;
      var aVista = vistos[vistos.length - 1].isIntersecting;
      var armado = caixa.classList.contains("urso-mao");
      if (aVista && !armado) {
        var minha = espera;
        espera = null;
        var pronto = colocar(caixa, nome + "-mao");
        espera = minha;
        if (!pronto) return espera.desistir();
        caixa.style.setProperty("--espera", (2 + Math.random() * 4).toFixed(2) + "s");
        soltarNoFim(caixa, desarmar);
        caixa.classList.add("urso-mao", "urso-mexe");
      } else if (!aVista && armado) {
        var esta = espera;
        espera = null;
        desarmar();
        espera = esta;
      }
    }, { threshold: 0.6 });
    espera = { caixa: caixa, desistir: function () { largar(); desarmar(); } };
    document.addEventListener("visibilitychange", sumiu);
    window.addEventListener("pagehide", sumir);
    caixa.addEventListener("animationstart", comecou);
    olho.observe(caixa);
    return true;
  }

  function desistir() {
    if (espera) espera.desistir();
  }

  function esconder(caixa) {
    if (!caixa) return;
    caixa.hidden = true;
    parar(caixa);
  }

  window.NexusUrso = { POSES: POSES, colocar: colocar, trocar: trocar, mexer: mexer, surpreender: surpreender, desistir: desistir, esconder: esconder, vestir: vestir, desenharPeca: desenharPeca, guardarCantinho: guardarCantinho, cantinhoGuardado: cantinhoGuardado, vestirTela: vestirTela };
})();
