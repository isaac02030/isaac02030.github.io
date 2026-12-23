/* Moedas (spec da Clara, 22/12, parte 1). Textos fixos, sem IA. Preços vêm do
   servidor (7, 14 e 21 são hipótese da spec). */
window.NexusMoedas = {
  TEXTOS: {
    voltar: "Voltar",
    titulo: "Moedas",
    linha: "Moedas · {n}",
    saldoUma: "Você tem 1 moeda.",
    saldo: "Você tem {n} moedas.",
    vazio: "Você ainda não tem moedas. A primeira vem no próximo registro.",
    regra: "Cada dia registrado vale 1 moeda, mesmo quando não saiu como o combinado.",
    forma: "A forma muda os dias cumpridos na sua trilha.",
    trocarPor: "Trocar por {n} moedas",
    usar: "Usar",
    emUso: "Em uso",
    falta: "Falta 1 moeda.",
    faltam: "Faltam {n} moedas.",
    confirmar: "Trocar {n} moedas pela forma {forma}?",
    trocar: "Trocar",
    cancelar: "Cancelar",
    ganhou: "Você ganhou 1 moeda.",
    abrindo: "Abrindo as moedas…",
    erroAbrir: "Não deu para abrir agora.",
    tentar: "Tentar de novo",
    erroTrocar: "Não deu para trocar agora. Confira seu saldo e tente de novo.",
    semRede: "Sem internet. Para trocar, conecte e tente de novo.",
    semRedeAbrir: "Sem internet. Conecte para ver suas moedas.",
    /* Frases novas deste PR (para a Clara). */
    gratis: "Grátis",
    trocando: "Trocando…",
    usando: "Mudando…",
    dadosSaldo: "Saldo: {n}",
    dadosForma: "Forma da trilha: {forma}",
    dadosAbrir: "Abrir as moedas"
  },
  /* Nome e preço de referência de cada forma (o preço que vale é o do servidor). */
  FORMAS: [
    { key: "padrao", nome: "Padrão" },
    { key: "bolinha", nome: "Bolinha" },
    { key: "folha", nome: "Folha" },
    { key: "arco", nome: "Arco" }
  ],
  preencher: function (texto, valores) {
    return String(texto).replace(/\{(\w+)\}/g, function (_, k) {
      return valores && valores[k] != null ? String(valores[k]) : "";
    });
  },
  nomeDaForma: function (key) {
    var achada = window.NexusMoedas.FORMAS.filter(function (f) { return f.key === key; })[0];
    return achada ? achada.nome : "";
  },
  textoSaldo: function (n) {
    var M = window.NexusMoedas;
    return n === 1 ? M.TEXTOS.saldoUma : M.preencher(M.TEXTOS.saldo, { n: n });
  },
  textoFalta: function (n) {
    var M = window.NexusMoedas;
    return n === 1 ? M.TEXTOS.falta : M.preencher(M.TEXTOS.faltam, { n: n });
  }
};
