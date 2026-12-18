/* Diário rápido no check-in (Parte 7 da lista de 13/12).
   - Chips de 1 toque que só preenchem a nota que já existe: nada de dado novo,
     nada no servidor.
   - Sem o consentimento da nota, nenhum chip aparece (nem no DOM).
   - Cada chip é uma LINHA da nota: texto escrito à mão que só contém o chip
     não conta como chip.
   - Tocar no mesmo chip de novo tira a linha dele; outro chip só acrescenta,
     sem apagar o que a pessoa escreveu.
   - Se acrescentar passar de 280, o chip é recusado inteiro (não corta).
   - Frases PROPOSTAS (sem o sim final do dono do projeto). */
var NexusChipsNota = (function () {
  var LIMITE = 280;
  var CHIPS = ["Consegui começar", "Pedi ajuda", "Foi difícil, mas fiz"];
  /* Missão de parar (Parte 5, Clara 18/12): ninguém «começa» a ficar no limite. */
  var CHIPS_PARAR = ["Segurei a vontade", "Pedi ajuda", "Foi difícil, mas fiquei no limite"];

  function conhecido(chip) {
    return CHIPS.indexOf(chip) !== -1 || CHIPS_PARAR.indexOf(chip) !== -1;
  }

  function linhas(texto) {
    return String(texto || "").split("\n");
  }

  function contem(texto, chip) {
    if (!conhecido(chip)) return false;
    return linhas(texto).some(function (linha) { return linha.trim() === chip; });
  }

  function alternar(texto, chip) {
    var atual = String(texto || "");
    if (!conhecido(chip)) return atual;
    var todas = linhas(atual);
    var pos = -1;
    for (var i = 0; i < todas.length; i++) {
      if (todas[i].trim() === chip) { pos = i; break; }
    }
    if (pos !== -1) {
      todas.splice(pos, 1);
      return todas.join("\n").replace(/^\s*\n/, "").replace(/\s+$/, "");
    }
    var base = atual.replace(/\s+$/, "");
    var novo = base ? base + "\n" + chip : chip;
    if (novo.length > LIMITE) return atual;
    return novo;
  }

  return { CHIPS: CHIPS, CHIPS_PARAR: CHIPS_PARAR, LIMITE: LIMITE, contem: contem, alternar: alternar };
})();

if (typeof window !== "undefined") window.NexusChipsNota = NexusChipsNota;
if (typeof module !== "undefined" && module.exports) module.exports = NexusChipsNota;
