/* Lembrete de recomeço no Hoje (Parte 6 da lista de 13/12).
   - Sem push novo e sem servidor: usa recovery_needed/missed_days do /streak,
     que o Hoje já pede.
   - Some ao registrar, no fim da missão, em dia livre, no dia difícil, na
     recuperação (a tela de falha já existe) e na crise (CSS).
   - Não aparece se a API falhar (sem modelo).
   - Frases PROPOSTAS (sem o sim final do dono do projeto). */
var NexusRecomeco = (function () {
  var TEXTOS = {
    titulo: "Recomeçar também conta.",
    texto: "Um dia sem registro não apaga o que você já fez.",
    botao: "Registrar o dia"
  };

  function deveMostrar(modelo) {
    if (!modelo) return false;
    if (modelo.hojeFeito === true) return false;
    if (modelo.diaLivre === true) return false;
    if (modelo.cicloEncerrado === true) return false;
    if (modelo.diaDificil === true) return false;
    /* O Hoje já leva para a tela de recuperação: sem linha junto. */
    if (modelo.recuperacao === true) return false;
    var faltas = typeof modelo.missedBefore === "number" && isFinite(modelo.missedBefore) ? modelo.missedBefore : 0;
    return faltas >= 1;
  }

  return { TEXTOS: TEXTOS, deveMostrar: deveMostrar };
})();

if (typeof window !== "undefined") window.NexusRecomeco = NexusRecomeco;
if (typeof module !== "undefined" && module.exports) module.exports = NexusRecomeco;
