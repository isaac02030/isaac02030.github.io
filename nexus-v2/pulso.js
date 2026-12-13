/* Painel do admin «Pulso do Nexus». Só pinta totais depois do 200.
   Não decide admin pelo que está no aparelho. Nada de nome, e-mail ou texto
   da API entra na tela: só números conhecidos, com textContent. */

var TEXTO_SEM_ACESSO = "Sem acesso. Entre com a conta de administrador.";
var TEXTO_SEM_REDE = "Sem internet. Assim que a conexão voltar, tente de novo.";
var TEXTO_FALHA = "Não foi possível abrir agora. Tente de novo.";
var TEXTO_CARREGANDO = "Carregando…";
var TEXTO_SEM_LOGIN = "Ainda não há hora de login gravada.";

function irParaEntrar() {
  location.replace("./" + location.search);
}

function temToken() {
  try {
    return !!localStorage.getItem("nexus_v2_token");
  } catch (erro) {
    return false;
  }
}

function inteiroNaoNegativo(valor) {
  var n = Number(valor);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

function marcoDe(dados, chave) {
  var bloco = dados && dados.milestones && typeof dados.milestones === "object"
    ? dados.milestones[chave]
    : null;
  if (!bloco || typeof bloco !== "object") return { eligible: null, reached: null };
  return {
    eligible: inteiroNaoNegativo(bloco.eligible),
    reached: inteiroNaoNegativo(bloco.reached)
  };
}

function fracao(alcancadas, noTotal) {
  if (alcancadas == null || noTotal == null) return "—";
  return alcancadas + "/" + noTotal;
}

function porcentagem(alcancadas, noTotal) {
  if (noTotal == null || noTotal <= 0 || alcancadas == null) return "—";
  return Math.round((alcancadas / noTotal) * 100) + "%";
}

function preencherMarco(id, alcancadas, noTotal, destaque) {
  var el = document.getElementById(id);
  var frac = el.querySelector(".marco-fracao");
  var pct = el.querySelector(".marco-pct");
  frac.textContent = fracao(alcancadas, noTotal);
  pct.textContent = porcentagem(alcancadas, noTotal);
  frac.classList.toggle("marco-destaque", !!destaque);
  pct.classList.toggle("marco-destaque", !!destaque);
}

function itemFunil(nome, valor, alerta) {
  var li = document.createElement("li");
  if (alerta && valor > 0) li.className = "funil-alerta";
  var rotulo = document.createElement("span");
  rotulo.className = "funil-rotulo";
  rotulo.textContent = nome;
  var num = document.createElement("span");
  num.className = "funil-numero";
  if (alerta && valor > 0) num.classList.add("marco-destaque");
  num.textContent = valor == null ? "—" : String(valor);
  li.append(rotulo, num);
  return li;
}

function linhaTotal(rotulo, valor) {
  var p = document.createElement("p");
  p.className = "total-linha";
  var nome = document.createElement("span");
  nome.textContent = rotulo;
  var num = document.createElement("span");
  num.textContent = valor;
  p.append(nome, num);
  return p;
}

function textoOuTraco(valor, sufixo) {
  if (valor == null) return "—";
  return sufixo ? String(valor) + sufixo : String(valor);
}

function loginAusente(logins) {
  if (!logins || typeof logins !== "object") return true;
  var tracked = inteiroNaoNegativo(logins.tracked);
  var notContinued = inteiroNaoNegativo(logins.not_continued);
  var inicio = logins.tracking_started_at;
  if (inicio == null || inicio === "") return true;
  if (tracked == null || tracked === 0) return true;
  if (notContinued == null) return true;
  return false;
}

function limparPainel() {
  var painel = document.getElementById("painel");
  painel.hidden = true;
  var cabeca = document.getElementById("contas-cabeca");
  cabeca.hidden = true;
  document.getElementById("contas-total").textContent = "";
  document.getElementById("contas-novas").textContent = "";
  document.getElementById("funil").replaceChildren();
  document.getElementById("totais").replaceChildren();
  document.getElementById("login-numero").textContent = "";
  document.getElementById("login-numero").classList.remove("marco-destaque");
  var nota = document.getElementById("login-nota");
  nota.hidden = true;
  nota.textContent = "";
  ["marco-7", "marco-3", "marco-30"].forEach(function (id) {
    var el = document.getElementById(id);
    el.querySelector(".marco-fracao").textContent = "";
    el.querySelector(".marco-pct").textContent = "";
  });
}

function mostrarEstado(mensagem, alerta) {
  limparPainel();
  var estado = document.getElementById("estado");
  estado.hidden = false;
  estado.className = alerta ? "alerta alerta-rede" : "apoio";
  estado.setAttribute("role", alerta ? "alert" : "status");
  estado.setAttribute("aria-live", alerta ? "assertive" : "polite");
  estado.textContent = mensagem;
}

function pintar(dados) {
  var estado = document.getElementById("estado");
  estado.hidden = true;
  estado.textContent = "";
  estado.className = "apoio";
  estado.setAttribute("role", "status");

  var d7 = marcoDe(dados, "day_7");
  var d3 = marcoDe(dados, "day_3");
  var d30 = marcoDe(dados, "day_30");
  preencherMarco("marco-7", d7.reached, d7.eligible, true);
  preencherMarco("marco-3", d3.reached, d3.eligible, false);
  preencherMarco("marco-30", d30.reached, d30.eligible, false);

  var funil = dados && dados.funnel && typeof dados.funnel === "object" ? dados.funnel : {};
  document.getElementById("funil").replaceChildren(
    itemFunil("Sem missão", inteiroNaoNegativo(funil.registered_no_mission), false),
    itemFunil("Esperando par", inteiroNaoNegativo(funil.waiting_match), false),
    itemFunil("Missão ativa sem o 1º check-in", inteiroNaoNegativo(funil.active_no_first_checkin), false),
    itemFunil("Sumidos", inteiroNaoNegativo(funil.inactive_in_cycle), true)
  );

  var logins = dados && dados.logins && typeof dados.logins === "object" ? dados.logins : null;
  var caixaLogin = document.getElementById("login-numero");
  var notaLogin = document.getElementById("login-nota");
  if (loginAusente(logins)) {
    caixaLogin.textContent = "—";
    caixaLogin.classList.remove("marco-destaque");
    notaLogin.hidden = false;
    notaLogin.textContent = TEXTO_SEM_LOGIN;
  } else {
    caixaLogin.textContent = String(logins.not_continued);
    caixaLogin.classList.toggle("marco-destaque", logins.not_continued > 0);
    notaLogin.hidden = true;
    notaLogin.textContent = "";
  }

  var sumario = dados && dados.summary && typeof dados.summary === "object" ? dados.summary : {};
  document.getElementById("contas-total").textContent = textoOuTraco(inteiroNaoNegativo(sumario.total_users));
  document.getElementById("contas-novas").textContent = textoOuTraco(inteiroNaoNegativo(sumario.new_users_7d));
  document.getElementById("contas-cabeca").hidden = false;
  document.getElementById("totais").replaceChildren(
    linhaTotal("Missões ativas", textoOuTraco(inteiroNaoNegativo(sumario.active_missions))),
    linhaTotal("Missões em espera", textoOuTraco(inteiroNaoNegativo(sumario.waiting_missions))),
    linhaTotal("Missões concluídas", textoOuTraco(inteiroNaoNegativo(sumario.completed_missions))),
    linhaTotal("Check-ins hoje", textoOuTraco(inteiroNaoNegativo(sumario.checked_today))),
    linhaTotal("Dia seguinte", textoOuTraco(inteiroNaoNegativo(sumario.returned_next_day_rate), "%"))
  );

  document.getElementById("painel").hidden = false;
}

async function carregar() {
  if (!temToken()) {
    irParaEntrar();
    return;
  }
  mostrarEstado(TEXTO_CARREGANDO, false);
  var resultado;
  try {
    resultado = await NexusApi.pulso();
  } catch (erro) {
    mostrarEstado(TEXTO_FALHA, true);
    return;
  }
  if (resultado.sessaoEncerrada) {
    limparPainel();
    document.getElementById("estado").hidden = true;
    document.getElementById("estado").textContent = "";
    return;
  }
  if (resultado.status === 401) {
    irParaEntrar();
    return;
  }
  if (resultado.status === 403) {
    mostrarEstado(TEXTO_SEM_ACESSO, true);
    return;
  }
  if (resultado.semRede || resultado.status === 0) {
    mostrarEstado(TEXTO_SEM_REDE, true);
    return;
  }
  if (!resultado.ok) {
    mostrarEstado(TEXTO_FALHA, true);
    return;
  }
  pintar(resultado.dados);
  carregarFeedback();
}

/* Opiniões (Parte 8): só o admin chega aqui; sem e-mail na tela, id curto,
   data, tipo e texto por textContent. */
var NOMES_TIPO = { sugestao: "Sugestão", problema: "Problema", elogio: "Elogio" };

async function carregarFeedback() {
  var lista = document.getElementById("lista-feedback");
  if (!lista) return;
  var dica = document.getElementById("feedback-dica");
  var resultado = await NexusApi.feedbackAdmin();
  lista.replaceChildren();
  if (!resultado.ok || !resultado.dados || !Array.isArray(resultado.dados.feedback)) {
    dica.hidden = false;
    dica.textContent = resultado.semRede ? TEXTO_SEM_REDE : "Não foi possível abrir as opiniões agora.";
    return;
  }
  dica.hidden = true;
  resultado.dados.feedback.forEach(function (item) {
    var li = document.createElement("li");
    li.className = "item-feedback";
    var meta = document.createElement("p");
    meta.className = "item-feedback-meta";
    var quando = item.created_at ? new Date(item.created_at).toLocaleDateString("pt-BR") : "";
    meta.textContent = "#" + String(item.id).slice(0, 6) + (quando ? " · " + quando : "") + (item.kind ? " · " + (NOMES_TIPO[item.kind] || item.kind) : "");
    var texto = document.createElement("p");
    texto.className = "item-feedback-texto";
    texto.textContent = typeof item.texto === "string" ? item.texto : "";
    var erroItem = document.createElement("p");
    erroItem.className = "item-feedback-erro";
    erroItem.setAttribute("role", "alert");
    erroItem.hidden = true;
    var apagar = document.createElement("button");
    apagar.type = "button";
    apagar.className = "btn btn-texto";
    apagar.textContent = "Apagar";
    var armado = false;
    apagar.addEventListener("click", async function () {
      /* Dois toques: «Apagar» -> «Confirmar?». Erro aparece na hora, sem fingir. */
      if (!armado) {
        armado = true;
        apagar.textContent = "Confirmar?";
        return;
      }
      apagar.disabled = true;
      var r = await NexusApi.apagarFeedback(item.id);
      if (r.ok) {
        li.remove();
        return;
      }
      apagar.disabled = false;
      armado = false;
      apagar.textContent = "Apagar";
      erroItem.hidden = false;
      erroItem.textContent = r.semRede ? TEXTO_SEM_REDE : "Não foi possível apagar agora. Tente de novo.";
    });
    li.appendChild(meta);
    li.appendChild(texto);
    li.appendChild(erroItem);
    li.appendChild(apagar);
    lista.appendChild(li);
  });
}

carregar();
