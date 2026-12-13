/* Aviso «a dupla acabou» para quem fica no Duo (Parte 3 da lista de 13/12).
   - Só no aparelho: nada vai ao servidor, nada é guardado no servidor.
   - Aparece no Hoje quando a missão guardada era Duo com par (mode parceiro/duo
     E partner_id) e a mesma missão agora vem sem par.
   - Não aparece para quem já viu: o próprio ato de sair, continuar em Solo ou
     bloquear marca a missão como vista na hora (missao.js e conversa.js).
   - Frases PROPOSTAS (ainda sem o sim final do dono do projeto). */
var NexusAvisoDupla = (function () {
  var CHAVE = "nexus_v2_dupla_vista";
  var MAX_VISTAS = 10;

  var TEXTOS = {
    titulo: "A dupla terminou.",
    texto: "Sua missão continua no modo Solo. As notas do Grande Irmão da dupla foram apagadas para os dois.",
    botao: "Entendi"
  };

  /* O que está guardado vale sempre como objeto de ids válidos. Lixo: vazio. */
  function lerVistas(bruto) {
    try {
      var dados = JSON.parse(bruto || "null");
      if (!dados || typeof dados !== "object" || Array.isArray(dados)) return {};
      var saida = {};
      Object.keys(dados).forEach(function (chave) {
        if (/^[0-9]+$/.test(chave) && dados[chave]) saida[chave] = 1;
      });
      return saida;
    } catch (erro) {
      return {};
    }
  }

  function vistasDoAparelho() {
    try {
      return lerVistas(localStorage.getItem(CHAVE));
    } catch (erro) {
      return {};
    }
  }

  /* Guardo só as últimas vistas: a lista não cresce sem fim. */
  function guardarVistas(vistas) {
    try {
      var chaves = Object.keys(vistas || {}).filter(function (chave) { return /^[0-9]+$/.test(chave) && vistas[chave]; }).slice(-MAX_VISTAS);
      var saida = {};
      chaves.forEach(function (chave) { saida[chave] = 1; });
      localStorage.setItem(CHAVE, JSON.stringify(saida));
    } catch (erro) {}
  }

  function vista(id) {
    var n = Number(id);
    if (!(n > 0)) return false;
    return vistasDoAparelho()[String(n)] === 1;
  }

  /* Marca na hora: usado pelo «Entendi» e por quem saiu/continuou Solo/bloqueou. */
  function marcarVista(id) {
    var n = Number(id);
    if (!(n > 0)) return;
    var vistas = vistasDoAparelho();
    vistas[String(n)] = 1;
    guardarVistas(vistas);
  }

  function modoDuo(valor) {
    var modo = String(valor || "").toLowerCase();
    return modo === "parceiro" || modo === "duo";
  }

  /* A decisão, sem tocar no aparelho (o Hoje passa as vistas lidas).
     cache: o que o Hoje guardou antes ({ id, modo, parId });
     missao: a missão agora, do servidor ({ id, mode, partner_id });
     vistas: { "<id>": 1 }. */
  function decidir(cache, missao, vistas) {
    var id = Number(missao && missao.id);
    if (!(id > 0)) return false;
    var guardado = cache || {};
    if (Number(guardado.id) !== id) return false;
    if (!modoDuo(guardado.modo)) return false;
    if (!(Number(guardado.parId) > 0)) return false;
    var parceiroAgora = Number(missao.partner_id) || 0;
    if (parceiroAgora > 0 && (modoDuo(missao.mode) || String(missao.mode || "").toLowerCase() === "rival")) return false;
    var guardadas = vistas || {};
    return guardadas[String(id)] !== 1;
  }

  return {
    CHAVE: CHAVE,
    TEXTOS: TEXTOS,
    lerVistas: lerVistas,
    vistasDoAparelho: vistasDoAparelho,
    vista: vista,
    marcarVista: marcarVista,
    decidir: decidir
  };
})();

if (typeof window !== "undefined") window.NexusAvisoDupla = NexusAvisoDupla;
if (typeof module !== "undefined" && module.exports) module.exports = NexusAvisoDupla;
