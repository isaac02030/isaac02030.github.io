/* Parte 10 (13/12): o horário do lembrete em dois selects.
   1. Hora 00–23 e minutos 00/15/30/45; valor enviado sempre «HH:MM».
   2. Formato inválido («8:00», «20:00xyz», «25:00») não entra: null.
   3. Minuto salvo fora da lista vira opção (não perde o valor).
   4. Casos negados por mutantes.
   Rode na raiz do repositório: node nexus-v2/dev/checar-horario-selects.js */

var fs = require("fs");
var path = require("path");
var vm = require("vm");

var raiz = path.join(__dirname, "..");
var falhas = [];

function ler(nome) {
  return fs.readFileSync(path.join(raiz, nome), "utf8").replace(/\r\n/g, "\n");
}

/* ---------- Estrutura ---------- */
var htmlOnb = ler("onboarding.html");
var htmlAju = ler("ajustes.html");
var js = ler("horario.js");
var sw = ler("sw.js");

[["onboarding.html", htmlOnb], ["ajustes.html", htmlAju]].forEach(function (par) {
  var nome = par[0];
  var html = par[1];
  if (!/id="horario-hora"/.test(html)) falhas.push(nome + ": falta o select da hora");
  if (!/id="horario-minuto"/.test(html)) falhas.push(nome + ": falta o select dos minutos");
  if (!/id="horario" name="reminder_time" type="hidden"/.test(html)) falhas.push(nome + ": falta o valor escondido HH:MM");
  if (/type="time"/.test(html)) falhas.push(nome + ": o relógio nativo mostraria AM/PM");
  ["00", "23"].forEach(function (v) {
    if (html.indexOf('value="' + v + '"') === -1) falhas.push(nome + ": falta a hora " + v);
  });
  ["15", "30", "45"].forEach(function (v) {
    if (html.indexOf('<option value="' + v + '">' + v + "</option>") === -1) falhas.push(nome + ": falta o minuto " + v);
  });
});
if (sw.indexOf('"./horario.js"') === -1) falhas.push("o cache não guarda horario.js");
if (ler("onboarding.html").indexOf('<script src="horario.js"></script>') === -1) falhas.push("onboarding.html não carrega horario.js");
if (ler("ajustes.html").indexOf('<script src="horario.js"></script>') === -1) falhas.push("ajustes.html não carrega horario.js");
if (ler("onboarding.js").indexOf("NexusHorario.ler(document)") === -1) falhas.push("onboarding.js não lê os selects");
if (ler("ajustes.js").indexOf("NexusHorario.ler(document)") === -1) falhas.push("ajustes.js não lê os selects");

/* ---------- Casos ---------- */
function montar(fonte) {
  var ctx = { document: { getElementById: function () { return null; } }, Array: Array, String: String };
  vm.createContext(ctx);
  vm.runInContext(fonte, ctx);
  return ctx.NexusHorario;
}

function opcao(valor) {
  return { value: valor, textContent: valor };
}

/* DOM falso mínimo para montar/ler. */
function falsoDoc(opcoesMinuto) {
  var els = {};
  var criar = function (id, extra) {
    els[id] = Object.assign({ id: id, value: "", options: [], appendChild: function (o) { this.options.push(o); } }, extra || {});
    return els[id];
  };
  criar("horario-hora");
  criar("horario-minuto", { options: (opcoesMinuto || ["00", "15", "30", "45"]).map(opcao) });
  criar("horario");
  return {
    getElementById: function (id) { return els[id] || null; },
    createElement: function () { return { value: "", textContent: "" }; },
    els: els
  };
}

function casos(fonte) {
  var erros = [];
  var H = montar(fonte);
  if (!H) return ["o módulo não definiu NexusHorario"];

  [["20:00", "20", "00"], ["08:30", "08", "30"], ["23:45", "23", "45"], ["00:15", "00", "15"]].forEach(function (t) {
    var p = H.emPartes(t[0]);
    if (!p || p.hora !== t[1] || p.minuto !== t[2]) erros.push("partes de " + t[0]);
  });
  ["8:00", "20:00xyz", "25:00", "20:60", "", null, "2000"].forEach(function (v) {
    if (H.emPartes(v) !== null) erros.push("deveria recusar: " + String(v));
  });

  var doc = falsoDoc();
  H.montar(doc, "09:30");
  if (doc.els["horario-hora"].value !== "09" || doc.els["horario-minuto"].value !== "30" || doc.els["horario"].value !== "09:30") erros.push("montar 09:30");
  H.montar(doc, "lixo");
  if (doc.els["horario"].value !== "20:00") erros.push("valor inválido sincroniza o escondido com o que aparece");

  var doc2 = falsoDoc();
  H.montar(doc2, "10:07");
  if (!doc2.els["horario-minuto"].options.some(function (o) { return o.value === "07"; })) erros.push("minuto fora da lista vira opção");
  if (doc2.els["horario-minuto"].value !== "07") erros.push("minuto fora da lista mantém o valor");

  doc2.els["horario-hora"].value = "22";
  doc2.els["horario-minuto"].value = "15";
  if (H.ler(doc2) !== "22:15") erros.push("ler devolve HH:MM");
  return erros;
}

casos(js).forEach(function (e) { falhas.push(e); });

/* ---------- Mutantes (caso negado) ---------- */
var mutantes = [
  ["aceita formato solto", js.replace("/^([01]\\d|2[0-3]):([0-5]\\d)$/", "/^(\\d{1,2}):(\\d{2})/")],
  ["perde minuto fora da lista", js.replace("    if (!existe) {\n      var opcao = doc.createElement(\"option\");\n      opcao.value = partes.minuto;\n      opcao.textContent = partes.minuto;\n      minuto.appendChild(opcao);\n    }\n", "")],
  ["não atualiza o escondido ao montar", js.replace("    minuto.value = partes.minuto;\n    escondido.value = partes.hora + \":\" + partes.minuto;", "    minuto.value = partes.minuto;")],
  ["escondido vazio com 20:00 na tela", js.replace("      escondido.value = padrao.hora + \":\" + padrao.minuto;\n", "")],
  ["ler não junta", js.replace("    escondido.value = hora.value + \":\" + minuto.value;\n    return escondido.value;", "    return \"\";")]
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
console.log("ok: horário em dois selects, HH:MM de verdade, minuto salvo mantido, com mutantes");
