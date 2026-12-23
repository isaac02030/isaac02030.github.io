/* Senha por e-mail (spec da Clara, 22/12; PRs 95 e 96 do servidor).
   Textos fixos, sem IA. O site escolhe a frase pelo `code` da resposta.
   Nenhuma frase aqui leva o e-mail, o token ou o link. */
(function () {
  var TEXTOS = {
    /* Ajustes, bloco «Conta» */
    emailRotulo: "E-mail",
    confirmado: "Confirmado",
    naoConfirmado: "Ainda não confirmado",
    porQueConfirmar: "Confirme para poder criar uma senha nova por e-mail, se esquecer a sua.",
    confirmarEmail: "Confirmar e-mail",
    enviando: "Enviando…",
    enviado: "Enviamos o link para o seu e-mail. Ele vale por 30 minutos. Olhe também o spam.",
    enviarDeNovo: "Enviar de novo",
    ajustes429: "Muitos pedidos de e-mail. Tente de novo mais tarde.",
    ajustes503: "Não deu para enviar o e-mail agora. Tente de novo mais tarde.",
    semRedeLink: "Sem internet. O link não foi enviado.",

    /* confirmar-email.html */
    tituloConfirmar: "Confirmar seu e-mail",
    entrarParaConfirmar: "Entre na sua conta para confirmar o e-mail.",
    entrar: "Entrar",
    confirmando: "Confirmando…",
    emailConfirmado: "E-mail confirmado.",
    irParaHoje: "Ir para Hoje",
    linkVencidoConfirmar: "Este link venceu ou é de outra conta. Peça um novo em Ajustes.",
    abrirAjustes: "Abrir Ajustes",
    muitasTentativas: "Muitas tentativas. Espere um pouco.",
    confirmar503: "Não deu para confirmar agora. Tente de novo em instantes.",
    tentarDeNovo: "Tentar de novo",
    semRedeConfirmar: "Sem internet. Seu e-mail ainda não foi confirmado.",
    semTokenConfirmar: "Abra de novo o link que está no seu e-mail.",

    /* Entrar: «Esqueci a senha» */
    tituloPedir: "Nova senha",
    enviarLink: "Enviar link",
    avisoPedir: "O link só chega para e-mail já confirmado no Nexus. Se você não confirmou, use a chave de recuperação.",
    usarChaveLink: "Usar a chave de recuperação",
    tituloChave: "Usar a chave",
    voltar: "Voltar",
    pedidoEnviado: "Se esse e-mail já foi confirmado no Nexus, o link chega em alguns minutos. Olhe também o spam.",
    voltarParaEntrar: "Voltar para entrar",
    emailInvalido: "Digite um e-mail válido.",
    pedir429: "Muitos pedidos. Tente de novo mais tarde.",
    pedir503: "Não deu para enviar o e-mail agora. Tente de novo mais tarde ou use a chave de recuperação.",

    /* nova-senha.html */
    novaSenha: "Nova senha",
    confirmarNovaSenha: "Confirmar nova senha",
    mostrarSenha: "Mostrar senha",
    salvarNovaSenha: "Salvar nova senha",
    salvando: "Salvando…",
    senhaTrocada: "Senha trocada. Os outros aparelhos vão pedir a senha nova. Se você usava a chave de recuperação, baixe outra em Ajustes.",
    entrarComNova: "Entrar com a nova senha",
    senhaCurta: "A senha precisa ter pelo menos 6 caracteres.",
    senhaLonga: "A senha pode ter no máximo 200 caracteres.",
    senhaIgual: "Escolha uma senha diferente da atual.",
    senhasDiferentes: "As senhas não são iguais.",
    linkNaoVale: "Este link não vale mais. Peça um novo na tela de entrar.",
    pedirOutroLink: "Pedir outro link",
    trocar503: "Não foi possível trocar a senha agora. Tente de novo em instantes.",
    semRedeTrocar: "Sem internet. Sua senha não mudou."
  };

  /* O token do link: 1 a 2048 letras, números, ponto, hífen ou sublinhado
     (JWT em base64url). Qualquer outra coisa é descartada sem mostrar. */
  function tokenValido(texto) {
    return typeof texto === "string" && /^[A-Za-z0-9._-]{16,2048}$/.test(texto);
  }

  window.NexusSenhaEmail = {
    TEXTOS: TEXTOS,
    tokenValido: tokenValido,
    /* Fica só nesta aba, atravessa o login e o 401 (api.js). Sai no 200 ou no 400. */
    CHAVE_CONFIRMAR: "nexus_v2_confirmar_email",
    /* Marca de que o app já voltou uma vez à confirmação (login.js). */
    CHAVE_VOLTOU: "nexus_v2_confirmar_voltou",
    /* data-texto-senha="chave": o texto vem daqui, num lugar só. */
    aplicar: function (raiz) {
      (raiz || document).querySelectorAll("[data-texto-senha]").forEach(function (el) {
        var chave = el.getAttribute("data-texto-senha");
        if (Object.prototype.hasOwnProperty.call(TEXTOS, chave)) el.textContent = TEXTOS[chave];
      });
    },
    codigo: function (resultado) {
      return resultado && resultado.dados && typeof resultado.dados.code === "string" ? resultado.dados.code : "";
    }
  };
})();
