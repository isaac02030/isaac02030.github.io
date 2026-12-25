/* Força do hábito (brio) no Hoje: Parte 4 da lista de 13/12.
   - O brio vem do servidor em GET /api/checkins/:missionId/streak (0 a 100).
     O /checkins/:missionId não devolve brio (só progress, day e local_date).
   - Mostra uma barra fina e a palavra do nível: sem porcentagem, sem vermelho.
   - Só a partir do 7.º registro da própria pessoa naquela missão (decisão do dono
     do projeto, 23/12). Sem saber quantos são, não mostra.
   - Esconde na crise, no dia difícil, na recuperação, com brio ausente ou
     quando a API falhou.
   - A barra não anima (nem para descer): nada de efeito de queda.
   - Frases e nomes dos níveis PROPOSTOS (sem o sim final do dono do projeto). */
var NexusBrio = (function () {
  var TEXTOS = {
    rotulo: "Sua força no hábito",
    explica: "Cresce com os seus registros.",
    niveis: ["Começando", "Pegando o ritmo", "Firme", "Sólido"]
  };

  var MINIMO_DE_REGISTROS = 7;

  function limitar(valor) {
    var n = Number(valor);
    if (!isFinite(n)) return 0;
    return Math.max(0, Math.min(100, Math.round(n)));
  }

  /* Palavra do nível. Sem número: o brio é 0 a 100, em 4 faixas. */
  function nivel(valor) {
    if (typeof valor !== "number" || !isFinite(valor)) return "";
    var n = limitar(valor);
    if (n < 25) return TEXTOS.niveis[0];
    if (n < 50) return TEXTOS.niveis[1];
    if (n < 75) return TEXTOS.niveis[2];
    return TEXTOS.niveis[3];
  }

  /* Só mostra com brio de verdade, fora de crise, dia difícil e recuperação. */
  function deveMostrar(modelo) {
    if (!modelo || typeof modelo.brio !== "number" || !isFinite(modelo.brio)) return false;
    if (typeof modelo.registros !== "number" || !(modelo.registros >= MINIMO_DE_REGISTROS)) return false;
    if (modelo.diaDificil === true) return false;
    if (modelo.recuperacao === true) return false;
    if (modelo.crise === true) return false;
    return true;
  }

  return { TEXTOS: TEXTOS, limitar: limitar, nivel: nivel, deveMostrar: deveMostrar };
})();

if (typeof window !== "undefined") window.NexusBrio = NexusBrio;
if (typeof module !== "undefined" && module.exports) module.exports = NexusBrio;
