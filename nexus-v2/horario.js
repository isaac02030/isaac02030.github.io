/* Horário do lembrete em dois selects (hora 00–23, minutos 00/15/30/45).
   Parte 10 (Clara, 13/12): o campo de texto perdia «8:00» em silêncio e o
   relógio nativo mostrava «08:00 PM» conforme o idioma do aparelho.
   O valor enviado continua «HH:MM» no input escondido #horario.
   Minuto salvo fora da lista: fica como opção, sem perder o valor. */
var NexusHorario = (function () {
  var HORA_PADRAO = "20:00";

  /* "HH:MM" válido ou null. Aceita só o formato certinho (sem "8:00" nem
     "20:00xyz"). */
  function emPartes(valor) {
    var achado = typeof valor === "string" ? valor.match(/^([01]\d|2[0-3]):([0-5]\d)$/) : null;
    return achado ? { hora: achado[1], minuto: achado[2] } : null;
  }

  function montar(doc, valor) {
    var hora = doc.getElementById("horario-hora");
    var minuto = doc.getElementById("horario-minuto");
    var escondido = doc.getElementById("horario");
    if (!hora || !minuto || !escondido) return;
    var partes = emPartes(valor);
    if (!partes) {
      var padrao = emPartes(HORA_PADRAO);
      hora.value = padrao.hora;
      minuto.value = padrao.minuto;
      /* O escondido acompanha o que aparece: nunca fica vazio com 20:00 na tela. */
      escondido.value = padrao.hora + ":" + padrao.minuto;
      return;
    }
    hora.value = partes.hora;
    var existe = Array.prototype.some.call(minuto.options, function (o) { return o.value === partes.minuto; });
    if (!existe) {
      var opcao = doc.createElement("option");
      opcao.value = partes.minuto;
      opcao.textContent = partes.minuto;
      minuto.appendChild(opcao);
    }
    minuto.value = partes.minuto;
    escondido.value = partes.hora + ":" + partes.minuto;
  }

  function ler(doc) {
    var hora = doc.getElementById("horario-hora");
    var minuto = doc.getElementById("horario-minuto");
    var escondido = doc.getElementById("horario");
    if (!hora || !minuto || !escondido) return "";
    escondido.value = hora.value + ":" + minuto.value;
    return escondido.value;
  }

  return { HORA_PADRAO: HORA_PADRAO, emPartes: emPartes, montar: montar, ler: ler };
})();

if (typeof window !== "undefined") window.NexusHorario = NexusHorario;
if (typeof module !== "undefined" && module.exports) module.exports = NexusHorario;
