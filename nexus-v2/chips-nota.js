/* Diário rápido no check-in (Parte 7 da lista de 13/12).
   - Chips de 1 toque que só preenchem a nota que já existe: nada de dado novo,
     nada no servidor.
   - Sem o consentimento da nota, nenhum chip aparece (nem no DOM).
   - Tocar no mesmo chip de novo tira o texto que ele colocou; outro chip só
     acrescenta, sem apagar o que a pessoa escreveu.
   - Frases PROPOSTAS (sem o sim final do dono do projeto). */
var NexusChipsNota = (function () {
  var LIMITE = 280;
  var CHIPS = ["Consegui começar", "Pedi ajuda", "Foi difícil, mas fiz"];

  function contem(texto, chip) {
    return String(texto || "").indexOf(chip) !== -1;
  }

  function alternar(texto, chip) {
    var atual = String(texto || "");
    if (CHIPS.indexOf(chip) === -1) return atual;
    var pos = atual.indexOf(chip);
    if (pos === -1) {
      var base = atual.replace(/\s+$/, "");
      var novo = base ? base + " " + chip : chip;
      return novo.length > LIMITE ? novo.slice(0, LIMITE) : novo;
    }
    var antes = atual.slice(0, pos).replace(/\s+$/, "");
    var depois = atual.slice(pos + chip.length).replace(/^\s+/, "");
    return (antes + (depois ? (antes ? " " : "") + depois : "")).trim();
  }

  return { CHIPS: CHIPS, LIMITE: LIMITE, contem: contem, alternar: alternar };
})();

if (typeof window !== "undefined") window.NexusChipsNota = NexusChipsNota;
if (typeof module !== "undefined" && module.exports) module.exports = NexusChipsNota;
