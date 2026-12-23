/* Nova senha pelo link do e-mail (PR 96 do servidor; spec da Clara, seção 4).
   - O token saiu da barra no começo do <head> e fica só na memória desta página.
   - Vai ao servidor só no CORPO do pedido, sem o cartão da sessão.
   - Depois do 200: as sessões antigas acabaram (no servidor) e a deste
     aparelho é apagada aqui; a pessoa entra com a senha nova. */
(function () {
  var SE = window.NexusSenhaEmail;
  var T = SE.TEXTOS;
  var token = typeof window.nexusLerTokenNovaSenha === "function" ? window.nexusLerTokenNovaSenha() : "";
  if (!SE.tokenValido(token)) token = "";
  var enviando = false;

  function hostDeDesenvolvimento() {
    var host = location.hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "::1";
  }

  function parametro(nome) {
    try { return new URLSearchParams(location.search).get(nome) || ""; } catch (erro) { return ""; }
  }

  function busca() {
    var saida = new URLSearchParams();
    var tema = parametro("tema");
    if (tema === "claro" || tema === "escuro" || tema === "sistema") saida.set("tema", tema);
    if (hostDeDesenvolvimento()) {
      ["cenario", "rede"].forEach(function (nome) { if (parametro(nome)) saida.set(nome, parametro(nome)); });
    }
    var texto = saida.toString();
    return texto ? "?" + texto : "";
  }

  function semRedeAgora() {
    var rede = hostDeDesenvolvimento() ? parametro("rede") : "";
    return rede === "off" || navigator.onLine === false;
  }

  function mostrarVista(qual) {
    ["form", "feito", "link"].forEach(function (nome) {
      document.getElementById("vista-" + nome).hidden = nome !== qual;
    });
    document.getElementById("titulo").focus();
  }

  function aviso(tipo, texto) {
    var el = document.getElementById("alerta-nova");
    if (!texto) {
      el.hidden = true;
      el.replaceChildren();
      return;
    }
    var p = document.createElement("p");
    p.textContent = texto;
    el.className = "alerta alerta-" + tipo;
    el.replaceChildren(p);
    el.hidden = false;
  }

  function erroCampo(campo, texto) {
    var el = document.getElementById(campo.id + "-erro");
    el.textContent = texto;
    el.hidden = !texto;
    if (texto) campo.setAttribute("aria-invalid", "true");
    else campo.removeAttribute("aria-invalid");
  }

  function limparCampos() {
    ["nova-senha", "nova-confirma"].forEach(function (id) {
      var campo = document.getElementById(id);
      campo.value = "";
      campo.type = "password";
      erroCampo(campo, "");
    });
    document.querySelectorAll("#form-nova [aria-pressed]").forEach(function (b) {
      b.setAttribute("aria-pressed", "false");
      b.textContent = T.mostrarSenha;
    });
  }

  function ligarOlho(botao, campo) {
    botao.addEventListener("click", function () {
      var mostrar = campo.type === "password";
      campo.type = mostrar ? "text" : "password";
      botao.setAttribute("aria-pressed", mostrar ? "true" : "false");
      botao.textContent = mostrar ? "Ocultar senha" : T.mostrarSenha;
    });
  }

  function definirEnviando(ligado) {
    var botao = document.getElementById("btn-salvar");
    enviando = ligado;
    botao.disabled = ligado;
    botao.setAttribute("aria-busy", ligado ? "true" : "false");
    botao.querySelector(".btn-rotulo").textContent = ligado ? T.salvando : T.salvarNovaSenha;
    botao.querySelector(".spinner").hidden = !ligado;
  }

  var LIMITE_SAIR_MS = 5000;

  function temSessao() {
    try {
      return !!localStorage.getItem("nexus_v2_token");
    } catch (erro) {
      return false;
    }
  }

  function linkMorto() {
    token = "";
    limparCampos();
    mostrarVista("link");
  }

  async function salvar(evento) {
    evento.preventDefault();
    if (enviando) return;
    var senha = document.getElementById("nova-senha");
    var confirma = document.getElementById("nova-confirma");
    erroCampo(senha, "");
    erroCampo(confirma, "");
    aviso("", "");
    if (!token) return linkMorto();
    /* As mesmas frases do servidor, antes de gastar um pedido. */
    if (senha.value.length < 6) {
      erroCampo(senha, T.senhaCurta);
      senha.focus();
      return;
    }
    if (senha.value.length > 200) {
      erroCampo(senha, T.senhaLonga);
      senha.focus();
      return;
    }
    if (confirma.value !== senha.value) {
      erroCampo(confirma, T.senhasDiferentes);
      confirma.focus();
      return;
    }
    if (semRedeAgora()) {
      aviso("rede", T.semRedeTrocar);
      return;
    }
    definirEnviando(true);
    var r;
    try {
      r = await NexusApi.novaSenhaPorEmail(token, senha.value);
    } catch (erro) {
      r = { ok: false, semRede: false, status: 0 };
    }
    var codigo = SE.codigo(r);
    if (r.ok) {
      token = "";
      limparCampos();
      /* As sessões antigas acabaram no servidor; a deste aparelho sai agora.
         Pode ser de outra conta (link aberto noutro aparelho entrado): sair
         como no Ajustes, cancelando os avisos dela. Se travar ou falhar, a
         senha já mudou: a sessão sai do mesmo jeito e a tela diz a verdade. */
      if (temSessao()) {
        try {
          await nexusComLimite(nexusSairDaConta(), LIMITE_SAIR_MS);
        } catch (erroSair) {}
      }
      nexusLimparSessao();
      definirEnviando(false);
      mostrarVista("feito");
      return;
    }
    definirEnviando(false);
    if (r.semRede) return aviso("rede", T.semRedeTrocar);
    if (r.status === 400 && codigo === "password_short") { erroCampo(senha, T.senhaCurta); senha.focus(); return; }
    if (r.status === 400 && codigo === "password_long") { erroCampo(senha, T.senhaLonga); senha.focus(); return; }
    if (r.status === 400 && codigo === "same_password") { erroCampo(senha, T.senhaIgual); senha.focus(); return; }
    if (r.status === 400) return linkMorto();
    if (r.status === 429) return aviso("neutro", T.muitasTentativas);
    /* 503, 404 (servidor antigo, sem a rota) ou outro erro: a senha não mudou. */
    aviso("neutro", T.trocar503);
  }

  function iniciar() {
    if (hostDeDesenvolvimento()) {
      var cenario = parametro("cenario");
      if (/^[a-z0-9-]{1,40}$/.test(cenario)) window.NEXUS_CENARIO = cenario;
    }
    SE.aplicar(document);
    var b = busca();
    document.getElementById("link-ajuda").href = "crise.html" + b;
    document.getElementById("link-entrar").href = "index.html" + b + "#entrar";
    document.getElementById("link-pedir").href = "index.html" + b + "#esqueci-a-senha";
    var senha = document.getElementById("nova-senha");
    var confirma = document.getElementById("nova-confirma");
    ligarOlho(document.getElementById("nova-olho"), senha);
    ligarOlho(document.getElementById("nova-confirma-olho"), confirma);
    [senha, confirma].forEach(function (campo) {
      campo.addEventListener("input", function () {
        if (campo.getAttribute("aria-invalid") === "true") erroCampo(campo, "");
      });
    });
    document.getElementById("form-nova").addEventListener("submit", salvar);
    /* Link novo na mesma aba: o script do <head> já tirou o token da barra. */
    window.addEventListener("nexus-link-novo", function () {
      if (enviando) return;
      var novo = typeof window.nexusLerTokenNovaSenha === "function" ? window.nexusLerTokenNovaSenha() : "";
      if (!SE.tokenValido(novo)) return;
      token = novo;
      limparCampos();
      aviso("", "");
      mostrarVista("form");
    });
    mostrarVista(token ? "form" : "link");
  }

  iniciar();
})();
