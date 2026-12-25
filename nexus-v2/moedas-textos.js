/* Cantinho do urso (spec da Clara, 23/12; antes «Moedas»). Textos fixos, sem IA.
   Preços vêm do servidor. */
window.NexusMoedas = {
  TEXTOS: {
    voltar: "Voltar",
    titulo: "Cantinho do urso",
    linhaUma: "Cantinho do urso · 1 moeda",
    linha: "Cantinho do urso · {n} moedas",
    saldoUma: "Você tem 1 moeda.",
    saldo: "Você tem {n} moedas.",
    vazio: "Você ainda não tem moedas. A primeira vem no próximo registro.",
    regra: "Cada dia registrado vale 1 moeda, mesmo quando não saiu como o combinado.",
    gratisMudar: "Colocar e tirar é grátis.",
    noUrso: "No urso",
    noChao: "No chão",
    formaDosDias: "Forma dos dias",
    forma: "A forma muda os quadradinhos dos dias que você cumpriu.",
    preco: "{n} moedas",
    precoUma: "1 moeda",
    gratis: "Grátis",
    experimentar: "Experimentar",
    colocar: "Colocar",
    tirar: "Tirar",
    usar: "Usar",
    emUso: "Em uso",
    provando: "Só uma prova: {item}. Nada foi trocado.",
    trocarPor: "Trocar por {n} moedas",
    trocarPorUma: "Trocar por 1 moeda",
    parar: "Parar",
    falta: "Falta 1 moeda.",
    faltam: "Faltam {n} moedas.",
    confirmar: "Trocar {n} moedas {por}?",
    confirmarUma: "Trocar 1 moeda {por}?",
    trocar: "Trocar",
    cancelar: "Cancelar",
    trocando: "Trocando…",
    usando: "Mudando…",
    trocadoSemColocar: "Trocado. Não deu para colocar agora.",
    chaoCheio: "Os dois lugares do chão estão ocupados. Tire um para colocar este.",
    lugarCheio: "Tire o que está aí para colocar este.",
    abrindo: "Abrindo o cantinho…",
    erroAbrir: "Não deu para abrir agora.",
    tentar: "Tentar de novo",
    erroTrocar: "Não deu para trocar agora. Confira seu saldo e tente de novo.",
    semRede: "Sem internet. Para mudar o cantinho, conecte e tente de novo.",
    indisponivel: "Isso ainda não está disponível. Suas moedas estão guardadas.",
    /* Ajustes › Meus dados (frases novas, para a Clara). */
    dadosTitulo: "Moedas e Cantinho",
    dadosSaldo: "Saldo: {n}",
    dadosForma: "Forma da trilha: {forma}",
    dadosItens: "Itens guardados: {itens}",
    dadosSemItens: "Itens guardados: nenhum",
    dadosEmUso: "Em uso no Cantinho: {itens}",
    dadosTrocas: "Suas trocas",
    dadosTroca: "{item}, {preco}, em {data}",
    /* Um dia por linha: «22/12/2026, 1 moeda, guardado em 22/12/2026, 21:04». */
    dadosDias: "Registros que valeram moeda ({n})",
    dadosDia: "{dia}, {preco}, guardado em {data}",
    dadosHora: "Horas de Lisboa.",
    dadosAbrir: "Abrir o Cantinho"
  },
  /* O que o site sabe desenhar. O preço, a ordem e o que é da pessoa vêm do
     servidor; o que não está aqui não aparece. */
  FORMAS: [
    { key: "padrao", nome: "Padrão" },
    { key: "bolinha", nome: "Bolinha" },
    { key: "folha", nome: "Folha" },
    { key: "arco", nome: "Arco" },
    { key: "costura", nome: "Costura" }
  ],
  ITENS: [
    { key: "gorro", nome: "Gorro", por: "pelo gorro", lugar: "cabeca" },
    { key: "cachecol", nome: "Cachecol", por: "pelo cachecol", lugar: "pescoco" },
    { key: "caneca", nome: "Caneca", por: "pela caneca", lugar: "chao" },
    { key: "vaso", nome: "Planta", por: "pela planta", lugar: "chao" }
  ],
  preencher: function (texto, valores) {
    return String(texto).replace(/\{(\w+)\}/g, function (_, k) {
      return valores && valores[k] != null ? String(valores[k]) : "";
    });
  },
  achar: function (lista, key) {
    return lista.filter(function (x) { return x.key === key; })[0] || null;
  },
  nomeDaForma: function (key) {
    var achada = window.NexusMoedas.achar(window.NexusMoedas.FORMAS, key);
    return achada ? achada.nome : "";
  },
  /* «um», «um e dois», «um, dois e três». */
  juntar: function (nomes) {
    return nomes.length < 2 ? nomes.join("") : nomes.slice(0, -1).join(", ") + " e " + nomes[nomes.length - 1];
  },
  /* Os itens da lista, na ordem do corpo para o chão, em minúsculas. */
  nomesDosItens: function (keys) {
    return window.NexusMoedas.ITENS.filter(function (i) { return keys.indexOf(i.key) !== -1; }).map(function (i) { return i.nome.toLowerCase(); });
  },
  plural: function (n, uma, varias) {
    var M = window.NexusMoedas;
    return n === 1 ? M.TEXTOS[uma] : M.preencher(M.TEXTOS[varias], { n: n });
  },
  textoLinha: function (n) { return window.NexusMoedas.plural(n, "linhaUma", "linha"); },
  textoSaldo: function (n) { return window.NexusMoedas.plural(n, "saldoUma", "saldo"); },
  textoPreco: function (n) { return window.NexusMoedas.plural(n, "precoUma", "preco"); },
  textoFalta: function (n) { return window.NexusMoedas.plural(n, "falta", "faltam"); }
};
