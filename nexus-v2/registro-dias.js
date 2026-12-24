/* Regras dos dias registrados, num lugar só.
   O Hoje e a Missão leem daqui para o rastro não divergir:
   os check-ins desta pessoa, os dias feitos, os dias difíceis
   e o que é dia livre. */

(function () {
  function normalizar(checkins) {
    var saida = [];
    checkins.forEach(function (item) {
      if (!item) return;
      var dia = Number(item.day);
      if (!isFinite(dia)) return;
      saida.push({
        day: dia,
        completed: item.completed === true,
        note: typeof item.note === "string" ? item.note : "",
        difficult: item.difficult === true || item.is_difficult === true,
        loggedLate: item.logged_late === true
      });
    });
    return saida;
  }

  function numerosDe(lista) {
    var dias = [];
    if (!Array.isArray(lista)) return dias;
    lista.forEach(function (item) {
      var n = typeof item === "number" ? item : Number(item && item.day);
      if (isFinite(n) && n > 0) dias.push(n);
    });
    return dias;
  }

  /* A regra de quem é o registro está em abas.js, a mesma do Dia 30. */
  function checkinsMeus(progresso) {
    return normalizar(NexusAbas.meusRegistros(progresso));
  }

  /* Sem o campo, devolve null. Não completa com 0. */
  function lerDiasDificeis(sequencia, missao, meus) {
    var veio = false;
    var dias = [];
    if (sequencia && Array.isArray(sequencia.difficult_days)) {
      veio = true;
      dias = numerosDe(sequencia.difficult_days);
    } else if (missao && Array.isArray(missao.difficult_days)) {
      veio = true;
      dias = numerosDe(missao.difficult_days);
    }
    (meus || []).forEach(function (item) {
      if (item.difficult === true) {
        veio = true;
        if (dias.indexOf(item.day) === -1) dias.push(item.day);
      }
    });
    return veio ? dias : null;
  }

  /* Dias registrados depois (Parte 3): só a marca, nunca a hora. */
function diasTardios(meus) {
  var lista = [];
  (meus || []).forEach(function (item) {
    if (item && item.completed === true && item.loggedLate === true && lista.indexOf(item.day) === -1) lista.push(item.day);
  });
  return lista;
}

function diasFeitos(meus, dia, hojeFeito) {
    var lista = [];
    (meus || []).forEach(function (item) {
      if (item.completed === true) lista.push(item.day);
    });
    if (hojeFeito && lista.indexOf(dia) === -1) lista.push(dia);
    return lista;
  }

  /* (dia) => true quando o Dia N é dia livre. Hoje segue o servidor. */
  function livreDe(modelo) {
    var daMissao = NexusDias.verificador(modelo.diasSemana, modelo.semanaDia1);
    return function (dia) {
      if (dia === modelo.dia) return modelo.diaLivre === true;
      return !daMissao(dia);
    };
  }

  /* Rosto do urso no Hoje e na Missão, a mesma regra. Só lê os dados da própria
     pessoa (sequência e check-ins dela), nunca os do par. */
  function dificilOuLimite(m) {
    return !!m && (m.recaidaHoje === true || (Array.isArray(m.dificeis) && m.dificeis.map(Number).indexOf(Number(m.dia)) !== -1));
  }

  /* Dia difícil, «passei do limite», recuperação, ontem sem registro ou a volta. */
  function pedeCuidado(m) {
    if (!m) return false;
    if (m.recuperacao === true || dificilOuLimite(m)) return true;
    return m.missedYesterday === true && (m.hojeFeito === true || m.diaLivre !== true);
  }

  function rostoDoUrso(cuidado, hojeFeito) {
    return cuidado ? "compreensivo" : hojeFeito ? "contente" : "firme";
  }

  /* ---------- Cópias guardadas antes desta correção ----------
     Podiam ter os dias do par como se fossem da pessoa. Cada cópia sem a marca
     «proprios» é conferida uma vez, ao abrir, antes de a tela ler. A dúvida nunca
     apaga em silêncio os dias de quem tem registros. */
  function lerCopia(chave) {
    try {
      var dados = JSON.parse(localStorage.getItem(chave) || "null");
      return dados && typeof dados === "object" ? dados : null;
    } catch (erro) {
      return null;
    }
  }

  function guardarCopia(chave, dados) {
    dados.proprios = true;
    try { localStorage.setItem(chave, JSON.stringify(dados)); } catch (erro) {}
  }

  /* A conta de faltas é do servidor e só da própria pessoa. Se ela diz que todos os
     dias até ontem ficaram sem registro, e a lista guardada diz outra coisa, a
     lista não é dela. */
  function semNenhumRegistro(c) {
    var dia = Number(c.dia);
    if (c.hojeFeito === true || typeof c.missedBefore !== "number" || !isFinite(dia) || dia > Number(c.duracao)) return false;
    var daMissao = NexusDias.verificador(c.diasSemana, c.semanaDia1);
    /* Registro num dia livre não entra na conta do servidor. */
    var ultimo = Math.max.apply(null, [0].concat(numerosDe(c.feitos).filter(function (n) { return n >= dia || daMissao(n); })));
    var todos = 0;
    var depois = 0;
    for (var n = 1; n < dia; n++) {
      if (!daMissao(n)) continue;
      todos++;
      if (n > ultimo) depois++;
    }
    return c.missedBefore >= todos && (ultimo >= dia || c.missedBefore > depois);
  }

  function conferirCopias() {
    var hoje = lerCopia("nexus_v2_hoje");
    if (hoje && hoje.proprios !== true) {
      if (semNenhumRegistro(hoje)) {
        hoje.feitos = [];
        hoje.tardios = [];
        if (Array.isArray(hoje.dificeis)) hoje.dificeis = [];
      }
      guardarCopia("nexus_v2_hoje", hoje);
    }

    /* As linhas das outras missões só usam o dia difícil de hoje: sem o registro
       de hoje, ele não é da pessoa. */
    var varias = lerCopia("nexus_v2_hoje_varias");
    if (varias && varias.proprios !== true && Array.isArray(varias.linhas)) {
      varias.linhas.forEach(function (l) {
        if (!l || l.hojeFeito === true || !Array.isArray(l.dificeis)) return;
        l.dificeis = l.dificeis.filter(function (d) { return Number(d) !== Number(l.dia); });
      });
      guardarCopia("nexus_v2_hoje_varias", varias);
    }

    /* A Missão não guarda a conta de faltas. Prova: o registro de hoje feito, ou a
       cópia do Hoje da mesma missão. Sem prova, no Solo fica como está; com par, os
       dias esperam a internet, com o aviso que a tela já tem. */
    var missao = lerCopia("nexus_v2_missao");
    if (missao && missao.proprios !== true) {
      if (Array.isArray(missao.feitos) && missao.hojeFeito !== true) {
        if (hoje && String(hoje.id) === String(missao.id) && Array.isArray(hoje.feitos)) {
          if (missao.feitos.some(function (d) { return hoje.feitos.indexOf(d) === -1; })) {
            missao.feitos = hoje.feitos;
            missao.dificeis = hoje.dificeis;
            missao.hojeFeito = hoje.feitos.indexOf(missao.dia) !== -1;
          }
        } else if (missao.temPar === true) {
          missao.feitos = null;
          missao.dificeis = null;
        }
      }
      guardarCopia("nexus_v2_missao", missao);
    }
  }

  /* A cópia guardada da missão do outro (Rival antigo) sai do aparelho, para o
     título dele não voltar sem internet. */
  function esquecerDoOutro(lista) {
    if (!Array.isArray(lista) || !NexusAbas.meuId()) return;
    var alheias = lista.filter(function (m) { return m && !NexusAbas.missaoMinha(m); }).map(function (m) { return String(m.id); });
    ["nexus_v2_hoje", "nexus_v2_missao"].forEach(function (chave) {
      var copia = lerCopia(chave);
      if (copia && alheias.indexOf(String(copia.id)) !== -1) {
        try { localStorage.removeItem(chave); } catch (erro) {}
      }
    });
  }

  conferirCopias();

  window.NexusRegistro = {
    dificilOuLimite: dificilOuLimite,
    pedeCuidado: pedeCuidado,
    rostoDoUrso: rostoDoUrso,
    checkinsMeus: checkinsMeus,
    esquecerDoOutro: esquecerDoOutro,
    diasFeitos: diasFeitos,
  diasTardios: diasTardios,
    lerDiasDificeis: lerDiasDificeis,
    livreDe: livreDe
  };
})();
