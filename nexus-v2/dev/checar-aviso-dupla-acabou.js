/* Parte 3 (13/12): o aviso «a dupla acabou» para quem fica no Duo.
   1. Estrutura: a faixa existe no Hoje com role=status, sem vermelho, botão de
      44 px e o texto sempre por textContent.
   2. A decisão: só quando a missão guardada era Duo com par (mode + partner_id)
      e agora vem sem par; missão nova, cache vazio, Rival, ainda Duo ou já
      vista: nada aparece.
   3. Marcar como vista: guardado no aparelho, com limite e lixo seguro.
   4. Casos negados por mutantes: cada regra removida tem de reprovar.
   Rode na raiz do repositório: node nexus-v2/dev/checar-aviso-dupla-acabou.js */

var fs = require("fs");
var path = require("path");
var vm = require("vm");

var raiz = path.join(__dirname, "..");
var falhas = [];

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}
function quer(condicao, mensagem) {
  if (!condicao) falhas.push(mensagem);
}
function semComentarios(t) {
  return t.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
}

/* ---------- Estrutura ---------- */
var html = ler("hoje.html");
var js = ler("aviso-dupla.js");
var hojeJs = ler("hoje.js");
var css = ler("hoje.css");
var sw = ler("sw.js");

quer(/id="aviso-dupla-fim"[^>]*role="status"/.test(html), "a faixa do aviso precisa de role=status");
quer(/id="aviso-dupla-fim"[^>]*aria-live="polite"/.test(html), "a faixa do aviso precisa de aria-live=polite");
quer(/id="btn-entendi-dupla"[^>]*class="btn btn-secundario"|class="btn btn-secundario"[^>]*id="btn-entendi-dupla"/.test(html), "o «Entendi» é um botão da base (44 px)");
var secao = html.slice(html.indexOf('id="aviso-dupla-fim"'), html.indexOf("</div>", html.indexOf('id="aviso-dupla-fim"')));
quer(!/alerta-(falha|erro)|btn-primario|btn-luz/.test(semComentarios(secao)), "a faixa é calma: sem vermelho e sem luz");
quer(!/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(js)), "aviso-dupla.js: texto só por textContent");
quer(!/innerHTML|outerHTML|insertAdjacentHTML/.test(semComentarios(hojeJs)), "hoje.js: texto só por textContent");
quer(!/--danger/.test(css.slice(css.indexOf(".aviso-dupla"))), "o estilo do aviso não usa a cor de erro");
["hoje.html", "missao.html", "conversa.html"].forEach(function (pagina) {
  quer(ler(pagina).indexOf('<script src="aviso-dupla.js"></script>') !== -1, pagina + " não carrega aviso-dupla.js");
});
quer(sw.indexOf('"./aviso-dupla.js"') !== -1, "o cache do service worker não guarda aviso-dupla.js");
quer(sw.indexOf('CACHE = "nexus-v2-v123"') !== -1, "o cache não está em nexus-v2-v123");
quer(js.indexOf("PROPOSTAS") !== -1, "as frases têm de estar marcadas como propostas");
["A dupla terminou.", "Sua missão continua no modo Solo. As notas do Grande Irmão da dupla foram apagadas para os dois.", "Entendi"].forEach(function (frase) {
  quer(js.indexOf('"' + frase + '"') !== -1, "falta a frase proposta: " + frase);
});
quer(/marcarVista\(modelo\.id\)/.test(missaoJs()), "missao.js não marca como vista ao sair");
quer(/marcarVista\(missaoId\)/.test(ler("conversa.js")), "conversa.js não marca como vista ao bloquear");
quer(/esconderAvisoDupla\(\);\s*NexusAbas\.focar\(document\.getElementById\("titulo-hoje"\)\);/.test(hojeJs), "depois do «Entendi» o foco vai para o título do Hoje");

function missaoJs() {
  return ler("missao.js");
}

/* ---------- Casos ---------- */
function montar(fonte, guardado) {
  var armazem = Object.assign({}, guardado || {});
  var ctx = {
    localStorage: {
      getItem: function (chave) { return Object.prototype.hasOwnProperty.call(armazem, chave) ? armazem[chave] : null; },
      setItem: function (chave, valor) { armazem[chave] = String(valor); }
    },
    JSON: JSON,
    Object: Object,
    Array: Array,
    String: String,
    Number: Number,
    RegExp: RegExp
  };
  vm.createContext(ctx);
  vm.runInContext(fonte, ctx);
  return { A: ctx.NexusAvisoDupla, armazem: armazem };
}

function casos(fonte) {
  var erros = [];
  var t = montar(fonte);
  var A = t.A;
  if (!A) return ["o módulo não definiu NexusAvisoDupla"];
  var solo = { id: 7, mode: "solo", partner_id: null };
  var duo = { id: 7, mode: "parceiro", partner_id: 3 };
  var rival = { id: 7, mode: "rival", partner_id: 3 };
  var cacheDuo = { id: 7, modo: "parceiro", parId: 3 };

  if (!A.decidir(cacheDuo, solo, {})) erros.push("mostra: era Duo com par e agora vem sem par");
  if (A.decidir(cacheDuo, duo, {})) erros.push("nega: continua Duo com par");
  if (A.decidir(cacheDuo, rival, {})) erros.push("nega: agora é Rival com par");
  if (A.decidir({ id: 7, modo: "solo", parId: null }, solo, {})) erros.push("nega: a missão guardada não era Duo");
  if (A.decidir({ id: 7, modo: "rival", parId: 3 }, solo, {})) erros.push("nega: o modo guardado era Rival");
  if (A.decidir({ id: 7, modo: "parceiro" }, solo, {})) erros.push("nega: sem partner_id guardado");
  if (A.decidir({ id: 9, modo: "parceiro", parId: 3 }, solo, {})) erros.push("nega: missão diferente");
  if (A.decidir(null, solo, {})) erros.push("nega: cache vazio");
  if (A.decidir(cacheDuo, solo, { 7: 1 })) erros.push("nega: já vista");

  A.marcarVista(7);
  if (!A.vista(7)) erros.push("marcar: o id fica guardado no aparelho");
  if (A.decidir(cacheDuo, solo, A.vistasDoAparelho())) erros.push("marcar: depois de vista não aparece");

  var lixo = montar(fonte, { nexus_v2_dupla_vista: "{nao é json" });
  if (Object.keys(lixo.A.lerVistas("{nao é json")).length !== 0) erros.push("lixo no aparelho não vira aviso");

  var muitas = montar(fonte);
  for (var i = 1; i <= 15; i++) muitas.A.marcarVista(i);
  var guardadas = Object.keys(JSON.parse(muitas.armazem.nexus_v2_dupla_vista || "{}"));
  if (guardadas.length > 10) erros.push("a lista de vistas não pode crescer sem fim");
  if (!muitas.A.vista(15)) erros.push("a mais recente fica guardada");

  var antes = Object.keys(t.armazem).join(",");
  A.marcarVista("x");
  A.marcarVista(0);
  if (Object.keys(t.armazem).join(",") !== antes) erros.push("id inválido não guarda nada");
  return erros;
}

casos(js).forEach(function (e) { falhas.push(e); });

/* ---------- Mutantes (caso negado) ---------- */
var mutantes = [
  ["não olha o modo guardado", js.replace("    if (!modoDuo(guardado.modo)) return false;\n", "")],
  ["não olha o partner_id guardado", js.replace("    if (!(Number(guardado.parId) > 0)) return false;\n", "")],
  ["não olha a missão certa", js.replace("    if (Number(guardado.id) !== id) return false;\n", "")],
  ["avisa mesmo com par ativo", js.replace("    if (parceiroAgora > 0 && (modoDuo(missao.mode) || String(missao.mode || \"\").toLowerCase() === \"rival\")) return false;\n", "")],
  ["avisa de novo depois de vista", js.replace("    return guardadas[String(id)] !== 1;\n", "    return true;\n")],
  ["marcar não guarda", js.replace("    guardarVistas(vistas);\n", "")]
];
mutantes.forEach(function (m) {
  if (m[1] === js) falhas.push("caso negado não mudou nada (ajuste a checagem): " + m[0]);
  else {
    var r;
    try { r = casos(m[1]); } catch (e) { r = ["rebentou: " + e.message]; }
    if (!r.length) falhas.push("caso negado não reprovou: " + m[0]);
  }
});

if (falhas.length) {
  console.error("FALHOU:\n- " + falhas.join("\n- "));
  process.exit(1);
}
console.log("ok: aviso «a dupla acabou» calmo, só no aparelho, uma vez, com casos negados e mutantes");
