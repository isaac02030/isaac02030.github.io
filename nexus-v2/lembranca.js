/* Lembrança do Dia 30 (spec da Clara, visual/spec-lembranca-dia-30.md, 23/12).
   Uma imagem PNG de 1080 por 1350, desenhada neste aparelho, num canvas.
   Não envia nada, não guarda nada (nem neste aparelho) e não usa biblioteca.

   O QUE PODE ENTRAR É UMA LISTA FECHADA (conteudo): a duração, os dias
   registrados, as datas de começo e fim e, só com a caixa ligada, o nome da
   missão. Porquê, mínimo, notas, dia difícil, «passei do limite», faltas, dia
   livre, nome da pessoa ou do par, moedas, placar e link nunca chegam aqui: quem
   chama passa campo por campo, e o que sobrar é ignorado. Todo dia que não foi
   registrado tem o mesmo contorno, sem dizer por quê.

   O urso é o contente do Isaac, sem mudar o traço, na mesma pose para todo mundo e
   parado. As cores saem de tokens.css, no tema em uso. */
(function () {
  var LARGURA = 1080;
  var ALTURA = 1350;
  var MARGEM = 96;
  var MS_DIA = 24 * 60 * 60 * 1000;
  var FAMILIA = 'Figtree, system-ui, sans-serif';
  var MESES = ["jan.", "fev.", "mar.", "abr.", "maio", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
  var TEXTOS = {
    preparando: "Preparando a imagem…",
    baixada: "Imagem baixada.",
    erro: "Não deu para criar a imagem.",
    erroCompartilhar: "Não deu para compartilhar. Use Salvar imagem."
  };

  /* O contente de urso.js, letra por letra (o checar-lembranca.js confere). O Dia 30
     carrega urso.js só para vestir o urso da tela; a lembrança vai sempre sem roupa. */
  var URSO = '<svg class="uc" viewBox="0 0 200 224" overflow="visible" aria-hidden="true" focusable="false"><g class="uc-pulo" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path class="uc-corpo" fill="var(--bg,#000)" d="M40 250V222Q38 166 100 160Q162 166 160 222V250"/><path stroke-width="3" d="M70 164Q100 214 130 164"/><rect x="91" y="196" width="18" height="13" rx="5" stroke-width="3.5" fill="var(--bg,#000)"/><g class="uc-cabeca"><circle cx="52" cy="52" r="22" fill="var(--bg,#000)"/><circle cx="148" cy="52" r="22" fill="var(--bg,#000)"/><path d="M44 54Q52 42 60 54M140 54Q148 42 156 54" stroke-width="3" opacity=".6"/><ellipse cx="100" cy="92" rx="64" ry="54" fill="var(--bg,#000)"/><ellipse cx="100" cy="112" rx="28" ry="21" stroke-width="3.5"/><ellipse cx="100" cy="100" rx="9" ry="6" fill="currentColor" stroke="none"/><path d="M66 86Q76 74 86 86M114 86Q124 74 134 86M100 104V110M80 112Q100 134 120 112"/></g></g></svg>';

  /* ---------- O que entra ---------- */

  function limparNome(valor) {
    if (typeof valor !== "string") return "";
    /* Sem quebras, controles nem marcas invisíveis de direção. */
    return valor.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim();
  }

  /* Dia do calendário «AAAA-MM-DD» em UTC, para somar dias sem horário de verão. */
  function diaCivil(texto) {
    var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof texto === "string" ? texto : "");
    if (!p) return null;
    var ms = Date.UTC(Number(p[1]), Number(p[2]) - 1, Number(p[3]));
    return new Date(ms).toISOString().slice(0, 10) === texto ? ms : null;
  }

  function dataCurta(ms) {
    var d = new Date(ms);
    return d.getUTCDate() + " " + MESES[d.getUTCMonth()] + " " + d.getUTCFullYear();
  }

  /* O Dia 1 é o de hoje menos os dias que passaram, na conta do servidor
     (local_date e day). Se faltar um dos dois, ou se não bater com started_at,
     a data não é confiável e a linha some. */
  function inicioDaMissao(missao) {
    if (!missao || typeof missao !== "object") return null;
    var hoje = diaCivil(missao.local_date);
    var dia = Number(missao.day);
    var comeco = new Date(missao.started_at);
    if (hoje == null || !Number.isInteger(dia) || dia < 1 || !missao.started_at || isNaN(comeco.getTime())) return null;
    var inicio = hoje - (dia - 1) * MS_DIA;
    /* O mesmo instante cai no máximo num dia vizinho, qualquer que seja o fuso. */
    return comeco.getTime() - inicio > 2 * MS_DIA || inicio - comeco.getTime() > MS_DIA ? null : inicio;
  }

  function textoDasDatas(inicio, duracao) {
    if (typeof inicio !== "number" || !isFinite(inicio)) return "";
    return dataCurta(inicio) + " a " + dataCurta(inicio + (duracao - 1) * MS_DIA);
  }

  function plural(n, um, outros) {
    return n + " " + (n === 1 ? um : outros);
  }

  /* A lista fechada. null: não há nada registrado, e a lembrança não aparece. */
  function conteudo(dados, comNome) {
    var duracao = Math.floor(Number(dados && dados.duracao));
    if (!(duracao >= 1 && duracao <= 96)) return null;
    var cheios = [];
    var registrados = 0;
    for (var dia = 1; dia <= duracao; dia++) {
      var cheio = Array.isArray(dados.dias) && dados.dias.indexOf(dia) !== -1;
      if (cheio) registrados += 1;
      cheios.push(cheio);
    }
    if (!registrados) return null;
    var nome = comNome === true ? limparNome(dados.nome) : "";
    return {
      titulo: plural(duracao, "dia", "dias"),
      nome: nome,
      datas: textoDasDatas(dados.inicio, duracao),
      cheios: cheios,
      registro: plural(registrados, "dia registrado", "dias registrados"),
      alt: "Lembrança: " + plural(duracao, "dia", "dias") + ", " + plural(registrados, "registrado", "registrados") + (nome ? ". Missão: " + nome : ""),
      arquivo: "nexus-" + duracao + (duracao === 1 ? "-dia.png" : "-dias.png")
    };
  }

  /* ---------- O desenho ---------- */

  function cores() {
    var estilo = getComputedStyle(document.documentElement);
    function cor(nome) { return estilo.getPropertyValue(nome).trim(); }
    return { fundo: cor("--bg"), texto: cor("--text"), suave: cor("--text-muted"), verde: cor("--accent"), contorno: cor("--border") };
  }

  function formaEmUso() {
    return window.NexusForma ? NexusForma.guardada() : "";
  }

  function fonte(peso, corpo) {
    return peso + " " + corpo + "px " + FAMILIA;
  }

  /* Até 3 linhas; o que não couber termina em «…». Palavra maior que a linha é partida. */
  function quebrar(ctx, texto, largura, maximo) {
    var linhas = [];
    var atual = "";
    texto.split(" ").forEach(function (palavra) {
      var junto = atual ? atual + " " + palavra : palavra;
      if (ctx.measureText(junto).width <= largura) {
        atual = junto;
        return;
      }
      if (atual) linhas.push(atual);
      atual = "";
      Array.from(palavra).forEach(function (letra) {
        if (atual && ctx.measureText(atual + letra).width > largura) {
          linhas.push(atual);
          atual = "";
        }
        atual += letra;
      });
    });
    if (atual) linhas.push(atual);
    if (linhas.length <= maximo) return linhas;
    var ultima = Array.from(linhas[maximo - 1]);
    while (ultima.length && ctx.measureText(ultima.join("").trim() + "…").width > largura) ultima.pop();
    return linhas.slice(0, maximo - 1).concat([ultima.join("").trim() + "…"]);
  }

  /* Retângulo com um raio por canto (no sentido do relógio, do alto à esquerda). */
  function cantos(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r[0], y);
    ctx.arcTo(x + w, y, x + w, y + h, r[1]);
    ctx.arcTo(x + w, y + h, x, y + h, r[2]);
    ctx.arcTo(x, y + h, x, y, r[3]);
    ctx.arcTo(x, y, x + w, y, r[0]);
    ctx.closePath();
  }

  /* As mesmas proporções de trilha.css (quadrado de 22). */
  function raios(forma, lado) {
    var grande = lado / 2;
    if (forma === "bolinha") return [grande, grande, grande, grande];
    if (forma === "folha") return [grande, lado * 2 / 22, grande, lado * 2 / 22];
    if (forma === "arco") return [grande, grande, lado * 3 / 22, lado * 3 / 22];
    return [lado * 6 / 22, lado * 6 / 22, lado * 6 / 22, lado * 6 / 22];
  }

  /* Costura: o pesponto de trilha.css (a 2 da borda, traço de 1,5, num quadrado de 22). */
  function pesponto(ctx, x, y, lado, cor) {
    var traco = lado * 1.5 / 22;
    var recuo = lado * 2 / 22 + traco / 2;
    var dentro = lado - 2 * recuo;
    var r = lado * 4 / 22 - traco / 2;
    var volta = 4 * (dentro - 2 * r) + 2 * Math.PI * r;
    var ponto = volta / Math.round(volta / (4.5 * traco));
    ctx.save();
    cantos(ctx, x + recuo, y + recuo, dentro, dentro, [r, r, r, r]);
    ctx.setLineDash([ponto * 0.6, ponto * 0.4]);
    ctx.lineCap = "butt";
    ctx.strokeStyle = cor;
    ctx.lineWidth = traco;
    ctx.stroke();
    ctx.restore();
  }

  function desenharTrilha(ctx, cheios, y, lado, vao, forma, tinta) {
    var colunas = Math.min(10, cheios.length);
    var x0 = (LARGURA - (colunas * lado + (colunas - 1) * vao)) / 2;
    cheios.forEach(function (cheio, i) {
      var x = x0 + (i % 10) * (lado + vao);
      var topo = y + Math.floor(i / 10) * (lado + vao);
      if (cheio) {
        cantos(ctx, x, topo, lado, lado, raios(forma, lado));
        ctx.fillStyle = tinta.verde;
        ctx.fill();
        if (forma === "costura") pesponto(ctx, x, topo, lado, tinta.fundo);
        return;
      }
      var traco = lado * 1.5 / 22;
      cantos(ctx, x + traco / 2, topo + traco / 2, lado - traco, lado - traco, raios("", lado - traco));
      ctx.strokeStyle = tinta.contorno;
      ctx.lineWidth = traco;
      ctx.stroke();
    });
  }

  /* O SVG no canvas, peça por peça: as medidas, os traços e a ordem são
     os do arquivo. Só currentColor e var(--bg) viram a cor do tema. */
  function desenharUrso(ctx, x, y, altura, tinta) {
    var svg = new DOMParser().parseFromString(URSO.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '), "image/svg+xml").documentElement;
    if (svg.localName !== "svg") throw new Error("sem o desenho do urso");
    var escala = altura / 224;
    ctx.save();
    ctx.translate(x - 100 * escala, y);
    ctx.scale(escala, escala);
    /* O corpo continua abaixo da caixa e é cortado ali, como no Hoje. */
    ctx.beginPath();
    ctx.rect(-40, -40, 280, 264);
    ctx.clip();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    function n(el, nome) { return Number(el.getAttribute(nome)) || 0; }
    function cor(valor) {
      if (!valor || valor === "none") return "";
      return valor === "currentColor" ? tinta.verde : tinta.fundo;
    }
    function peca(el, pai) {
      var estilo = {
        fill: el.hasAttribute("fill") ? el.getAttribute("fill") : pai.fill,
        stroke: el.hasAttribute("stroke") ? el.getAttribute("stroke") : pai.stroke,
        grossura: el.hasAttribute("stroke-width") ? n(el, "stroke-width") : pai.grossura,
        opacidade: pai.opacidade * (el.hasAttribute("opacity") ? n(el, "opacity") : 1)
      };
      if (el.localName === "g" || el.localName === "svg") {
        Array.prototype.forEach.call(el.children, function (filho) { peca(filho, estilo); });
        return;
      }
      var forma = new Path2D();
      if (el.localName === "path") forma = new Path2D(el.getAttribute("d"));
      else if (el.localName === "circle") forma.arc(n(el, "cx"), n(el, "cy"), n(el, "r"), 0, Math.PI * 2);
      else if (el.localName === "ellipse") forma.ellipse(n(el, "cx"), n(el, "cy"), n(el, "rx"), n(el, "ry"), 0, 0, Math.PI * 2);
      else if (el.localName === "rect") {
        var a = n(el, "x"), b = n(el, "y"), w = n(el, "width"), h = n(el, "height"), r = n(el, "rx");
        forma.moveTo(a + r, b);
        forma.arcTo(a + w, b, a + w, b + h, r);
        forma.arcTo(a + w, b + h, a, b + h, r);
        forma.arcTo(a, b + h, a, b, r);
        forma.arcTo(a, b, a + w, b, r);
        forma.closePath();
      } else throw new Error("peça desconhecida no desenho do urso");
      ctx.globalAlpha = estilo.opacidade;
      if (cor(estilo.fill)) {
        ctx.fillStyle = cor(estilo.fill);
        ctx.fill(forma);
      }
      if (cor(estilo.stroke)) {
        ctx.strokeStyle = cor(estilo.stroke);
        ctx.lineWidth = estilo.grossura;
        ctx.stroke(forma);
      }
    }
    peca(svg, { fill: "none", stroke: "none", grossura: 1, opacidade: 1 });
    ctx.restore();
  }

  function desenhar(ctx, c, tinta, forma) {
    ctx.fillStyle = tinta.fundo;
    ctx.fillRect(0, 0, LARGURA, ALTURA);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    var meio = LARGURA / 2;
    function escrever(texto, y, peso, corpo, cor) {
      ctx.font = fonte(peso, corpo);
      ctx.fillStyle = cor;
      ctx.fillText(texto, meio, y);
    }

    /* De cima para baixo. */
    var y = 196;
    escrever(c.titulo, y, 700, 128, tinta.texto);
    if (c.nome) {
      y += 24;
      ctx.font = fonte(600, 48);
      quebrar(ctx, c.nome, LARGURA - 2 * MARGEM, 3).forEach(function (linha) {
        y += 60;
        escrever(linha, y, 600, 48, tinta.texto);
      });
    }
    if (c.datas) {
      y += 68;
      escrever(c.datas, y, 500, 38, tinta.suave);
    }

    /* De baixo para cima; o urso ocupa o que sobra no meio. */
    escrever("Nexus", ALTURA - 72, 600, 34, tinta.suave);
    escrever(c.registro, ALTURA - 168, 600, 54, tinta.texto);
    var fileiras = Math.ceil(c.cheios.length / 10);
    var lado = fileiras <= 3 ? 60 : 36;
    var vao = fileiras <= 3 ? 26 : 14;
    var topoTrilha = ALTURA - 168 - 54 - 52 - (fileiras * lado + (fileiras - 1) * vao);
    desenharTrilha(ctx, c.cheios, topoTrilha, lado, vao, forma, tinta);
    var livre = topoTrilha - 56 - (y + 44);
    var altura = Math.min(livre, 440);
    desenharUrso(ctx, meio, y + 44 + (livre - altura) / 2, altura, tinta);
  }

  /* A fonte já veio com a página. Se ela não chegou, a imagem sai na do sistema. */
  function comFonte() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.race([
      Promise.all([500, 600, 700].map(function (peso) { return document.fonts.load(peso + " 48px Figtree", "Nexus"); })).catch(function () {}),
      new Promise(function (pronto) { window.setTimeout(pronto, 3000); })
    ]);
  }

  async function criar(c, forma) {
    await comFonte();
    var tela = document.createElement("canvas");
    tela.width = LARGURA;
    tela.height = ALTURA;
    desenhar(tela.getContext("2d"), c, cores(), forma);
    /* Não é toBlob: com o aparelho ocupado, o Chromium deixa a resposta dele para
       depois, e a tela ficava segundos com a imagem antiga. */
    var base64 = tela.toDataURL("image/png").split(",")[1];
    if (!base64) throw new Error("sem imagem");
    return new Blob([Uint8Array.from(atob(base64), function (c) { return c.charCodeAt(0); })], { type: "image/png" });
  }

  /* ---------- A tela ---------- */

  var vez = 0;
  var dadosAtuais = null;
  var pronta = null;
  var formaPedida = "";
  var compartilhando = false;

  function el(id) {
    return document.getElementById(id);
  }

  function avisar(texto) {
    el("lembranca-aviso").textContent = texto;
  }

  function largar() {
    if (pronta) URL.revokeObjectURL(pronta.url);
    pronta = null;
    /* A imagem antiga sai já: desligar a caixa nunca deixa o nome à vista. */
    el("lembranca-previa").replaceChildren();
    el("btn-lembranca-salvar").disabled = true;
    el("btn-lembranca-compartilhar").disabled = true;
  }

  function podeCompartilhar(arquivo) {
    try {
      return typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare({ files: [arquivo] }) === true;
    } catch (erro) {
      return false;
    }
  }

  function mostrarFalha() {
    largar();
    el("lembranca-previa").hidden = true;
    el("lembranca-botoes").hidden = true;
    el("btn-lembranca-tentar").hidden = false;
    avisar(TEXTOS.erro);
  }

  /* A imagem fica pronta antes do toque: a folha do celular só abre se o pedido
     sair na hora. */
  async function preparar() {
    var minha = ++vez;
    var c = conteudo(dadosAtuais, el("lembranca-com-nome").checked);
    if (!c) return;
    largar();
    var tentar = el("btn-lembranca-tentar");
    var veioDoTentar = document.activeElement === tentar;
    tentar.hidden = true;
    el("lembranca-previa").hidden = false;
    el("lembranca-botoes").hidden = false;
    avisar(TEXTOS.preparando);
    try {
      formaPedida = formaEmUso();
      var blob = await criar(c, formaPedida);
      if (minha !== vez) return;
      var arquivo = new File([blob], c.arquivo, { type: "image/png" });
      var url = URL.createObjectURL(blob);
      var img = document.createElement("img");
      img.width = LARGURA;
      img.height = ALTURA;
      img.alt = c.alt;
      img.src = url;
      pronta = { url: url, arquivo: arquivo };
      el("lembranca-previa").replaceChildren(img);
      el("btn-lembranca-salvar").disabled = false;
      el("btn-lembranca-compartilhar").disabled = false;
      el("btn-lembranca-compartilhar").hidden = !podeCompartilhar(arquivo);
      avisar("");
      if (veioDoTentar) el("btn-lembranca-salvar").focus();
    } catch (erro) {
      if (minha !== vez) return;
      mostrarFalha();
      if (veioDoTentar) tentar.focus();
    }
  }

  function salvar() {
    if (!pronta) return;
    var link = document.createElement("a");
    link.href = pronta.url;
    link.download = pronta.arquivo.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    avisar(TEXTOS.baixada);
  }

  async function compartilhar() {
    if (!pronta || compartilhando) return;
    compartilhando = true;
    avisar("");
    try {
      await navigator.share({ files: [pronta.arquivo] });
    } catch (erro) {
      /* Fechar a folha não é erro. */
      if (!erro || erro.name !== "AbortError") avisar(TEXTOS.erroCompartilhar);
    } finally {
      compartilhando = false;
    }
  }

  function esconder() {
    vez += 1;
    dadosAtuais = null;
    largar();
    avisar("");
    el("lembranca").hidden = true;
  }

  /* dados: { duracao, dias, inicio, nome }. Sem nenhum registro, ou com a ajuda de
     crise à vista nesta tela, o bloco não aparece. */
  function mostrar(dados) {
    if (!el("lembranca")) return;
    esconder();
    if (!conteudo(dados, false) || nexusAjudaNestaTela()) return;
    dadosAtuais = dados;
    /* Começa sempre desligada. Sem o nome (cópia sem internet), a caixa sai. */
    el("lembranca-com-nome").checked = false;
    el("lembranca-caixa").hidden = !limparNome(dados.nome);
    el("lembranca").hidden = false;
    preparar();
  }

  /* A forma da trilha é conferida com o servidor depois de a tela abrir, às vezes
     com a imagem ainda a caminho: vale a forma com que ela foi pedida. */
  function conferirForma() {
    if (dadosAtuais && formaPedida !== formaEmUso()) preparar();
  }

  if (el("lembranca")) {
    el("lembranca-com-nome").addEventListener("change", preparar);
    el("btn-lembranca-tentar").addEventListener("click", preparar);
    el("btn-lembranca-salvar").addEventListener("click", salvar);
    el("btn-lembranca-compartilhar").addEventListener("click", compartilhar);
    /* Voltar à página pelo histórico não lembra a caixa ligada. */
    window.addEventListener("pageshow", function (evento) {
      if (!evento.persisted || !dadosAtuais || !el("lembranca-com-nome").checked) return;
      el("lembranca-com-nome").checked = false;
      preparar();
    });
  }

  window.NexusLembranca = { conteudo: conteudo, inicioDaMissao: inicioDaMissao, mostrar: mostrar, esconder: esconder, conferirForma: conferirForma, TEXTOS: TEXTOS };
})();
