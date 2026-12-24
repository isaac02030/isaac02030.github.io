# Nexus v2

App novo, em HTML, CSS e JavaScript puro, sem etapa de build. Esta pasta tem a base, a tela de entrar, o começo da missão e o Hoje. A pasta `nexus/` é o app antigo e não entra nesta versão.

## Ver neste computador

Na raiz do repositório, abra dois terminais.

Terminal 1, o servidor falso (só para teste, não é o Nexus de verdade):

```bash
node nexus-v2/dev/mock-api.js
```

Terminal 2, a pasta do app:

```bash
python3 -m http.server 8080 --directory nexus-v2
```

Abra http://localhost:8080/

No mock, para ver os estados:

- Vazio: toque em Entrar sem escrever nada.
- Erro: use a senha `errada`.
- Devagar: use o e-mail `lento@exemplo.com`.
- Falha do servidor: use o e-mail `falha@exemplo.com`.
- Nome já usado no cadastro: `repetido` ou `repetido@exemplo.com`.
- Sem internet: desligue a internet no navegador, ou feche o terminal do mock, e tente de novo.

Esses atalhos existem só no arquivo `dev/mock-api.js`.

Para ver o escuro com o celular no claro, abra http://localhost:8080/?tema=escuro . Para voltar ao claro, `?tema=claro`. Sem o parâmetro, a tela segue o modo do aparelho.

## Endereço da API

Abra `api.js`. A tela escolhe o endereço pelo host da página:

- Em `localhost`, `127.0.0.1` ou `[::1]`, continua `http://localhost:3000`. Para testar neste computador, rode `node nexus-v2/dev/mock-api.js`.
- Em qualquer outro host, incluindo `nexusnew.lol`, fala com `https://nexus-backend-production-3f61.up.railway.app`.

O servidor antigo está desligado. O login usa `POST /api/users/login`. O cadastro usa `POST /api/users/register`.

## Molde das telas: a faixa do topo e o título (cache v123)

Toda tela, fora `crise.html`, `privacidade.html` e `termos.html`, começa pela mesma faixa (`.topo`, em `base.css`):

- «Voltar» à esquerda, quando há para onde voltar, e «Precisa de ajuda agora?» **sempre à direita**. ⚠️ A ajuda tem o mesmo tamanho e a mesma cor em todas, aparece sem rolar e sem internet. Se não couber (tela estreita ou letra grande), quebra linha; nunca encolhe nem vira ícone. Nenhum outro arquivo de estilo mexe nela.
- A ordem no HTML é a da tela: «Voltar», ajuda, título. O teclado e a leitura em voz alta seguem a mesma ordem. Só «Mostrar senha» fica na linha do rótulo e vem depois do campo.
- O título é um só por tela, com um estilo só (`.titulo`), à esquerda.
- «Voltar» (`topo.js`) leva de onde a pessoa veio. Aberta por aviso, link direto ou app instalado, a tela-mãe (o `href`) abre no lugar desta: não sai do app e não fica indo e voltando entre duas telas. As telas de passagem (entrar, ajuda, começo, convite, senha) são puladas. Nada é guardado no aparelho.
- No Hoje e na Missão, o urso fica na linha do título, abaixo da faixa.
- Com 2 ou mais missões, «Ontem, “{nome}” ficou sem registro. Você fez?». O dia difícil mostra o nome da missão embaixo do título, como o registro.
- As quatro abas cabem em 160 px.
- «Registrar o dia» e «Hoje é dia difícil» levam sempre `?missao=ID`, também com uma missão só: com o Hoje aberto em duas abas, o botão antigo não cai na missão criada na outra.
- Em tela muito estreita ou baixa, o «Registrar o dia» solto muda de lugar no HTML (`lugarDoBotao`, em `hoje.js`), e o teclado o segue. Com o celular deitado ele continua preso e à vista, numa faixa mais fina.

Tela nova: comece o `<main>` pela faixa e ponha a tela em `TELAS`, em `dev/checar-molde.js`; sem isso a checagem reprova. Ela percorre todas as telas em seis tamanhos e roda com `node nexus-v2/dev/checar-molde.js` (com `--prints pasta` faz os prints).

## Conversa e missão repetida (cache v125)

- ⚠️ A Conversa abre no fim, e a faixa do topo acompanha a rolagem: «Precisa de ajuda agora?» fica sempre à vista. Quando «Voltar» e a ajuda não cabem numa linha, só a linha da ajuda fica presa (`ajustarFaixa`, em `conversa.js`). Com o teclado aberto, a conversa continua no fim. Em tela muito baixa o campo de escrever desce com a conversa, em vez de cobri-la, e a barra das abas some enquanto se escreve.
- O `checar-molde.js` mede a ajuda como a tela abriu, sem rolar antes, e percorre a Conversa curta e comprida, com o teclado e no meio da rolagem.
- Criar a missão: antes do pedido, `onboarding.js` lê as missões e anota os ids no rascunho (`envio`). Se a resposta se perde, a lista do servidor diz se a missão existe: existe, segue para o Hoje; não existe, dá para repetir; não deu para ler, a tela diz que não sabe e nada é enviado até conseguir conferir. Duas missões iguais de propósito continuam possíveis. A checagem é `node nexus-v2/dev/checar-missao-repetida.js`.

## Telas sem moldura; Cantinho e mérito em Ajustes (cache v124)

- O conteúdo vai direto no papel, em `.miolo` (até 27rem), com a mesma margem em toda tela. A moldura grande (`.cartao`) saiu. Continuam com borda só o cartão «Hoje», os avisos, os campos e as escolhas.
- «Cantinho do urso · N moedas» e «Meu mérito» ficam em Ajustes, entre Perfil e Meus dados. Eles não dependem da comunidade nem dos 18+. Sem resposta do servidor, a linha das moedas não aparece.
- O mérito aberto de dentro de uma comunidade (`merito.html?c=ID`) continua na aba Comunidade.

## Boas-vindas

Quem abre o app pela primeira vez neste aparelho vê as boas-vindas em `index.html`: o urso acenando, a frase, «Começar» (abre Criar conta) e «Já tenho conta» (abre Entrar). «Precisa de ajuda agora?» continua no topo.

- Só aparecem com o endereço limpo e sem sessão, sem a marca «já entrou», sem convite, sem link de confirmar, sem aviso de sessão e sem a ajuda aberta nesta aba. A decisão é tomada no `<head>` (`nexusCabeBoasVindas`), antes da primeira pintura, para nada piscar.
- A marca `nexus_v2_ja_entrou` guarda só «sim». É gravada quando há sessão (`nexusMarcarJaEntrou`, em `api.js`) e continua depois de sair.
- Links de fora que devem abrir em Entrar usam `index.html#entrar`.

A checagem é `node nexus-v2/dev/checar-boas-vindas.js`.

## Conta curta

«Criar conta» pede nome, e-mail, senha, data de nascimento e a caixa do aceite. Não há «Confirmar senha»: quem quer conferir usa «Mostrar senha». Os links para ler os Termos e a Privacidade ficam logo abaixo da caixa. A versão e a data do aceite continuam indo no pedido e aparecem em Meus dados.

A checagem é `node nexus-v2/dev/checar-conta-curta.js`.

## O que esta tela ainda não faz

O link "Esqueci a senha" fica escondido porque essa rota ainda não existe. Depois de entrar ou criar conta, a tela olha as missões. Sem missão ativa, abre o começo (`onboarding.html`). Com missão, abre o Hoje (`hoje.html`).

## Começo da missão

São 5 passos na mesma página, uma pergunta por vez. O que a pessoa escreve fica neste aparelho (`sessionStorage`) enquanto ela volta e avança. Os passos 1 a 4 não enviam nada. «Precisa de ajuda agora?» fica no topo de todos.

1. «O que você quer cumprir?»: só os três cartões (Estudo, Academia ou Outro objetivo).
2. «Diga em uma frase»: o objetivo, com o exemplo do caminho escolhido, e «A missão é para»: «Começar ou fazer mais» ou «Parar ou fazer menos». Enquanto ela não toca, a escolha acompanha a frase (`direcao.js`, regras de palavras no aparelho, sem IA).
3. «O seu contrato»: duração, por que importa, o mínimo do dia e a «Área da missão» (já marcada pela frase; sem pista, Rotina). «Quando e onde» e «Assunto» ficam recolhidos em «Acrescentar detalhes (opcional)», que abre sozinho se já houver algo escrito; fechar não apaga. O resumo em cima só mostra as linhas que têm texto. «Quando e onde» vai no mesmo pedido que cria a missão (`commitment_window`, até 120). Na missão de parar ou fazer menos, o mínimo vira o limite e aparece o cartão do consentimento, com a caixa sempre desmarcada: sem ela, o plano «quando der vontade» não é pedido nem enviado.
4. Os dias da missão (`dias-da-missao.js`), no mínimo 3.
5. Avisos: a caixa dos lembretes e, no iPhone fora da Tela de Início, como instalar. «Começar a missão» cria a missão.

A descrição da missão não é pedida aqui, e a missão nasce sem `context`. O campo fica na Missão e no Grande Irmão, quando ele pede, sempre com o aviso de saúde logo acima (`contexto.js`).

O rascunho leva `formato: 5`. Um rascunho sem essa marca é do começo antigo, de 4 passos: do contrato em diante ele abre uma casa à frente. Se já trazia uma descrição, ela vai junto quando a missão é criada e pode ser vista e mudada na Missão.

A checagem é `node nexus-v2/dev/checar-comeco.js` (com `PRINTS=pasta`, também grava os prints).

No mock, para ver os estados do começo:

- Objetivo exatamente `falha` → o servidor de teste responde erro.
- Objetivo exatamente `lento` → o botão fica em "Criando a missão…" por 8 segundos e depois cria.
- E-mail `com-missao@exemplo.com` → depois de entrar, cai direto no Hoje.
- Sem internet nos passos 1 a 4: "Sem internet. Assim que a conexão voltar, tente de novo."
- Sem internet no passo 5, sem nenhum pedido enviado: "Sem internet. A missão não foi criada." Se um pedido já saiu e a resposta se perdeu, ver «Conversa e missão repetida».

O horário do lembrete vai para `PUT /api/users/me/reminder`. Essa rota ainda não existe no servidor de verdade. O mock responde. Se a rota falhar, a missão continua e o horário fica gravado neste aparelho. A tela Ajustes usa a mesma chamada. Lá, se a rota falhar, o horário não é trocado e a tela pede para tentar de novo.

## Hoje

Segue a especificação da tela Hoje do guia visual v2.1 da Clara. De cima para baixo: o título «Hoje» (grande, recebe o foco ao abrir), o cartão da missão (título e «O mínimo de hoje:», com o mínimo grande sobre uma linha de pauta), o estado do dia, «Dia X de 30» e a régua de marcas, a força no hábito, a linha do par no Duo e o botão principal colado acima das abas. A margem lateral é 24px. Não há placar. A tela não chama `GET /api/checkins/:id/score`. A linha «Porque:» fica só na aba Missão.

A régua tem 15 marcas por linha, de 16px, com vão de 6px. Feito: quadrado cheio. Dia difícil: quadrado cheio com um ponto no meio. Ainda por fazer: só o contorno. Dia que passou sem registro: contorno com um traço curto, como no Dia 30. Hoje: contorno duplo. A régua fica escondida do leitor de tela. O mesmo fato vai em texto escondido ao lado de «Dia X de 30», por exemplo «1 cumprido, 2 difíceis, 0 faltas».

Estados:

- Não feito: «Ainda não registrou o dia.» com um círculo vazio. Botão «Registrar o dia».
- Feito: «Registro feito. Palavra cumprida hoje.» com o check, na cor de sucesso. O botão vira o secundário «Ver a nota de hoje», que mostra e esconde a nota. Sem nota, não há botão.
- Dia difícil registrado: «Dia difícil registrado. O mínimo de hoje era pequeno, e valeu.» com uma meia-lua. Sem vermelho.
- «Passei do limite» registrado hoje: «Dia registrado. O ciclo continua.» com um círculo com ponto, na cor do texto (nem check, nem cor de sucesso). Com várias missões vale só para a missão marcada; na linha curta o texto continua «Registrado.» e só o ícone muda. No check-in, a frase da missão de parar continua a mesma, com esse ícone. Sem internet, a cópia do aparelho não sabe se houve a marca (dado de saúde, não fica guardado): todo dia feito que não seja difícil mostra a frase neutra.
- Carregando: só o texto «Abrindo o dia…». Nada gira.
- Sem internet: faixa no topo, «Sem internet. Mostrando o que o aparelho guardou.» Ao tocar em «Registrar o dia»: «O registro não foi enviado. Tente de novo quando a conexão voltar.» (a faixa já diz que não há internet) Nada é enviado, guardado ou posto numa fila.
- Erro: «Não foi possível abrir o dia. Tente de novo.» e o botão «Tentar de novo».
- Vazio: «Ainda não há missões. Que tal começar a primeira?» e «Começar uma missão».
- Recuperação: a Tela 6, logo abaixo.

As abas têm 56px de altura. A fonte é a Figtree variável, servida pela pasta `fonts/` (licença SIL OFL 1.1 em `fonts/OFL.txt`). A cor do papel claro fica só no token `--papel` de `tokens.css`.

Checagem: `node nexus-v2/dev/checar-hoje.js`.

Embaixo ficam três abas, cada uma na sua página: `hoje.html`, `missao.html` e `ajustes.html`. Só uma fica aberta. A troca entra no histórico do navegador, então o voltar do celular desfaz o passo. Cada página guarda a própria rolagem nesta sessão e, na primeira vez, abre no topo.

No mock, abra o Hoje já com a sessão de teste e um estado na URL. Exemplo, com o token gravado neste aparelho:

http://localhost:8080/hoje.html?cenario=nao-registrado&tema=claro

Estados do `?cenario=`:

- `nao-registrado` — ainda falta registrar o dia
- `registrado` — o dia está feito; «Ver a nota de hoje» mostra a nota
- `dificil-hoje` — o dia de hoje foi registrado como difícil
- `duo` — o par (Par Teste) já registrou hoje
- `duo-sem` — é Duo, mas o par ainda não registrou (a tela não fala do par)
- `esperando` — o par ainda não entrou; o Solo continua na tela
- `vazio` — sem missão
- `erro` — «Não foi possível abrir o dia. Tente de novo.»
- `falta-1` e `recuperacao` — ontem sem registro, na própria tela Hoje
- `falta-3` — três dias sem registro
- `recuperacao-zero` — os dias difíceis acabaram; o link some
- `recuperacao-sem-numero` — sem `missed_days` e sem dia difícil
- `recuperacao-sem-fato` — sem `missed_days` e sem `missed_yesterday`
- `recuperacao-seguidos` — o link de dia difícil some (2 seguidos)
- `recuperacao-sem-minimo` — sem o mínimo gravado
- `recuperacao-minusculo` — o mínimo em minúscula, em negrito na linha de baixo
- `falta-antiga` — Hoje normal, com um dia antigo sem registro
- `recuperacao-sem-antes` — sem `missed_days_before_today`
- `sem-campo` — igual ao dia sem registro, mas a resposta não traz dia difícil

Se `recovery_needed` é true, o Hoje troca o miolo e mantém a barra de abas. Em cima da grade entra «Dia N de 30», como no Hoje. A marca de falta tem um traço curto. O título é «Hoje ainda dá para voltar». A contagem usa `missed_days_before_today`. Sem esse campo, usa `missed_days - 1`. Um dia vira «Ontem não houve registro.» Dois ou mais viram «Ficaram N dias sem registro.» Zero e negativo não aparecem. A frase diz de qual missão é: «Acontece. O ciclo não acabou. Em “{nome}”, o mínimo de hoje:», com o mínimo em negrito na linha de baixo. «Registrar o dia» abre o check-in normal. «Hoje é dia difícil» só aparece com `difficult_days_remaining` maior que zero e sem o bloqueio de 2 seguidos. «Ver a missão» abre `missao.html`.

Depois de um registro feito a partir dessa tela, normal ou difícil, o Hoje diz «Você voltou. O ciclo continua.» O ciclo em dia não mostra essa tela. Erro e falta de internet seguem o Hoje. Com `?ia=1`, esse registro abre a resposta do Grande Irmão em vez do Hoje. Sem o parâmetro, a volta continua sendo o Hoje.

O mesmo vale entrando com o e-mail do estado, por exemplo `duo@exemplo.com`. A senha pode ser qualquer uma, menos `errada`.

`?rede=off` mostra o último dia guardado neste aparelho, como se não houvesse internet, com a faixa no topo. No Hoje, o parâmetro só vale em `localhost`, `127.0.0.1` ou `[::1]`. Sem um dia guardado, a tela avisa para tentar de novo quando a conexão voltar.

A linha «Dias difíceis: restam N de 4.» só aparece quando a sequência traz `difficult_days_remaining` maior que zero. A marca de dia difícil só aparece com `difficult_days` ou com `difficult: true` no check-in. Sem esses campos, a linha fica de fora e a régua não marca dia difícil. O mock manda `difficult_days`, `difficult_days_used` e `difficult_days_remaining` nos cenários. `sem-campo` e uma missão recém-criada não mandam.

A grade dos dias tem um único nome para o leitor de tela, no formato «Dia 4 de 30: 1 cumprido, 2 difíceis, 0 faltas». Os números saem das marcas. Cada dia entra numa conta só. As marcas em si ficam escondidas do leitor e não recebem foco.

### Hoje e registro mais claros (cache v122)

- Com 2 ou mais missões, o botão tem duas linhas: «Registrar o dia» e o nome da missão (uma linha, com reticências; o leitor de tela ouve o nome inteiro). Vale também na volta e sem internet. Com uma missão, o botão de sempre.
- Em tela muito estreita ou baixa (200%), o botão deixa de ser fixo, fica logo depois do estado, e o nome quebra em mais linhas. Na volta depois da falta, o texto e o botão vêm antes da trilha.
- ⚠️ O dia nunca vai para a missão errada: o nome no botão, o nome embaixo do título do registro e o `mission_id` enviado são da mesma missão. Se a missão pedida em `?missao=` acabou, o registro e o dia difícil param em «Esta missão não está ativa.» Sem internet, a cópia do aparelho só serve se for da missão pedida.
- No registro, «Registre depois de fazer o mínimo.» entra no lugar da pergunta. Na missão de parar nada muda. A frase não aparece ao registrar ontem, nem sem internet (a cópia não diz se a missão é de parar).
- «Sua força no hábito» só aparece a partir do 7.º registro da própria pessoa naquela missão (`registros`, em `hoje.js`; o limite, em `brio-hoje.js`).
- «{nome} já registrou o dia de hoje.» usa o nome da outra pessoa, achada pelo id, dos dois lados do Duo.

A checagem é `node nexus-v2/dev/checar-hoje-claro.js` (com `--prints pasta` faz os prints).

## Registro de hoje

O botão «Registrar o dia» abre `checkin.html`. É uma tela por cima do Hoje: tem Voltar e não mostra a barra de abas. O voltar do celular desfaz o passo.

O pedido é `POST /api/checkins`, com `mission_id` e `note`. Não mandamos `difficult`. A nota fica num rascunho desta aba (`sessionStorage`), o mesmo da tela de dia difícil, e some depois de um registro feito. Não vai para `localStorage` e não fica numa fila para enviar depois.

No mock, com a sessão já gravada:

- `checkin.html?cenario=estudo` — estudo, nota vazia
- `checkin.html?cenario=academia` — academia
- `checkin.html?cenario=lento` — o botão fica em «Registrando…» por 8 segundos
- `checkin.html?cenario=erro-registro` — «Não foi possível registrar agora. Tente de novo.»
- `checkin.html?cenario=nota-servidor` — o servidor de teste recusa a nota; a tela mostra a regra em português do Brasil
- `checkin.html?cenario=repetido` — o servidor diz que o dia já estava feito
- `checkin.html?cenario=terminada` — «A missão já terminou.»
- `checkin.html?cenario=inativa` — «Esta missão não está ativa.»
- `checkin.html?cenario=registrado` — volta para o Hoje com «Este dia já estava registrado.»
- `checkin.html?cenario=sem-porque` — esconde a linha «Você escreveu»
- `?rede=off` — não envia e não guarda a nota para depois. «Sem internet. Sua nota continua aqui. Tente de novo quando a conexão voltar.» No Hoje, a faixa diz «Sem internet» e o alerta diz «O registro não foi enviado. Tente de novo quando a conexão voltar.»

«Hoje é dia difícil» abre `dia-dificil.html` com a nota que já estava no campo. Voltar ao check-in devolve a mesma nota.

`?ia=1` liga a ida para a resposta do Grande Irmão só em `localhost` ou `127.0.0.1`. Em outro host, o parâmetro não muda o caminho: o sucesso continua indo para o Hoje. A flag `NEXUS_ABRIR_TELA_IA_APOS_CHECKIN` fica false.

## Dia difícil

Tela por cima do check-in: tem Voltar e não mostra a barra de abas. O pedido é `POST /api/checkins` com `mission_id`, `note` e `difficult: true`. O sucesso só aparece se a resposta for 2xx e `checkin.difficult` for `true`.

A frase «Ainda restam N.» só entra quando a sequência manda `difficult_days_remaining`. O rótulo é «O mínimo de hoje continua valendo:» e o mínimo fica em negrito, na linha de baixo, como está gravado. No Hoje, se o check-in de hoje é difícil, o estado diz «Dia difícil registrado. O mínimo de hoje era pequeno, e valeu.» com uma meia-lua.

Se `difficult_days_remaining` é 0, ou se `difficult_days` inclui os dois dias anteriores, a tela explica e oferece «Registrar o dia normal». O mesmo vale para os 400 «Você já usou os 4 dias difíceis desta missão.» e «Não dá para ter mais de 2 dias difíceis seguidos.».

No mock:

- `dia-dificil.html?cenario=estudo` — formulário, com «Ainda restam 2.»
- `dia-dificil.html?cenario=dois-seguidos` — bloqueio de 2 seguidos
- `dia-dificil.html?cenario=quatro-usados` — os 4 já foram usados
- `dia-dificil.html?cenario=sem-restante` — sem a frase «Ainda restam»
- `dia-dificil.html?cenario=ignora-difficult` — o servidor não confirma o dia difícil
- `dia-dificil.html?cenario=so-is-difficult` — a resposta traz `is_difficult` e não `difficult`
- `dia-dificil.html?cenario=post-seguidos` e `post-quatro` — o bloqueio chega no POST
- `?rede=off` — a nota continua no campo

A tela de ajuda (`crise.html`) tem o título «Você não está sozinho nisso» e a frase «Esta tela não guarda nada sobre você.» O texto é fixo: não usa IA, não lê a nota e não chama a rede. O servidor ainda não manda sinal de crise no check-in. Sem JavaScript, Portugal vem primeiro. Se o idioma do aparelho começa com `pt-BR`, o Brasil sobe. Não há geolocalização. A tela abre pelo endereço direto, pelo link no topo de Ajustes ou pelo link no rodapé do dia difícil. «Voltar à missão» abre `missao.html`. Não entra na barra de abas.

## Ajustes

O link «Precisa de ajuda agora?» fica no topo. O título é só «Ajustes», como o «Hoje». Depois vêm o horário do lembrete, o recado de instalar no iPhone (só no iPhone ou iPad, se o app ainda não está na Tela de Início) e o bloco «Conta». Não há interruptor do Grande Irmão nem a tela do que ele sabe. Isso fica só num comentário TODO.

O campo do horário é o mesmo do passo 3 do começo, já em 20:00. Uma linha explica: o lembrete principal toca nesse horário, e os outros dois do dia só tocam se ainda não houve check-in. «Salvar» chama `PUT /api/users/me/reminder` com o horário e o fuso, a mesma função do começo. Essa rota ainda não existe no servidor de verdade. O mock só responde se a página estiver em `localhost`, `127.0.0.1` ou `[::1]`. Fora disso, a tela mostra o erro e não diz que salvou. O horário guardado neste aparelho não muda, e o número digitado continua no campo. «Horário salvo.» só aparece no desenvolvimento, quando o mock aceita. Isso só pode ir para o ar quando a rota existir no servidor.

Sem internet, ou com `?rede=off`, aparece «Não foi possível salvar agora. Tente de novo quando houver rede.» Esse aviso é um alerta para o leitor de tela.

No mock, só a partir de uma página local:

- `ajustes.html?cenario=lembrete-erro` — o salvar responde erro
- `ajustes.html?cenario=lembrete-lento` — o botão fica em «Salvando…» por 8 segundos
- `?rede=off` — não envia

«Conta» abre «Sair da conta?». A frase diz que a sessão e os rascunhos deste aparelho são apagados, e que a missão continua salva na conta. «Cancelar» é o botão preenchido e recebe o foco. «Sair» é o contorno. Os dois têm pelo menos 44px. Não usam a cor de alarme. «Sair» apaga o token e o usuário deste aparelho, e também os rascunhos desta aba (a nota do dia, o começo da missão e o dia guardado). A missão, os dias e a sequência ficam no servidor. O tema fica. Em seguida abre a tela de entrar.

A tela lê sem internet: os arquivos entram no cache `nexus-v2-v20`.

## Dia 30

Quando o dia passou de `duration_days`, ou quando o status da missão é `completed`, o Hoje abre `dia-30.html`. Antes disso, essa tela volta para o Hoje. É uma tela de fechamento, com a barra de abas Hoje, Missão, Comunidade e Ajustes. Ao abrir, o foco vai para o título. O número de dias sai dos check-ins `completed` desta pessoa, do mesmo jeito que o Hoje conta. Não há placar e não há Porta Aberta.

Entre o título e o fato fica a mesma grade do Hoje, só para leitura. O nome único para o leitor é «N de 30 dias registrados». O dia sem registro usa o traço diagonal. A frase logo abaixo do fato usa a cor do texto, peso 600 e o tamanho do corpo. Se o número bate com a duração, a frase é «Palavra cumprida neste ciclo.» Se houve dia sem registro, a frase diz quantos: «Houve 1 dia sem registro, e você chegou ao fim mesmo assim.» ou «Houve {n} dias sem registro, e você chegou ao fim mesmo assim.» Sem a contagem, fica «Houve dias sem registro, e você chegou ao fim mesmo assim.»

«Continuar mais 36 dias» está escondido até o servidor ter `POST /api/missions/:id/extend`. O código do botão e o pedido com `{ days: 36 }` ficam guardados para quando a rota existir; o mock só responde em `localhost`, `127.0.0.1` ou `[::1]`. Fora disso, ou se a resposta falhar, a tela diz «Não foi possível abrir os próximos 36 dias. Tente de novo.» e não segue. Sem internet: «Sem internet. O ciclo já terminou; continuar fica para quando a conexão voltar.» Os dois avisos são um alerta. O texto fica na tela se a pessoa tocar de novo antes da resposta.

«Agora não» não chama o servidor. Não há rota de fim de ciclo no `api.js`. O botão só volta para o Hoje. A missão continua como estava. Quando essa rota existir, o rótulo volta a ser «Encerrar esta missão», com uma frase de confirmação, como em Sair da conta.

### De quem são os dias (cache v116)

Hoje, Missão e Dia 30 usam uma regra só, `NexusAbas.meusRegistros` (`abas.js`): valem os registros no próprio id do progresso. Quem ainda não registrou não vem na resposta do servidor e fica com zero dias; os do par, ou de um par que já saiu, nunca entram no lugar. O nome guardado no aparelho não decide nada.

Num Rival antigo, a lista do servidor pode trazer a missão do outro. Hoje, Missão, Registrar o dia, Dia difícil e Minhas missões escolhem só entre as da pessoa (`NexusAbas.missoesMinhas`, a mesma identidade do Dia 30), e a cópia da missão do outro sai do aparelho.

As cópias guardadas antes desta regra são conferidas uma vez, ao abrir (`registro-dias.js`, marca `proprios`). A do Hoje só perde os dias se a conta de faltas do servidor, guardada junto, mostrar que não são da pessoa. A da Missão usa a do Hoje como prova; sem ela e com par, os dias esperam a internet, com o aviso que a tela já tinha.

Checagem: `node nexus-v2/dev/checar-dias-do-par.js` (com `--prints <pasta>`, guarda as telas).

### Lembrança (cache v113)

Depois da frase final e antes dos caminhos do fim fica «Sua lembrança»: uma imagem PNG de 1080 por 1350, grátis, desenhada neste aparelho num `canvas` (`lembranca.js`). Não há pedido de rede, biblioteca nem cópia guardada. Com zero dias registrados, o bloco não aparece.

A imagem tem uma lista fechada: a duração, as datas (a conta do servidor, `local_date` e `day`; se não bater com `started_at`, a linha some), o urso contente com o mesmo traço de `urso.js` (uma cópia, conferida letra por letra), a trilha na forma em uso, «26 dias registrados» e «Nexus». Todo dia que não foi registrado tem o mesmo contorno, sem dizer por quê. Nunca entram, nem no arquivo, no nome dele ou no texto alternativo: porquê, mínimo, notas, dia difícil, «passei do limite», faltas, dia livre, nome da pessoa ou do par, moedas e placar. O nome da missão só entra com a caixa «Mostrar o nome da missão», que começa desligada e não é lembrada.

«Salvar imagem» baixa `nexus-30-dias.png` (o número é o da duração). «Compartilhar» só aparece se o aparelho aceitar arquivos, e manda só o arquivo. Cancelar não é erro. Sem internet, a tela usa a cópia do Dia 30, que não tem nome nem datas: a caixa e a linha das datas somem. ⚠️ Se a ajuda de crise apareceu nesta tela, a lembrança não aparece; o link de ajuda continua primeiro.

`dia-30.html?missao=ID` abre o fim de uma missão da própria pessoa que já terminou, mesmo com outra ativa. ID de outra pessoa, inválido, em curso ou abandonado volta ao Hoje, sempre igual. Quem é a pessoa sai do `userId` do cartão de entrada (`NexusAbas.meuId`), sem guardar nada a mais; sem saber, nada abre. Valem só os registros no próprio id do progresso: os dias do par nunca contam no total, na trilha nem na imagem. A cópia do Hoje não prova de quem são os dias: com ela, a tela abre sem total, trilha e lembrança. O caminho fica em Minhas missões: «Missões terminadas» lista as concluídas, e uma missão que passou do último dia sem o registro final (no servidor ela segue ativa) ganha «Ver o fim dos 30 dias» na própria linha.

Checagem: `node nexus-v2/dev/checar-lembranca.js` (com `--prints <pasta>`, guarda as telas e os PNG).

No mock, com a sessão já gravada:

- `dia-30.html?cenario=fim-30` — 30 de 30, «Palavra cumprida neste ciclo.»
- `dia-30.html?cenario=fim-27` — 27 de 30, «Houve 3 dias sem registro, e você chegou ao fim mesmo assim.»
- `dia-30.html?cenario=fim-status` — status `completed` ainda no dia 12
- `dia-30.html?cenario=extend-erro` — o continuar responde erro
- `dia-30.html?cenario=nao-registrado` — ainda não é o fim; volta para o Hoje
- `?rede=off` — não envia o continuar

## Resposta do Grande Irmão

Cartão simples, sem avatar e sem balão. O título é «O Grande Irmão». A frase é um parágrafo curto. O botão «Voltar a Hoje» fica visível sem rolar. O voltar do celular faz a mesma coisa. A tela não fecha sozinha e não abre sozinha: só depois de um check-in ou de um dia difícil, com a flag ligada.

A flag `NEXUS_ABRIR_TELA_IA_APOS_CHECKIN` fica false em `abas.js`. Desenvolvimento é só o host `localhost` ou `127.0.0.1`. Nesse host, `?ia=1` no check-in ou no dia difícil abre esta tela. Em qualquer outro host, `?ia=1` não faz nada: o registro volta para o Hoje e a frase continua fixa.

Não há pedido a uma rota de IA. A frase sai dos mesmos dados do Hoje: o check-in de hoje com `difficult`, e a volta quando `missed_days_before_today` é maior que zero ou quando o check-in veio da recuperação. A volta ganha do dia cumprido e também do dia difícil. Se os dois acontecem juntos, a frase é «Você voltou. O ciclo continua.»

Sem internet ou com erro, a frase fixa continua. Não aparece erro técnico.

No mock, com a sessão já gravada:

- `grande-irmao.html?cenario=cumpriu` — «Registro feito. O mínimo de hoje estava escrito, e você cumpriu.»
- `grande-irmao.html?cenario=dificil` — «Dia difícil registrado. O mínimo de hoje era pequeno, e valeu.»
- `grande-irmao.html?cenario=volta` — «Você voltou. O ciclo continua.»
- `grande-irmao.html?cenario=offline` — a frase do dia cumprido, sem erro técnico
- `grande-irmao.html?cenario=ia-exemplo` — só em `localhost` ou `127.0.0.1`. O texto de exemplo fica em `dev/ia-exemplo.js`, que a página não carrega em outro host. A linha «Isso é uma IA. Ela acompanha a missão, não substitui gente de verdade.» usa o tamanho do texto e a cor do texto. O link «Quero continuar esta conversa» alinha à esquerda, com o mesmo recuo do cartão, e tem pelo menos 44px de altura. Fora do desenvolvimento, esse cenário não abre o estado de IA.
- `?tema=escuro` — o mesmo cartão no escuro

Nas frases fixas, a linha da IA e o link não aparecem. Crise, quando houver sinal, vai para a tela 9 e a IA para. Esta tela não detecta crise.

## Missão

A aba Missão mostra a missão atual. «Sua missão» fica pequeno, em cima. O título grande é o objetivo (`title`). Ao lado do título, o modo é uma cápsula, na mesma cor: «Solo», «Duo, esperando o par», «Duo com [nome]» ou «Rival com [nome]». Embaixo, quando o servidor manda o campo: «Dia N de D» (`started_at` e `duration_days`), o mínimo (`daily_minimum`) e «Porque:» (`why_it_matters`). Sem o campo, a linha some. Não há coluna chamada `porque`.

O placar só aparece no Rival ativo. A primeira linha é «Você». A outra é o nome do par. Os dias saem de `scores`, no formato «3 dias» ou «1 dia». `my_streak` não entra no placar.

«Convidar para Duo» e «Convidar para Rival» não criam missão e não entram na fila. A rota de convite por link ainda não existe. A flag `NEXUS_CONVITE_POR_LINK` em `missao.js` fica false. Ao tocar, a tela diz «O convite por link ainda não está disponível.» Sem internet, diz que o convite não pode ser criado. Não mostra erro técnico.

`?cenario=link-fake` só mostra um link em `localhost` ou `127.0.0.1`. O endereço fica em `dev/convite-exemplo.js`. A checagem é `node nexus-v2/dev/checar-convite-exemplo.js`. Em outro host, a página não carrega esse arquivo.

«Abandonar missão» fica no fim da página, longe dos botões de cima. O primeiro passo diz o que acontece e o botão é «Continuar». O segundo pergunta «Abandonar mesmo?» e o botão é «Sim, abandonar». «Cancelar» fica nos dois. O pedido `POST /api/missions/:id/abandon` só sai no segundo. No Solo, a missão termina e a pessoa não registra mais os dias dela. Com par, quem sai é removido e a outra pessoa continua em Solo. A tela não chama `continue-solo`. Se falhar ou estiver sem internet, a missão continua na tela.

No mock, com a sessão já gravada:

- `missao.html?cenario=solo`
- `missao.html?cenario=duo-esperando`
- `missao.html?cenario=duo-com-par` — o nome Ana é exemplo
- `missao.html?cenario=rival-placar` — Ana e os dias são exemplo
- `missao.html?cenario=convite-indisponivel`
- `missao.html?cenario=link-fake` só em localhost ou 127.0.0.1
- `missao.html?cenario=offline` ou `?rede=off` — o placar, se houver, é o último guardado neste aparelho

Ana não é uma pessoa real. O nome da conta no mock continua `pessoa`.


## Idade no cadastro, comunidade, denúncia e área da equipe

Acompanha o PR 18 do servidor. Os textos destas telas ficam só em `comunidade-textos.js`.

- **Cadastro:** antes de «Criar conta», a data de nascimento em três campos (dia, mês e ano). Vai como `birth_date` (AAAA-MM-DD). O site só confere se a data existe; quem decide a idade é o servidor, que não grava a data. Menor de 18 (403): a tela troca por «Ainda não dá para criar sua conta» e os campos são apagados. Sem a migração 006 (503): «Não foi possível criar a conta agora. Tente mais tarde.»
- **Comunidade** (`comunidade.html`, sem link nas abas por enquanto): sem `?c=` mostra a lista; com `?c=<slug>`, os posts. Só leitura. Conta sem a confirmação de idade (403 `adult_confirmation_required`) vê só o aviso e «Agora não». Não há caixa de «Tenho 18 anos»: o banco novo começa do zero e toda conta nasce com a data.
- **Denúncia:** «Denunciar» em cada post que não é seu abre uma folha com os 5 motivos e um comentário opcional (até 280). Com sinal de crise no comentário, o servidor responde `crisis: true` e a tela de ajuda abre; se a denúncia valeu, a ajuda mostra uma linha a mais (`crise.html?de=denuncia`).
- **Post escondido:** só o autor vê, com o motivo mais citado. Nunca o número de denúncias.
- **Área da equipe** (`equipe.html`): só admin. Os outros veem «Esta área é só da equipe.» Nunca mostra quem denunciou nem o autor.

No mock (`node nexus-v2/dev/mock-api.js`), entre com:

- `sem-idade@exemplo.com` — conta sem a confirmação de idade
- `autor@exemplo.com` — o seu post vem escondido
- `admin@exemplo.com` — abre a área da equipe
- qualquer outro e-mail — comunidade normal
- no cadastro: data de menos de 18 anos (403) ou e-mail `sem-migracao@exemplo.com` (503)

Cenários na URL: `comunidade.html?c=ingles-diario&cenario=` com `comunidade-indisponivel`, `comunidade-erro`, `comunidade-vazia`, `comunidade-fechada`, `denuncia-crise`, `denuncia-crise-nao-enviada`, `denuncia-indisponivel`, `denuncia-erro` ou `denuncia-lenta`; `equipe.html?cenario=` com `equipe-vazia`, `equipe-indisponivel` ou `equipe-erro-acao`. `?rede=off` só vale em localhost.

A checagem é `node nexus-v2/dev/checar-comunidade.js`.

## Termos, privacidade e sessão

- Cadastro: caixa «Li e aceito os Termos de uso e a Política de privacidade.», sempre desmarcada, com os links «Ler os Termos de uso» e «Ler a Política de privacidade». O envio manda `terms_version` e `privacy_version` (as duas «beta-2», em `legal-textos.js`, iguais às do servidor). Ao abrir um dos textos e voltar, o que já foi escrito continua (a senha, não).
- Reaceitação: quando o login ou o `/me` trazem `user.legal.needs_acceptance: true`, a tela «Atualizamos os termos e a privacidade» abre em `index.html#aceitar-termos` (POST `/api/users/me/legal-acceptance`). As outras telas conferem isso uma vez por aba (`api.js`).
- `termos.html` e `privacidade.html` abrem sem login e sem internet. São geradas a partir dos textos do conselho, sem as notas internas; não edite à mão. O e-mail de privacidade e o nome do responsável entraram por decisão do dono do projeto (22/11); o e-mail vem de `dados-textos.js` (`contatoEmail`), o mesmo de Meus dados.
- Em todas as chamadas com login (`api.js`): 401 `session_ended` limpa a sessão deste aparelho (o tema fica) e volta a «Entrar» com «Sessão encerrada. Entre de novo.»; 503 `auth_unavailable` mostra «Não foi possível conferir sua sessão agora. Tente de novo em instantes.» no topo, sem apagar nada.
- Mock: `reaceitar@exemplo.com`, `aceite-antigo@exemplo.com`, `aceite-falha@exemplo.com`, `termos-mudaram@exemplo.com`, `sessao-encerrada@exemplo.com` e `sessao-indisponivel@exemplo.com` (detalhes no topo de `dev/mock-api.js`).

A checagem é `node nexus-v2/dev/checar-aceite-legal.js`.

## Seus dados: nota, Meus dados, lembretes e excluir conta

- Check-in: no primeiro registro, a pergunta «Guardar suas notas?» com duas respostas iguais (POST ou DELETE `/api/users/me/note-consent`). «Não guardar» não espera o servidor. Depois, uma linha sob a nota diz se ela será guardada. Sem `note_saved`, a nota sai da cópia do dia e o Hoje não mostra «Ver a nota de hoje».
- Ajustes › Meus dados (`meus-dados.html`): aceites com versão e data, interruptores «Guardar minhas notas» (desligar apaga as notas já guardadas) e «Lembretes do registro diário». O de novidades fica escondido até existir envio. Contato com o e-mail de privacidade (`contatoEmail` em `dados-textos.js`), com link `mailto:`. Excluir conta com senha; depois, tudo o que é `nexus_v2_*` sai do aparelho e abre `conta-excluida.html`.
- Começo da missão: a caixa «Quero receber lembretes do meu registro diário neste aparelho.» liga os lembretes (PUT `reminders: true`). Permitir o aviso no navegador, sozinho, não liga nada.
- Textos em `dados-textos.js`. Mock: `primeira-vez@exemplo.com`, `escolha-falha@exemplo.com`, `nao-guarda@exemplo.com`, `avisos-falha@exemplo.com`, `excluir-falha@exemplo.com`, senhas `errada` e `muitas` (detalhes no topo de `dev/mock-api.js`).

A checagem é `node nexus-v2/dev/checar-meus-dados.js`.

## Modo escuro neon (23/11)

- Só o escuro mudou (`tokens.css`): fundo `#000000`, aqua `#2DF2D0` e ciano `#3DD8FF`. O claro continua o caderno quente.
- Luz (degradê e halo) só em 4 pontos por tela: o botão principal (`.btn-luz`, um por tela), a régua dos 30 dias, a barrinha da aba ativa e o urso do Hoje. No claro, esses pontos ficam planos.
- Telas sóbrias, sem luz nem urso: crise, erros e 503, denúncia, equipe, exclusão, consentimentos, Meus dados, Termos e Privacidade.
- Logo v2 (fita em N) no cabeçalho: versão clara no claro, neon no escuro (sóbria nas telas de erro e de consentimento). Ícones do PWA gerados do símbolo; `theme-color` #000 no escuro.
- O urso (`icons/urso-*.svg`) é rascunho da Clara, usado como está.
- Urso animado (`urso.js` + `urso.css`): dorme no dia livre e dá um pulinho no Hoje depois do registro, nos dois temas. Também acena para quem ainda não tem missão, diz que sim depois do contrato e, uma vez por dia (`nexus_v2_urso_acenou`, só a data), acena de surpresa no canto do Hoje. No dia difícil, no «passei do limite», com ontem sem registro e na volta, o canto mostra o rosto compreensivo, igual em todos. Acena também na comunidade sem nenhuma publicação e pula na troca confirmada do Cantinho e no título novo. O Hoje só acompanha o título: um título maior que o já visto não é guardado ali, para a tela «Novo título» ainda abrir no próximo registro (`titulo-novo.js`). Para trocar o desenho de uma pose, veja o começo de `urso.js`. Ajustes › Animações desliga (`nexus_v2_animacoes`, só no aparelho).

A checagem é `node nexus-v2/dev/checar-neon.js` (contraste AA medido e casos negados).

## Cantinho do urso (23/12)

- `moedas.html` (o endereço não mudou): a cena com o urso contente, o saldo e as listas «No urso», «No chão» e «Forma dos dias». Contrato: `GET /api/coins` com `items`, `POST /api/coins/buy` e `/use` (PR 98 do servidor). Sem `items`, só urso e formas.
- «Experimentar» muda só a cena: não grava nada e não chama o servidor. Trocar pede confirmação e só vale com a resposta; depois a peça é colocada num segundo pedido.
- Os desenhos ficam em `PECAS`, no `urso.js`. Peça nova: o desenho ali, o nome em `moedas-textos.js` (`ITENS`) e o traço no `checar-cantinho.js`.
- O aparelho guarda só os nomes do que está em uso (`nexus_v2_cantinho`), e a cópia sai com a sessão. Nada vai para o par, rival ou comunidade.
- Meus dados mostra as trocas e, num bloco que abre, cada registro que valeu moeda (o dia e quando foi guardado, nunca o motivo), de `GET /api/coins/ledger`.
- Mock: `?cenario=` `moedas-antigo`, `itens-503`, `lugar-cheio`, `troca-erro`, `troca-lenta`, `troca-gravou-erro`, `usar-erro`.

- Gorro e cachecol acompanham o urso no Hoje, Missão, Comunidade vazia, novo título, dia livre e Dia 30 (`vestir` e `vestirTela`, no `urso.js`). O Hoje, a Missão e o Dia 30 conferem com o servidor na mesma chamada da forma (`forma-trilha.js`). Na tela de crise, nunca.

As checagens são `node nexus-v2/dev/checar-cantinho.js` e `node nexus-v2/dev/checar-roupa.js`.
