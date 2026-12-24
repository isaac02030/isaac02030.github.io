/* Mock local da API. Só para testar a tela neste computador.
   Não é o servidor do Nexus. Não guarda senha em arquivo.
   A chave pública do aviso nasce na memória e não é gravada.
   Rode na raiz do repositório: node nexus-v2/dev/mock-api.js
   Neste computador a tela fala com http://localhost:3000 (veja api.js).
   Fora de localhost, 127.0.0.1 e [::1], fala com o servidor de produção.

   Login (POST /api/users/login):
   - senha "errada" → 401 Credenciais inválidas.
   - e-mail falha@exemplo.com → 500
   - e-mail lento@exemplo.com → espera e depois entra
   - e-mail com-missao@exemplo.com → entra e já tem uma missão ativa
   - qualquer outro e-mail e senha → entra, sem missão
   Cadastro (POST /api/users/register):
   - senha com menos de 6 caracteres → 400
   - nome "repetido" ou e-mail repetido@exemplo.com → 400 já em uso
   - e-mail falha@exemplo.com → 500
   - o resto cria a conta, sem missão
   Chave de recuperação (preparada, sem publicar):
   - POST /api/users/recovery-key, com token: devolve uma chave de teste
   - POST /api/users/recover { email, key, password }: troca a senha local
     quando a chave casa com o e-mail; chave errada → 400
   Missão (POST /api/missions), com o token do login:
   - sem título ou sem categoria → 400
   - título exatamente "falha" → 500
   - título exatamente "lento" → espera 8 segundos e cria
   - mission_weekdays (1 = segunda ... 7 = domingo), como no PR 16 do servidor:
     fora de 1 a 7 ou repetido → 400 «Escolha os dias da missão de segunda (1)
     a domingo (7), sem repetir.»; menos de 3 → 400 «Escolha pelo menos 3 dias
     da missão por semana.»; sem o campo (ou null) → todos os dias.
   - título "sem-migracao" com mission_weekdays → 503, como o servidor sem a
     migração 004. Sem o campo, cria normalmente.
   - título "dias-servidor" com mission_weekdays → 400 com a frase dos 3 dias
     (para ver o texto do servidor na tela, mesmo com 3 dias marcados).
   - area, se vier: só "mente", "corpo" ou "rotina". Outro valor → 400
     code invalid_area. Sem o campo, a missão nasce com area null.
   - subject, se vier: texto até 60 caracteres depois do trim. Outro tipo ou
     mais longo → 400 code invalid_subject. Vazio vira null.
   - título "sem-area" com area ou subject → 503 code area_unavailable, sem
     criar. Sem esses campos, cria normalmente.
   - o resto cria a missão. duration_days do pedido vale 7, 14 ou 30 (sem o
     campo, 30). Outro valor → 400 code invalid_duration, sem criar,
     como na rota de verdade. started_at nasce agora.
   Aviso:
   - GET /api/notifications/vapid-key → chave pública
   - POST /api/notifications/subscribe → grava a inscrição na memória
   Lembrete (GET e PUT /api/users/me/reminder):
   - as duas rotas já existem no servidor de verdade
   - o mock só responde se a origem for localhost, 127.0.0.1 ou [::1]
   - fora disso, devolve 404 e não guarda nada
   - GET devolve o horário guardado; PUT guarda { reminder_time, timezone }
   - ?cenario=lembrete-erro → 500, não guarda
   - ?cenario=lembrete-lento → espera 8 segundos e guarda
   Estender (POST /api/missions/:id/extend com { days: 36 }):
   - esta rota ainda não existe no servidor de verdade
   - não é continue-solo
   - só responde se a origem for localhost, 127.0.0.1 ou [::1]
   - fora disso, devolve 404 e não muda a duração
   - aqui soma 36 a duration_days. Se o status era completed, volta a active
   - ?cenario=extend-erro → 500, não muda a duração

   Hoje (a tela pede estas rotas, nunca o placar):
   - GET /api/missions
   - GET /api/missions/:id  (inclui partner_name)
   - GET /api/checkins/:missionId  → { progress }
   - GET /api/checkins/:missionId/streak
     → streak, total, today_done, brio, consistency, recovered,
       missed_yesterday, missed_days, missed_days_before_today, recovery_needed
   - GET /api/checkins/:id/score espelha o servidor: { mission_id, mode, scores,
     leader, my_streak }. scores usa o username como chave. Sem par, a chave
     "null" existe, como na rota de verdade. A tela Missão só lê isso no Rival.
   - POST /api/missions/:id/abandon segue a rota de verdade.
     Solo ativo encerra. Com par, a outra pessoa continua em solo.
     Missão que não está ativa responde 404.

   A sequência manda difficult_days (números do dia), difficult_days_used e
   difficult_days_remaining. Cada check-in pode trazer difficult (true ou false).
   Os cenários abaixo mandam esses campos. Uma missão criada pela tela não
   recebe. O cenário sem-campo também não, e ignora difficult no POST.

   Troque o estado com ?cenario= na URL da tela, ou entre com o e-mail:
   - nao-registrado  (nao-registrado@exemplo.com)  dia ainda sem registro
   - registrado      (registrado@exemplo.com)      registro feito, com nota
   - dificil-hoje                                  o dia de hoje foi registrado como difícil, com nota
   - duo             (duo@exemplo.com)             Duo, Par Teste já registrou
   - duo-sem         (duo-sem@exemplo.com)         Duo, o par ainda não registrou
   - esperando       (esperando@exemplo.com)       à espera do par, Solo visível
   - vazio           (vazio@exemplo.com)           sem missão
   - erro            (erro-hoje@exemplo.com)       falha ao abrir o dia
   - recuperacao     (recuperacao@exemplo.com)     ontem sem registro, dentro do Hoje
   - falta-1         (falta-1@exemplo.com)         igual à recuperação: 1 dia
   - falta-3         (falta-3@exemplo.com)         3 dias sem registro
   - recuperacao-zero (recuperacao-zero@exemplo.com) restantes 0, sem o link difícil
   - recuperacao-sem-numero                        sem missed_days e sem dia difícil
   - recuperacao-sem-fato                          sem missed_days e sem missed_yesterday
   - recuperacao-seguidos                          2 seguidos forçados, o link some
   - recuperacao-sem-minimo                        sem o mínimo gravado
   - recuperacao-minusculo                         mínimo em minúscula, na linha de baixo
   - falta-antiga        (falta-antiga@exemplo.com) Hoje normal, com um dia antigo sem registro
   - recuperacao-sem-antes                         sem missed_days_before_today, cai em missed_days - 1
   - recuperacao-contagem-zero                     antes de hoje é 0; a frase não mostra 0
   - recuperacao-contagem-some                     antes de hoje é 0 e ontem houve registro; a frase some
   - sem-campo       (sem-campo@exemplo.com)       igual ao não registrado, sem dia difícil
   - solo            (solo@exemplo.com)            Solo, sem par
   - duo-esperando   (duo-esperando@exemplo.com)   Duo à espera, o dia conta
   - duo-com-par     (duo-com-par@exemplo.com)     Duo com Ana, nome de exemplo
   - rival-placar    (rival-placar@exemplo.com)    Rival com Ana, dias de exemplo
   - convite-indisponivel                          Solo, o convite por link avisa
   - link-fake       (link-fake@exemplo.com)       a página só mostra o link em localhost
   - dois-seguidos   (dois-seguidos@exemplo.com)   os 2 dias anteriores foram difíceis
   - quatro-usados   (quatro-usados@exemplo.com)   difficult_days_remaining 0
   - sem-restante    (sem-restante@exemplo.com)    há dia difícil, sem o campo remaining
   - ignora-difficult (ignora-difficult@exemplo.com) o POST não confirma difficult
   - so-is-difficult (so-is-difficult@exemplo.com) o POST grava, mas responde is_difficult
   - post-seguidos   (post-seguidos@exemplo.com)   o POST responde o 400 de 2 seguidos
   - post-crise      (post-crise@exemplo.com)      o POST grava sem a nota e responde crisis: true,
                                                    como o filtro do servidor. O mock não lê a nota:
                                                    o sinal vem só do cenário.
   - post-quatro     (post-quatro@exemplo.com)     o POST responde o 400 dos 4 dias
   - quatro-e-seguidos (quatro-e-seguidos@exemplo.com) os 4 acabaram e os 2 anteriores também
   - dia-livre       (dia-livre@exemplo.com)       Dia 10, hoje é dia livre (3 dias por semana,
                                                    calculados a partir de hoje). O POST do
                                                    check-in responde 400 com free_day: true.
   - semana-livre    (semana-livre@exemplo.com)    Dia 10, hoje é dia da missão, ainda sem
                                                    registro; a régua mostra os dias livres.

   Check-in (POST /api/checkins com { mission_id, note } e, na tela 5,
   difficult: true e minimum_done: true; sem minimum_done, 400 como no servidor):
   A resposta segue a rota de verdade: { checkin, day, already_done, message }.
   Nota com mais de 280 caracteres reais: 400 com a mensagem do servidor.
   Campo de crise só no cenário post-crise. Não lemos a nota para inventar um.
   Com difficult: true, o check-in volta com difficult: true, salvo nos cenários
   que ignoram o campo. A rota real devolve a coluna is_difficult; o cenário
   so-is-difficult copia isso e não manda checkin.difficult.
   - estudo            formulário de aprendizagem, dia em aberto
   - academia          (academia@exemplo.com)        categoria fitness
   - lento             o POST espera 8 segundos e registra
   - erro-registro     (erro-registro@exemplo.com)   POST responde 500
   - nota-servidor     (nota-servidor@exemplo.com)   POST 400 no texto europeu da prova
   - repetido          POST responde already_done true
   - terminada         (terminada@exemplo.com)       o dia passou de 30
   - fim-30            (fim-30@exemplo.com)          dia 31, 30 check-ins
   - fim-27            (fim-27@exemplo.com)          dia 31, 27 check-ins
   - fim-status        (fim-status@exemplo.com)      status completed no dia 12
   - fim-misto                                       dia 31 com faltas, difíceis e dias livres (trilha)
   - trilha-dia1, trilha-meio, trilha-feito          Hoje com a trilha de luz (dia 1; dia 14 com dia sem registro e livre)
   - trilha-66                                       dia 40 de 66, para o rastro da Missão
   - dias-erro                                       a missão abre e o progresso dos dias falha
   - duo-feito                                       Duo com Ana, dia de hoje já registrado
   - extend-erro       (extend-erro@exemplo.com)     o POST /extend responde 500
   - inativa           (inativa@exemplo.com)         a missão não está ativa
   - sem-porque        o porquê vem vazio

   Resposta do Grande Irmão (a página resolve, sem rota de IA):
   A flag NEXUS_ABRIR_TELA_IA_APOS_CHECKIN continua false.
   ?ia=1 no check-in ou no dia difícil manda o sucesso para grande-irmao.html
   só se o host for localhost ou 127.0.0.1. Em outro host, ?ia=1 não faz nada.
   Estes cenários são da página, não deste servidor:
   - cumpriu       frase fixa do dia cumprido
   - dificil       frase fixa do dia difícil (dia-dificil é o mesmo)
   - volta         frase fixa da volta ao ciclo
   - offline       frase fixa, sem erro técnico
   - ia-exemplo    só em localhost/127.0.0.1; o texto fica em dev/ia-exemplo.js
   Não existe GET /api/vertice/message nem POST /api/assistant/mission.
    A conversa do Grande Irmao no Hoje usa ?cenario=assistente, assistente-crise ou
    assistente-limite: a pagina responde com exemplo, sem pedir rede.
    ?cenario=missoes-varias devolve duas missoes para a porta "Minhas missoes".

   Idade no cadastro (PR 18 do servidor):
   - sem birth_date → 400 «Falta a data de nascimento...»
   - birth_date fora de AAAA-MM-DD ou data que não existe → 400 «A data de nascimento não parece certa...»
   - menos de 18 anos (corte no fuso UTC-12, 29/02 faz 18 em 01/03) → 403 com under_age: true,
     e nada é guardado (o e-mail continua livre)
   - e-mail sem-migracao@exemplo.com → 503, como o servidor sem a migração 006
   - e-mail menor-sem-campo@exemplo.com → 403 sem under_age (caso negado do site)
   - a data não é guardada: o mock guarda só "adulto: true", como adult_confirmed_at
   GET /api/users/me → { user: { id, username, email, adult_confirmed, legal } }

   Aceite dos termos (PR 28 do servidor), versão atual «beta-4» nos dois (PR 76):
   - cadastro sem terms_version/privacy_version → 400 code legal_acceptance_required
     (depois da idade, como no servidor); versão diferente → 400 legal_version_outdated
   - e-mail termos-mudaram@exemplo.com no cadastro → 400 legal_version_outdated
     (para ver a frase na tela, mesmo mandando beta-4)
   - login e /me trazem user.legal { ..., needs_acceptance }
   - e-mail reaceitar@exemplo.com → entra sem aceite (needs_acceptance: true)
   - e-mail aceite-antigo@exemplo.com → aceitou «beta-0» (needs_acceptance: true)
   - e-mail aceite-falha@exemplo.com → como reaceitar, e o aceite responde 500
   - POST /api/users/me/legal-acceptance { terms_version, privacy_version }, com login:
     grava a versão e a hora; sem versões → 400; versão antiga → 400; 200 { legal }
   Nota do check-in (PR 27), com login:
   - GET/POST/DELETE /api/users/me/note-consent. POST só com { consent: true }.
     DELETE grava «não» e apaga as notas guardadas da pessoa (notes_deleted).
   - Quem entra pelo login começa com «sim» (para os cenários antigos com nota);
     conta criada no cadastro e os e-mails primeira-vez@exemplo.com e
     escolha-falha@exemplo.com começam sem resposta (a pergunta aparece);
     nao-guarda@exemplo.com começa com «não».
   - e-mail escolha-falha@exemplo.com → POST e DELETE respondem 500.
   - POST /api/checkins só guarda a nota com «sim» e responde note_saved.
   Lembretes e novidades (PR 29), com login:
   - GET/PUT /api/users/me/notification-preferences ({ reminders?, news? },
     só true/false). Tudo começa sem escolha. avisos-falha@exemplo.com → PUT 500.
   Excluir conta (PR 26): DELETE /api/users/me com { password }:
   - sem senha → 400 password_required; senha "errada" → 403 wrong_password;
     senha "muitas" → 429 too_many_attempts; admin@exemplo.com → 403
     admin_account; excluir-falha@exemplo.com → 500; o resto apaga a conta
     (depois disso, o token antigo responde 401 session_ended).
   Sessão conferida a cada pedido (PR 26 do servidor):
   - e-mail sessao-encerrada@exemplo.com → entra, e todo pedido com login
     responde 401 code session_ended «Sessão encerrada. Entre de novo.»
   - e-mail sessao-indisponivel@exemplo.com → entra, e todo pedido com login
     responde 503 code auth_unavailable

   Comunidade (PR 18 do servidor), tudo com login:
   - e-mail sem-idade@exemplo.com → 403 com code adult_confirmation_required em
     toda a comunidade (menos a área da equipe, que tem a própria regra)
   - GET /api/communities → lista; GET /api/communities/:slug → { community, ranking, posts, access }
   - o post 50 é sempre de quem está logado (o site não mostra «Denunciar» nele);
     com autor@exemplo.com ele vem escondido (hidden: true, hidden_reason "perigoso"),
     sem contagem de denúncias, como no servidor. Os outros não veem post escondido.
   - POST .../posts/:postId/report com { reason, details? }: motivo fora da lista → 400;
     o próprio post → 400; segunda denúncia do mesmo post → 409; o resto → 201.
     O mock não lê o comentário para achar crise: o sinal vem só do cenário.
   Cenários da comunidade (?cenario= na página):
   - comunidade-indisponivel  503 ao abrir (e na denúncia), como sem a migração 005
   - comentarios do post (PR 50): ?cenario=comentarios-crise, comentarios-limite, comentarios-indisponivel, comentarios-erro, comentarios-vazios, comentarios-escondido, comentarios-denuncia-crise, comentarios-denuncia-nao-enviada e comentarios-apoio-proprio.
    - comunidade-erro          500 ao abrir
   - comunidade-vazia         sem posts
   - comunidade-fechada       access.can_read_forum false, sem posts
   - denuncia-crise           201 com reported: true e crisis: true (comentário não guardado)
   - denuncia-crise-nao-enviada 200 com reported: false e crisis: true
   - denuncia-indisponivel    503 na denúncia
   - denuncia-erro            500 na denúncia
   - denuncia-lenta           espera 4 segundos e registra
   - idade-crise              com sem-idade@: 200 com crisis: true e saved: false (o portão
                              18+ responde a ajuda antes do 403)
   Área da equipe (só admin@exemplo.com; os outros → 403 «Esta area esta disponivel apenas para o admin.»):
   - GET /api/communities/admin/hidden-posts → posts escondidos (prioridade alta primeiro;
     um com repeat_reporter_alert). Vem username e user_id, como no servidor: a tela não mostra.
   - POST /api/communities/admin/posts/:id/restore → { restored: true }; não escondido → 409
   - DELETE /api/communities/admin/posts/:id → { deleted: true }; não existe → 404
   - ?cenario=equipe-vazia (lista vazia), equipe-indisponivel (503), equipe-erro-acao (500 na ação)

    Maratona da comunidade (?cenario= na página; sem migração 017 o servidor responde 503):
    - GET /api/community-missions/:slug → { marathons, can_create }
    - POST /api/community-missions/:slug → cria e já entra; crise primeiro, nada gravado
    - GET /api/community-missions/:slug/:id → { marathon, group, me } (só contagens do grupo)
    - POST .../:id/join → entra; POST .../:id/checkin → registra o dia (tabela própria)
    - ?cenario=maratona-503 (503 calmo), maratona-vazia, maratona-antes,
      maratona-encerrada, maratona-cheia, maratona-ja-criou,
      maratona-registro-erro, maratona-crise, maratona-sem-missao, maratona-erro,
      maratona-por-fazer (participante, dia por registrar), maratona-dia-feito
      (participante, dia registrado) e maratona-convite
      (antes de começar, sem participar, para ver o botão entrar)

   Chat do Duo/Rival (PRs 32 a 35 do servidor; ?cenario= na página):
   - GET /api/messages/:missionId → { mission_id, messages } (só com par ativo;
     sem par, lista vazia; missão de outra pessoa → 403)
   - POST /api/messages { mission_id, content } → 201 { message }; vazio ou
     não texto → 400; acima de 280 → 400; sem par → 400
   - POST /api/messages/:id/report { reason, details? } → 201; motivo fora da lista → 400
   - POST /api/messages/:missionId/block → 200 { blocked: true }; depois disso a
     missão do cenário fica em Solo
   - GET /api/messages/admin/reports → só admin@exemplo.com; os outros → 403
   O mock não lê a mensagem para achar crise: o sinal vem só do cenário.
   - chat               Duo com Ana, 3 mensagens de exemplo
   - chat-vazio         Duo com Ana, sem mensagens
   - chat-sem-par       Solo (a conversa não abre)
   - chat-parceiro      Duo na missão da Ana (bloquear avisa que você sai da missão)
   - chat-crise         o envio responde crisis: true (nada é gravado)
   - chat-429           o envio responde 429 (limite da hora)
   - chat-lento         o envio espera 8 segundos e grava
   - chat-erro / chat-503   abrir a conversa responde 500 / 503
   - chat-denuncia-409 / chat-denuncia-erro / chat-denuncia-crise
   - chat-bloqueio-erro / chat-bloqueio-503
   - equipe-chat-503    a lista de denúncias do chat responde 503
   Avisos de mensagem: GET/PUT /api/users/me/notification-preferences com «messages».

   Pessoas bloqueadas (rotas novas; o servidor de verdade ainda não tem):
   - GET /api/users/me/blocks → { blocks: [{ block_id, username, created_at }] },
     só quem eu bloqueei, do mais recente ao mais antigo. Sem e-mail e sem
     o id da pessoa.
   - DELETE /api/users/me/blocks/:blockId → 200 { unblocked: true } também
     quando a linha não existe ou é de outra pessoa (a linha dela fica).
   - id inválido → 400. Sem token → 401. 429 e 503 nos cenários abaixo.
   - só responde se a origem for localhost, 127.0.0.1 ou [::1]. Fora disso,
     404 e não apaga nada.
   - ?cenario=bloqueados-vazio, bloqueados-erro (500), bloqueados-503,
     bloqueados-429, bloqueados-lento (espera e devolve a lista)
   - ?cenario=desbloqueio-erro, desbloqueio-503, desbloqueio-429,
     desbloqueio-lento (espera e só então desbloqueia)
   Os apelidos daqui são de teste. Pessoa Leste e Pessoa Oeste não são gente real.

   Convite por link (PR 38 do servidor; ?cenario= na página):
   - POST /api/invites { mission_id, kind } → 201 { invite, token } (token de teste)
   - DELETE /api/invites/:id → { canceled: true }
   - POST /api/invites/preview { token } e /accept { token, mission_id? }
     (o token vai no corpo; o mock recusa token na URL)
   - convite-rival      a prévia é de Rival
   - convite-usado / convite-vencido / convite-cancelado / convite-proprio
   - convite-em-par / convite-bloqueado / convite-menor / convite-503
   - convite-cancelar-erro   o cancelamento responde 500
   Placar: /score devolve também points (10 por dia, como o PR 37).

   Isto não vale no servidor de verdade. São só atalhos deste arquivo.
   Os nomes daqui são de teste. Par Teste não é uma pessoa real. */

var http = require("http");
var crypto = require("crypto");

var PORTA = 3000;
if (/^[0-9]+$/.test(String(process.env.NEXUS_MOCK_PORTA || ""))) {
  PORTA = Number(process.env.NEXUS_MOCK_PORTA);
}
var ESPERA_LENTA_MS = 4000;
var ESPERA_MISSAO_MS = 8000;
var MS_DIA = 24 * 60 * 60 * 1000;
var emailsUsados = { "repetido@exemplo.com": true };
var nomesUsados = { repetido: true };
var usuarios = {};
/* Recuperação local: chave de uso único e 5 erros por e-mail travam 15 min. */
var chavesRecuperacaoUsadas = {};
var tentativasRecuperacao = {};
var proximaChaveRecuperacao = 0;
var proximaMissao = 2;
var LIMITE_MISSOES_MOCK = 3;
var proximoUsuario = 1;

var CENARIO_POR_EMAIL = {
  "descricao-dona@exemplo.com": "descricao-dona",
  "descricao-dona-vazia@exemplo.com": "descricao-dona-vazia",
  "descricao-par@exemplo.com": "descricao-par",
  "descricao-solo@exemplo.com": "descricao-solo",
  "descricao-solo-vazia@exemplo.com": "descricao-solo-vazia",
  "descricao-rival@exemplo.com": "descricao-rival",
  "descricao-dona-antigo@exemplo.com": "descricao-dona-antigo",
  "descricao-par-antigo@exemplo.com": "descricao-par-antigo",
  "nao-registrado@exemplo.com": "nao-registrado",
  "registrado@exemplo.com": "registrado",
  "duo@exemplo.com": "duo",
  "duo-sem@exemplo.com": "duo-sem",
  "esperando@exemplo.com": "esperando",
  "vazio@exemplo.com": "vazio",
  "erro-hoje@exemplo.com": "erro",
  "recuperacao@exemplo.com": "recuperacao",
  "falta-1@exemplo.com": "falta-1",
  "falta-3@exemplo.com": "falta-3",
  "recuperacao-zero@exemplo.com": "recuperacao-zero",
  "falta-antiga@exemplo.com": "falta-antiga",
  "sem-campo@exemplo.com": "sem-campo",
  "solo@exemplo.com": "solo",
  "duo-esperando@exemplo.com": "duo-esperando",
  "duo-com-par@exemplo.com": "duo-com-par",
  "rival-placar@exemplo.com": "rival-placar",
  "convite-indisponivel@exemplo.com": "convite-indisponivel",
  "link-fake@exemplo.com": "link-fake",
  "academia@exemplo.com": "academia",
  "estudo@exemplo.com": "estudo",
  "terminada@exemplo.com": "terminada",
  "fim-30@exemplo.com": "fim-30",
  "fim-27@exemplo.com": "fim-27",
  "fim-status@exemplo.com": "fim-status",
  "fim-7@exemplo.com": "fim-7",
  "fim-14@exemplo.com": "fim-14",
  "meio-7@exemplo.com": "meio-7",
  "extend-erro@exemplo.com": "extend-erro",
  "inativa@exemplo.com": "inativa",
  "erro-registro@exemplo.com": "erro-registro",
  "nota-servidor@exemplo.com": "nota-servidor",
  "dois-seguidos@exemplo.com": "dois-seguidos",
  "quatro-usados@exemplo.com": "quatro-usados",
  "sem-restante@exemplo.com": "sem-restante",
  "ignora-difficult@exemplo.com": "ignora-difficult",
  "so-is-difficult@exemplo.com": "so-is-difficult",
  "post-seguidos@exemplo.com": "post-seguidos",
  "post-crise@exemplo.com": "post-crise",
  "post-quatro@exemplo.com": "post-quatro",
  "quatro-e-seguidos@exemplo.com": "quatro-e-seguidos",
  "dia-livre@exemplo.com": "dia-livre",
  "semana-livre@exemplo.com": "semana-livre",
  "convidado-zero@exemplo.com": "convidado-zero",
  "convidado-com-dias@exemplo.com": "convidado-com-dias",
  "convidado-dia1@exemplo.com": "convidado-dia1",
  "dona-do-duo@exemplo.com": "dona-do-duo",
  "solo-com-dias@exemplo.com": "solo-com-dias",
  "ex-par-zero@exemplo.com": "ex-par-zero",
  "ex-par-com-dias@exemplo.com": "ex-par-com-dias"
};

/* Dias da missão, como lib/mission-days.js do servidor (relógio deste processo). */
var MSG_DIAS_FORMATO = "Escolha os dias da missão de segunda (1) a domingo (7), sem repetir.";
var MSG_DIAS_MINIMO = "Escolha pelo menos 3 dias da missão por semana.";
var MSG_DIA_LIVRE = "Hoje é dia livre na sua missão, não precisa de check-in. O próximo é no dia da missão.";

function validarDias(valor) {
  if (valor === undefined || valor === null) return { ok: true, valor: null };
  if (!Array.isArray(valor) || !valor.every(function (d) { return typeof d === "number" && Math.floor(d) === d && d >= 1 && d <= 7; })) {
    return { ok: false, erro: MSG_DIAS_FORMATO };
  }
  var unicos = {};
  valor.forEach(function (d) { unicos[d] = true; });
  if (Object.keys(unicos).length !== valor.length) return { ok: false, erro: MSG_DIAS_FORMATO };
  if (valor.length < 3) return { ok: false, erro: MSG_DIAS_MINIMO };
  return { ok: true, valor: valor.slice().sort(function (a, b) { return a - b; }) };
}

function semanaDe(data) {
  var d = data.getDay();
  return d === 0 ? 7 : d;
}

/* (dia) => true quando o Dia N é dia da missão. Sem dias (ou os 7): sempre. */
function verificadorDe(missao) {
  var dias = Array.isArray(missao.mission_weekdays) ? missao.mission_weekdays : null;
  if (!dias || dias.length >= 7) return function () { return true; };
  var dia1 = semanaDe(new Date(missao.started_at));
  return function (n) {
    var semana = (((dia1 - 1 + n - 1) % 7) + 7) % 7 + 1;
    return dias.indexOf(semana) !== -1;
  };
}

function camposDosDias(missao, dia) {
  var dias = Array.isArray(missao.mission_weekdays) && missao.mission_weekdays.length < 7 ? missao.mission_weekdays : null;
  return {
    today_is_mission_day: verificadorDe(missao)(dia),
    mission_weekdays: dias
  };
}

function faixaDeDias(ate, pular) {
  var lista = [];
  var fora = {};
  var dia;
  (pular || []).forEach(function (n) { fora[n] = true; });
  for (dia = 1; dia <= ate; dia++) {
    if (!fora[dia]) lista.push(dia);
  }
  return lista;
}

var CENARIOS = {
  /* Exemplo local: day 3 veio do servidor. O bloco de 24 h desta missão seria 1. */
  "dia-calendario": { dia: 1, feitos: [], diaServidor: 3, titulo: "Ler uma página por dia", minimo: "Uma página" },
  /* Chat (base: Duo com Ana, dia 5). */
  "chat": { dia: 5, feitos: [1, 2, 3, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2, 3], chat: true },
  "chat-vazio": { dia: 5, feitos: [1, 2, 3, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2], chat: true, chatVazio: true },
  "chat-sem-par": { dia: 5, feitos: [1, 2, 3, 4], chat: true },
  "chat-parceiro": { dia: 5, feitos: [1, 2, 3, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2, 3], chat: true, souParceiro: true },
  /* Duo por convite, do lado do convidado: a missão é do par, que tem registros. */
  "convidado-zero": { dia: 5, feitos: [], dificeis: [], restantes: 4, modo: "parceiro", parNome: "Ana", parFeitos: [1, 2, 3, 5], parDificeis: [2, 5], souParceiro: true },
  "convidado-com-dias": { dia: 5, feitos: [2, 4], dificeis: [4], restantes: 3, modo: "parceiro", parNome: "Ana", parFeitos: [1, 2, 3, 5], parDificeis: [2, 5], souParceiro: true },
  "convidado-dia1": { dia: 1, feitos: [], dificeis: [], restantes: 4, modo: "parceiro", parNome: "Ana", parFeitos: [1], parDificeis: [1], souParceiro: true },
  "dona-do-duo": { dia: 5, feitos: [2, 4], dificeis: [4], restantes: 3, modo: "parceiro", parNome: "Ana", parFeitos: [1, 2, 3, 5], parDificeis: [2, 5] },
  "solo-com-dias": { dia: 5, feitos: [2, 4], dificeis: [4], restantes: 3 },
  /* Descrição da missão (PRs 101 e 102 do servidor): só o dono a recebe e a
     escreve. Nas contas «antigo», o servidor de antes: o par recebe e escreve. */
  "descricao-dona": { dia: 5, feitos: [2, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2], contexto: "Texto da dona da missão." },
  "descricao-dona-vazia": { dia: 5, feitos: [2, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2] },
  "descricao-par": { dia: 5, feitos: [2, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2], souParceiro: true, contexto: "Texto da dona da missão." },
  "descricao-solo": { dia: 5, feitos: [2, 4], contexto: "Texto de quem está em Solo." },
  "descricao-solo-vazia": { dia: 5, feitos: [2, 4], titulo: "Projeto" },
  "descricao-rival": { dia: 5, feitos: [2, 4], modo: "rival", parNome: "Ana", parFeitos: [1, 2], contexto: "Texto de quem está em Rival." },
  "descricao-dona-antigo": { dia: 5, feitos: [2, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2], contexto: "Texto da dona da missão.", servidorAntigo: true },
  "descricao-par-antigo": { dia: 5, feitos: [2, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2], souParceiro: true, contexto: "Texto da dona da missão.", servidorAntigo: true },
  /* O par saiu e a missão ficou Solo para quem tinha aceitado: os registros dele
     continuam na missão, e o progresso do servidor ainda os devolve. */
  "ex-par-zero": { dia: 5, feitos: [], dificeis: [], restantes: 4, modo: "parceiro", parNome: "Ana", parFeitos: [1, 2, 3, 5], parDificeis: [2, 5], souParceiro: true, parSaiu: true },
  "ex-par-com-dias": { dia: 5, feitos: [2, 4], dificeis: [4], restantes: 3, modo: "parceiro", parNome: "Ana", parFeitos: [1, 2, 3, 5], parDificeis: [2, 5], souParceiro: true, parSaiu: true },
  "chat-crise": { dia: 5, feitos: [1, 2, 3, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2], chat: true },
  "chat-429": { dia: 5, feitos: [1, 2, 3, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2], chat: true },
  "chat-lento": { dia: 5, feitos: [1, 2, 3, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2], chat: true },
  "chat-erro": { dia: 5, feitos: [1, 2, 3, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2], chat: true },
  "chat-503": { dia: 5, feitos: [1, 2, 3, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2], chat: true },
  "chat-denuncia-409": { dia: 5, feitos: [1, 2, 3, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2], chat: true },
  "chat-denuncia-erro": { dia: 5, feitos: [1, 2, 3, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2], chat: true },
  "chat-denuncia-crise": { dia: 5, feitos: [1, 2, 3, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2], chat: true },
  "chat-bloqueio-erro": { dia: 5, feitos: [1, 2, 3, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2], chat: true },
  "chat-bloqueio-503": { dia: 5, feitos: [1, 2, 3, 4], modo: "parceiro", parNome: "Ana", parFeitos: [1, 2], chat: true },
  "nao-registrado": { dia: 4, feitos: [1, 3], dificeis: [1, 2], restantes: 2 },
  registrado: { dia: 4, feitos: [1, 3, 4], dificeis: [1, 2], restantes: 2, nota: "Li a página combinada." },
  "dificil-hoje": { dia: 4, feitos: [1, 3, 4], dificeis: [2, 4], restantes: 2, nota: "Li meia página, devagar." },
  duo: { dia: 4, feitos: [1, 3], dificeis: [1, 2], restantes: 2, modo: "parceiro", parFeitos: [1, 2, 3, 4] },
  "duo-sem": { dia: 4, feitos: [1, 3], dificeis: [1, 2], restantes: 2, modo: "parceiro", parFeitos: [1, 2] },
  esperando: { dia: 4, feitos: [1, 3], dificeis: [1, 2], restantes: 2, esperando: true },
  recuperacao: { dia: 4, feitos: [1, 2], dificeis: [2], restantes: 3 },
  "falta-1": { dia: 4, feitos: [1, 2], dificeis: [2], restantes: 3 },
  "falta-3": { dia: 6, feitos: [1, 2], dificeis: [2], restantes: 3 },
  "recuperacao-zero": { dia: 8, feitos: [1, 2, 3, 4, 5, 6], dificeis: [1, 3, 5, 6], restantes: 0 },
  "recuperacao-sem-numero": { dia: 4, feitos: [1, 2], omitirDificeis: true, omitirMissedDays: true },
  "recuperacao-sem-fato": { dia: 4, feitos: [1, 2], dificeis: [2], restantes: 3, omitirMissedDays: true, omitirAntes: true, omitirOntem: true },
  "recuperacao-seguidos": {
    dia: 4,
    feitos: [1],
    dificeis: [1],
    restantes: 3,
    forcarSequencia: {
      recovery_needed: true,
      missed_yesterday: true,
      missed_days: 2,
      today_done: false,
      difficult_days: [2, 3],
      difficult_days_used: 2,
      difficult_days_remaining: 2
    }
  },
  "recuperacao-sem-minimo": { dia: 4, feitos: [1, 2], dificeis: [2], restantes: 3, minimo: "" },
  "recuperacao-minusculo": { dia: 4, feitos: [1, 2], dificeis: [2], restantes: 3, minimo: "uma página" },
  "falta-antiga": { dia: 5, feitos: [1, 2, 4], dificeis: [1], restantes: 3 },
  "recuperacao-sem-antes": { dia: 6, feitos: [1, 2], dificeis: [2], restantes: 3, omitirAntes: true },
  "recuperacao-contagem-zero": {
    dia: 4,
    feitos: [1, 2],
    dificeis: [2],
    restantes: 3,
    forcarSequencia: {
      recovery_needed: true,
      missed_yesterday: true,
      missed_days: 1,
      missed_days_before_today: 0,
      today_done: false
    }
  },
  "recuperacao-contagem-some": {
    dia: 4,
    feitos: [1, 2, 3],
    dificeis: [2],
    restantes: 3,
    forcarSequencia: {
      recovery_needed: true,
      missed_yesterday: false,
      missed_days: 0,
      missed_days_before_today: 0,
      today_done: false
    }
  },
  "recuperacao-negativo": {
    dia: 4,
    feitos: [1, 2, 3],
    dificeis: [2],
    restantes: 3,
    forcarSequencia: {
      recovery_needed: true,
      missed_yesterday: false,
      missed_days: 0,
      missed_days_before_today: -1,
      today_done: false
    }
  },
  "sem-campo": { dia: 4, feitos: [1, 3], omitirDificeis: true, ignoraDifficult: true },
  estudo: { dia: 4, feitos: [1, 3], dificeis: [1, 2], restantes: 2 },
  academia: {
    dia: 4,
    feitos: [1, 3],
    dificeis: [1, 2],
    restantes: 2,
    categoria: "fitness",
    titulo: "Treinar no horário combinado",
    minimo: "Uma série",
    porque: "Quero manter o combinado"
  },
  lento: { dia: 4, feitos: [1, 3], dificeis: [1, 2], restantes: 2, espera: true },
  "erro-registro": { dia: 4, feitos: [1, 3], dificeis: [1, 2], restantes: 2, erroPost: 500 },
  "nota-servidor": { dia: 4, feitos: [1, 3], dificeis: [1, 2], restantes: 2, erroPost: "prova" },
  repetido: { dia: 4, feitos: [1, 3], dificeis: [1, 2], restantes: 2, postJaFeito: true },
  terminada: { dia: 31, feitos: [1, 3], dificeis: [1], restantes: 3 },
  "fim-30": { dia: 31, feitos: faixaDeDias(30), dificeis: [], restantes: 4, omitirDificeis: true },
  "fim-27": { dia: 31, feitos: faixaDeDias(30, [8, 16, 24]), dificeis: [], restantes: 4, omitirDificeis: true },
  "fim-status": { dia: 12, feitos: faixaDeDias(10), status: "completed", dificeis: [], restantes: 4, omitirDificeis: true },
  /* Missões de 7 e 14 dias no fim (auditoria de 06/12, item 6): o título usa a duração. */
  "fim-7": { dia: 8, duracao: 7, feitos: faixaDeDias(7, [3]), dificeis: [], restantes: 4, omitirDificeis: true },
  "fim-14": { dia: 15, duracao: 14, feitos: faixaDeDias(14), dificeis: [], restantes: 4, omitirDificeis: true },
  /* Caso negado: missão de 7 dias ainda no meio (Dia 5) não abre o fim. */
  "meio-7": { dia: 5, duracao: 7, feitos: faixaDeDias(4), dificeis: [], restantes: 4, omitirDificeis: true },
  "extend-erro": { dia: 31, feitos: faixaDeDias(30), dificeis: [], restantes: 4, omitirDificeis: true, erroExtend: true },
  inativa: { dia: 4, feitos: [1], dificeis: [1], restantes: 3, status: "waiting" },
  "sem-porque": { dia: 4, feitos: [1, 3], dificeis: [1, 2], restantes: 2, porque: "" },
  "dois-seguidos": { dia: 4, feitos: [1, 2, 3], dificeis: [2, 3], restantes: 2 },
  "quatro-usados": { dia: 8, feitos: [1, 3, 5, 7], dificeis: [1, 3, 5, 7], restantes: 0 },
  "sem-restante": { dia: 4, feitos: [1, 3], dificeis: [1] },
  "ignora-difficult": { dia: 4, feitos: [1, 3], dificeis: [1, 2], restantes: 2, ignoraDifficult: true },
  "so-is-difficult": { dia: 4, feitos: [1, 3], dificeis: [1, 2], restantes: 2, respostaColuna: true },
  "post-seguidos": { dia: 4, feitos: [1, 3], dificeis: [1], restantes: 3, erroPost: "seguidos" },
  "post-crise": { dia: 4, feitos: [1, 3], dificeis: [1, 2], restantes: 2, crisePost: true },
  "post-quatro": { dia: 5, feitos: [1, 3], dificeis: [1, 3], restantes: 2, erroPost: "quatro" },
  "quatro-e-seguidos": { dia: 6, feitos: [1, 2, 3, 4, 5], dificeis: [2, 3, 4, 5], restantes: 0 },
  /* diasRelativos: dias da missão contados a partir do dia da semana de hoje
     (0 = hoje). Os feitos são os dias da missão antes de hoje; o primeiro é difícil. */
  "dia-livre": { dia: 10, diasRelativos: [1, 3, 5], feitos: [], dificeis: [], restantes: 3 },
  /* Trilha de luz (prints e checagem). livres: dias que caem em dia livre
     (o mesmo dia da semana a cada 7). Sem feitos automáticos. */
  "trilha-dia1": { dia: 1, feitos: [], dificeis: [], restantes: 4 },
  "trilha-meio": { dia: 14, livres: [12], feitos: [1, 2, 3, 4, 6, 7, 8, 10, 11, 13], dificeis: [6], restantes: 3 },
  "trilha-feito": { dia: 14, livres: [12], feitos: [1, 2, 3, 4, 6, 7, 8, 10, 11, 13, 14], dificeis: [6], restantes: 3 },
  "trilha-66": {
    dia: 40,
    duracao: 66,
    feitos: [1, 2, 3, 4, 6, 7, 8, 10, 11, 13, 14, 15, 16, 17, 18, 20, 21, 22, 24, 25, 27, 28, 29, 30, 31, 32, 34, 35, 36, 37, 38, 39],
    dificeis: [6],
    restantes: 2
  },
  "dias-erro": { dia: 14, livres: [12], feitos: [1, 2, 3, 4, 6, 7, 8, 10, 11, 13], dificeis: [6], restantes: 3, erroProgresso: true },
  "duo-feito": { dia: 4, feitos: [1, 3, 4], dificeis: [1, 2], restantes: 2, modo: "parceiro", parNome: "Ana", parFeitos: [1, 2] },
  "fim-misto": { dia: 31, livres: [12], feitos: [1, 2, 3, 4, 6, 7, 8, 10, 11, 13, 14, 15, 16, 17, 18, 20, 21, 22, 24, 25, 27, 28, 29, 30], dificeis: [6, 20], restantes: 2 },
  "semana-livre": { dia: 10, diasRelativos: [0, 2, 4], feitos: [], dificeis: [], restantes: 3 },
  /* Ana é um nome de exemplo. Não é uma pessoa real. Os dias também são fictícios. */
  solo: { dia: 4, feitos: [1, 3], dificeis: [1, 2], restantes: 2 },
  "missoes-varias": { dia: 4, feitos: [1, 3], dificeis: [1], restantes: 2 },
  "duo-esperando": { dia: 4, feitos: [1, 3], dificeis: [1, 2], restantes: 2, aguardando: "duo" },
  "duo-com-par": {
    dia: 4,
    feitos: [1, 3],
    dificeis: [1, 2],
    restantes: 2,
    modo: "parceiro",
    parNome: "Ana",
    parFeitos: [1, 2]
  },
  "rival-placar": {
    dia: 6,
    feitos: [1, 3, 5],
    dificeis: [1],
    restantes: 3,
    modo: "rival",
    parNome: "Ana",
    parFeitos: [1, 2, 3, 4, 6]
  },
  "convite-indisponivel": { dia: 4, feitos: [1, 3], dificeis: [1, 2], restantes: 2 },
  "link-fake": { dia: 4, feitos: [1, 3], dificeis: [1, 2], restantes: 2, aguardando: "duo" },
  vazio: { vazio: true },
  erro: { erro: true }
};

/* Registro feito neste processo, por e-mail e cenário. Só para o Hoje
   mostrar o dia cumprido depois do POST. Não é o banco de verdade. */
var registroDoCenario = {};
/* Dias somados por POST /extend neste processo. Não é o banco de verdade. */
var extensoes = {};

function chavePublicaVapid() {
  var par = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  var jwk = par.publicKey.export({ format: "jwk" });
  var x = Buffer.from(jwk.x, "base64url");
  var y = Buffer.from(jwk.y, "base64url");
  return Buffer.concat([Buffer.from([4]), x, y]).toString("base64url");
}

var CHAVE_PUBLICA = chavePublicaVapid();

/* ---------- Convite por link (só teste local) ---------- */
var convitesMock = [];
var CONVITE_TEXTOS = {
  criado: "Convite criado. O link vale por 7 dias e só pode ser usado uma vez.",
  usado: "Este convite já foi usado.",
  naoEncontrado: "Convite não encontrado. Confira o link.",
  vencido: "Este convite venceu. Peça um novo a quem convidou.",
  cancelado: "Este convite foi cancelado. Peça um novo a quem convidou.",
  proprio: "Você não pode aceitar o seu próprio convite.",
  emPar: "Você já está num Duo ou Rival ativo. Saia dele antes de aceitar outro convite.",
  bloqueado: "Não foi possível aceitar este convite.",
  menor: "O Duo e o Rival são só para maiores de 18 anos.",
  indisponivel: "O convite ainda não está disponível. Tente de novo mais tarde.",
  erro: "Não deu para concluir agora. Tente de novo daqui a pouco.",
  soSolo: "Só dá para convidar numa missão Solo ativa."
};

function tokenDeTeste() {
  return crypto.randomBytes(32).toString("base64url");
}

function responderConvite(req, url, corpo) {
  var acesso = autorizar(req);
  if (acesso.status !== 200) return negar(acesso);
  var cenario = nomeDoCenario(req);
  if (/token=/.test(req.url)) return { status: 400, dados: { error: "O token vai no corpo, nunca na URL." } };
  if (cenario === "convite-503") return { status: 503, dados: { error: CONVITE_TEXTOS.indisponivel } };
  var agora = Date.now();

  if (url === "/api/invites" && req.method === "POST") {
    if (!corpo || (corpo.kind !== "duo" && corpo.kind !== "rival")) return { status: 400, dados: { error: "Escolha Duo ou Rival." } };
    if (cenario === "convite-nao-solo") return { status: 409, dados: { error: CONVITE_TEXTOS.soSolo } };
    var token = tokenDeTeste();
    var convite = { id: convitesMock.length + 1, kind: corpo.kind, token: token, dono: acesso.email, expires_at: new Date(agora + 7 * MS_DIA).toISOString(), cancelado: false };
    convitesMock.push(convite);
    return { status: 201, dados: { invite: { id: convite.id, kind: convite.kind, expires_at: convite.expires_at }, token: token, message: CONVITE_TEXTOS.criado } };
  }
  var cancelar = url.match(/^\/api\/invites\/(\d+)$/);
  if (cancelar && req.method === "DELETE") {
    if (cenario === "convite-cancelar-erro") return { status: 500, dados: { error: CONVITE_TEXTOS.erro } };
    var alvo = convitesMock.find(function (c) { return String(c.id) === cancelar[1] && c.dono === acesso.email; });
    if (!alvo) return { status: 404, dados: { error: CONVITE_TEXTOS.naoEncontrado } };
    alvo.cancelado = true;
    return { status: 200, dados: { canceled: true, message: "Convite cancelado." } };
  }
  if ((url === "/api/invites/preview" || url === "/api/invites/accept") && req.method === "POST") {
    var t = corpo && typeof corpo.token === "string" ? corpo.token : "";
    if (!/^[A-Za-z0-9_-]{43}$/.test(t)) return { status: 404, dados: { error: CONVITE_TEXTOS.naoEncontrado } };
    if (cenario === "convite-usado") return { status: 409, dados: { error: CONVITE_TEXTOS.usado } };
    if (cenario === "convite-vencido") return { status: 410, dados: { error: CONVITE_TEXTOS.vencido } };
    if (cenario === "convite-cancelado") return { status: 410, dados: { error: CONVITE_TEXTOS.cancelado } };
    if (cenario === "convite-proprio") return { status: 400, dados: { error: CONVITE_TEXTOS.proprio } };
    var achado = convitesMock.find(function (c) { return c.token === t; });
    if (achado && achado.cancelado) return { status: 410, dados: { error: CONVITE_TEXTOS.cancelado } };
    var tipo = achado ? achado.kind : (cenario === "convite-rival" ? "rival" : "duo");
    if (url === "/api/invites/preview") {
      return { status: 200, dados: { invite: { kind: tipo, owner_name: "Ana", title: "Ler uma página por dia", category: "aprendizagem", expires_at: new Date(agora + 6 * MS_DIA).toISOString() } } };
    }
    if (cenario === "convite-em-par") return { status: 409, dados: { error: CONVITE_TEXTOS.emPar } };
    if (cenario === "convite-bloqueado") return { status: 403, dados: { error: CONVITE_TEXTOS.bloqueado } };
    if (cenario === "convite-menor") return { status: 403, dados: { error: CONVITE_TEXTOS.menor, code: "adult_confirmation_required", adult_confirmation_required: true } };
    if (achado) achado.cancelado = true;
    return { status: 200, dados: { accepted: true, kind: tipo, mission_id: 7, message: tipo === "rival" ? "Pronto. Vocês agora estão em Rival." : "Pronto. Vocês agora estão em Duo." } };
  }
  return { status: 404, dados: { error: "Não encontrado." } };
}

/* ---------- Chat do Duo/Rival (só teste local) ---------- */
var chatMensagens = {};
var chatBloqueados = {};
var chatDenuncias = [];
var chatProximoId = 100;
var CHAT_MOTIVOS = ["perigoso", "ofensa", "improprio", "spam", "outro"];
var CHAT_CRISE = "Sua mensagem não foi enviada. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo.";

function horaDeHoje(h, m) {
  var d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

function mensagensDoChat(email, nome, usuario, pacote) {
  var chave = email + "|" + nome;
  if (!chatMensagens[chave]) {
    var spec = CENARIOS[nome] || {};
    var par = (pacote && pacote.mission && (spec.souParceiro ? pacote.mission.user_name : pacote.mission.partner_name)) || "Ana";
    chatMensagens[chave] = spec.chatVazio ? [] : [
      { id: 1, mission_id: 7, sender_name: par, content: "Li as duas páginas antes do almoço. E você?", created_at: horaDeHoje(9, 12) },
      { id: 2, mission_id: 7, sender_name: usuario.username, content: "Ainda não. Leio à noite.", created_at: horaDeHoje(9, 20) },
      { id: 3, mission_id: 7, sender_name: par, content: "Combinado. Me conta depois.", created_at: horaDeHoje(9, 21) }
    ];
  }
  return chatMensagens[chave];
}

function temParNoChat(missao) {
  return !!missao && (missao.mode === "parceiro" || missao.mode === "rival") && !!missao.partner_name && missao.status === "active";
}

function responderChat(req, url, corpo) {
  var acesso = autorizar(req);
  if (acesso.status !== 200) return negar(acesso);
  var email = acesso.email;
  var usuario = usuarios[email];
  var cenario = nomeDoCenario(req);
  var pacote = cenario && CENARIOS[cenario] ? montarCenario(cenario, usuario) : null;
  var missao = pacote && pacote.mission ? pacote.mission : null;

  if (url === "/api/messages/admin/reports" && req.method === "GET") {
    if (email !== "admin@exemplo.com") return { status: 403, dados: { error: "Esta area esta disponivel apenas para o admin." } };
    if (cenario === "equipe-chat-503") return { status: 503, dados: { error: "A moderação do chat ainda não está disponível: falta aplicar a migração 011." } };
    var exemplo = [{ id: 1, message_id: 3, excerpt: "Combinado. Me conta depois.", reason: "spam", reason_label: "Propaganda ou spam", details: null, created_at: horaDeHoje(9, 30) }];
    return { status: 200, dados: { reports: chatDenuncias.concat(exemplo) } };
  }

  var conversa = url.match(/^\/api\/messages\/(\d+)$/);
  if (conversa && req.method === "GET") {
    if (cenario === "chat-erro") return { status: 500, dados: { error: "Erro ao obter mensagens." } };
    if (cenario === "chat-503") return { status: 503, dados: { error: "Esta parte ainda não está disponível." } };
    if (!missao || String(missao.id) !== conversa[1]) return { status: 403, dados: { error: "Sem acesso a esta missao." } };
    var lista = temParNoChat(missao) ? mensagensDoChat(email, cenario, usuario, pacote) : [];
    return { status: 200, dados: { mission_id: Number(conversa[1]), messages: lista } };
  }

  if (url === "/api/messages" && req.method === "POST") {
    var conteudo = corpo && corpo.content;
    if (cenario === "chat-crise") return { status: 200, dados: { sent: false, crisis: true, crisis_level: "alto", message: CHAT_CRISE } };
    if (conteudo != null && typeof conteudo !== "string") return { status: 400, dados: { error: "A mensagem precisa ser um texto. Escreva de novo e envie." } };
    var texto = (conteudo || "").trim();
    if (!texto || !corpo.mission_id) return { status: 400, dados: { error: "mission_id e content sao obrigatorios." } };
    if (Array.from(texto).length > 280) return { status: 400, dados: { error: "A mensagem passou de 280 caracteres. Encurte um pouco e envie de novo." } };
    if (!missao || String(missao.id) !== String(corpo.mission_id)) return { status: 403, dados: { error: "Sem acesso a esta missao." } };
    if (!temParNoChat(missao)) return { status: 400, dados: { error: "A conversa só funciona enquanto o Duo ou o Rival estiver ativo." } };
    if (cenario === "chat-429") return { status: 429, dados: { error: "Você enviou muitas mensagens nesta hora. Espere um pouco e envie de novo.", limit: 20, period: "hour" } };
    var nova = { id: chatProximoId++, mission_id: missao.id, sender_name: usuario.username, content: texto, created_at: new Date().toISOString() };
    var gravar = function () {
      mensagensDoChat(email, cenario, usuario, pacote).push(nova);
      return { status: 201, dados: { message: nova } };
    };
    if (cenario === "chat-lento") return new Promise(function (r) { setTimeout(function () { r(gravar()); }, 8000); });
    return gravar();
  }

  var denuncia = url.match(/^\/api\/messages\/(\d+)\/report$/);
  if (denuncia && req.method === "POST") {
    if (cenario === "chat-denuncia-crise") return { status: 201, dados: { reported: true, crisis: true, crisis_level: "alto", message: "Sua denúncia foi registrada, sem o texto que você escreveu. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo." } };
    if (!corpo || CHAT_MOTIVOS.indexOf(corpo.reason) === -1) return { status: 400, dados: { error: "Escolha um dos motivos da lista e envie de novo." } };
    if (cenario === "chat-denuncia-409") return { status: 409, dados: { error: "Você já denunciou esta mensagem. Uma denúncia por pessoa já basta, obrigado.", already_reported: true } };
    if (cenario === "chat-denuncia-erro") return { status: 500, dados: { error: "Não deu para enviar a denúncia agora. Tente de novo daqui a pouco." } };
    var alvo = (chatMensagens[email + "|" + cenario] || []).find(function (m) { return String(m.id) === denuncia[1]; });
    if (!alvo) return { status: 404, dados: { error: "Mensagem não encontrada nesta conversa." } };
    if (alvo.sender_name === usuario.username) return { status: 400, dados: { error: "Você não pode denunciar a sua própria mensagem." } };
    chatDenuncias.push({ id: chatDenuncias.length + 10, message_id: alvo.id, excerpt: alvo.content, reason: corpo.reason, details: typeof corpo.details === "string" ? corpo.details : null, created_at: new Date().toISOString() });
    return { status: 201, dados: { reported: true, message: "Obrigado. Sua denúncia foi registrada." } };
  }

  var bloqueio = url.match(/^\/api\/messages\/(\d+)\/block$/);
  if (bloqueio && req.method === "POST") {
    if (cenario === "chat-bloqueio-erro") return { status: 500, dados: { error: "Não deu para bloquear agora. Tente de novo daqui a pouco." } };
    if (cenario === "chat-bloqueio-503") return { status: 503, dados: { error: "O bloqueio ainda não está disponível. Tente de novo mais tarde." } };
    if (!missao || String(missao.id) !== bloqueio[1]) return { status: 403, dados: { error: "Sem acesso a esta missao." } };
    if (!temParNoChat(missao)) return { status: 400, dados: { error: "Você só pode bloquear a pessoa que está no seu par agora." } };
    chatBloqueados[email + "|" + cenario] = true;
    return { status: 200, dados: { blocked: true, message: "Pronto. O par foi encerrado e vocês não vão ser juntados de novo. A conversa sumiu para os dois." } };
  }
  return { status: 404, dados: { error: "Não encontrado." } };
}

/* ---------- Grande Irmão do Duo (PR 75 do servidor; só teste local) ----------
   Rotas, todas com login, como em routes/assistant-duo.js:
   - GET    /api/assistant/duo/:id          → { consent: { choice }, consent_version, uses_left, daily_limit }
   - POST   /api/assistant/duo/:id/consent  → só { consent: true } (senão 400 consent_invalid)
   - DELETE /api/assistant/duo/:id/consent  → apaga o aceite e as notas da pessoa
   - POST   /api/assistant/duo/:id/ask      → { question }: vazia 400, crise antes de tudo,
                                              acima de 500 → 400, sem aceite → 403 duo_consent_required
   - GET    /api/assistant/duo/:id/notes    → 20 notas da mais nova à mais antiga + next_before (?before=)
   Quem não é da missão: 404. Rival: 409 rival_not_supported. Duo sem par: 409 duo_inactive.
   Sair do Duo (abandonar) apaga as notas e os aceites do par, para os dois.
   O mock não lê a pergunta para achar crise: o sinal vem só da conta.
   Contas (cada uma com uma missão Duo «Ler uma página por dia» com Ana; também
   -2 a -8 no fim do nome, para os testes e os prints que mudam o estado):
   - gi-duo@            aceite feito, 3 notas, 4 respostas
   - gi-aceite@         sem aceite (a tela de aceite aparece), sem notas
   - gi-vazio@          aceite feito, sem notas
   - gi-resta1@ / gi-limite@   resta 1 / as 4 acabaram
   - gi-crise@          a pergunta responde crisis: true (nada vai às notas)
   - gi-reserva@        resposta reserva (não é IA; não vai às notas)
   - gi-erro@           a pergunta responde 500 (assistant_failed)
   - gi-lento@          a pergunta espera 4 s e responde
   - gi-longo@          o par tem nome longo
   - gi-21@             21 notas (20 + «Ver mais antigas»)
   - gi-503@            tudo 503, como antes da migração 023
   - gi-notas-erro@     as notas respondem 500
   - gi-fora-de-ordem@  a pergunta responde 403 duo_consent_required
   - gi-saiu-no-meio@   a resposta vem, mas o Duo acabou: saved false, code duo_inactive
   - gi-409@            a pergunta responde 409 duo_inactive
   - gi-nao-gravou@     a resposta vem, mas a nota não foi gravada: saved false, code duo_note_save_failed
   - gi-terminada@      a missão passou do ends_at (status ainda active): 409 duo_inactive
   - gi-aceite-erro@    sem aceite; o aceite responde 500
   - gi-parar-erro@     aceite feito; «Apagar e parar» (DELETE do aceite) responde 500 e nada é apagado
   - gi-parar-lento@    aceite feito; o DELETE do aceite espera 4 s e apaga
   - gi-parar-503@      aceite feito; o DELETE do aceite responde 503 (antes da 023) e nada é apagado
   - gi-sem-par@        a missão voltou a Solo (o par saiu)
   - gi-rival@          Rival com Ana
   Também vale ?cenario= com missão Duo/Rival do mock (por exemplo chat, rival-placar). */
var GI_DUO_LIMITE = 4;
var GI_DUO_VERSAO = "gi-duo-beta-1";
var GI_DUO_TEXTOS = {
  inativo: "O Grande Irmão da dupla só funciona enquanto o Duo estiver ativo.",
  rival: "O Grande Irmão ainda não acompanha o Rival.",
  vazia: "Escreva uma pergunta sobre a missão.",
  longa: "A pergunta ficou longa demais.",
  naoEncontrada: "Missão não encontrada.",
  erro: "Não foi possível gerar uma resposta agora. Tente de novo daqui a pouco.",
  aceiteFalta: "Antes da primeira pergunta, aceite que a sua dupla veja as suas perguntas e as respostas.",
  aceiteCorpo: "Marque a caixa para aceitar e toque em Continuar.",
  indisponivel: "O Grande Irmão da dupla ainda não está disponível. Tente de novo mais tarde.",
  notasErro: "Não foi possível carregar as notas da dupla. Tente de novo.",
  aceiteErro: "Não foi possível salvar. Tente de novo.",
  crise: "Sua pergunta não foi enviada ao assistente. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo."
};
var GI_DUO_CONTAS = {
  "gi-duo": { aceite: true, notas: 3 },
  "gi-aceite": { aceite: false, notas: 0 },
  "gi-vazio": { aceite: true, notas: 0 },
  "gi-resta1": { aceite: true, notas: 3, restam: 1 },
  "gi-limite": { aceite: true, notas: 3, restam: 0 },
  "gi-crise": { aceite: true, notas: 3, pergunta: "crise" },
  "gi-reserva": { aceite: true, notas: 3, pergunta: "reserva" },
  "gi-erro": { aceite: true, notas: 3, pergunta: "erro" },
  "gi-lento": { aceite: true, notas: 3, pergunta: "lento" },
  "gi-longo": { aceite: true, notas: 3, par: "Ana Carolina de Albuquerque Montenegro Vasconcelos" },
  "gi-21": { aceite: true, notas: 21 },
  "gi-503": { aceite: true, notas: 0, indisponivel: true },
  "gi-notas-erro": { aceite: true, notas: 0, notasErro: true },
  "gi-fora-de-ordem": { aceite: true, notas: 3, pergunta: "sem-aceite" },
  "gi-saiu-no-meio": { aceite: true, notas: 3, pergunta: "inativo" },
  "gi-409": { aceite: true, notas: 3, pergunta: "409" },
  "gi-nao-gravou": { aceite: true, notas: 3, pergunta: "nao-gravou" },
  "gi-terminada": { aceite: true, notas: 3, terminada: true },
  "gi-aceite-erro": { aceite: false, notas: 0, aceiteErro: true },
  "gi-parar-erro": { aceite: true, notas: 3, pararErro: 500 },
  "gi-parar-lento": { aceite: true, notas: 3, pararLento: true },
  "gi-parar-503": { aceite: true, notas: 3, pararErro: 503 },
  "gi-sem-par": { semPar: true, notas: 0 },
  "gi-rival": { rival: true, notas: 0 }
};
var GI_DUO_EXEMPLOS = [
  ["Como faço para não pular a leitura quando chego tarde?", "Pelo contrato, o mínimo é uma página. Deixe o livro aberto na mesa antes de sair; ao chegar, leia a página antes de qualquer outra coisa."],
  ["Posso ler duas páginas amanhã para compensar hoje?", "O contrato pede uma página por dia. Duas amanhã não apagam o dia de hoje. Se hoje apertar, use o plano: a página mais curta que tiver."],
  ["Qual é o melhor horário para a nossa leitura?", "O que vocês combinaram no contrato. Se não houver horário, escolham um que caiba nos dois dias mais cheios da semana."]
];
var giDuoEstados = {};
var giDuoProximaNota = 1000;

function contaGiDuo(email) {
  var nome = String(email || "").split("@")[0].replace(/-[2-8]$/, "");
  return Object.prototype.hasOwnProperty.call(GI_DUO_CONTAS, nome) ? GI_DUO_CONTAS[nome] : null;
}

function estadoGiDuoMock(email, missaoId, missao) {
  var chave = email + "|" + missaoId;
  if (!giDuoEstados[chave]) {
    var conta = contaGiDuo(email) || { aceite: false, notas: 0 };
    var notas = [];
    var agora = Date.now();
    for (var i = 0; i < (conta.notas || 0); i++) {
      var ex = GI_DUO_EXEMPLOS[i % GI_DUO_EXEMPLOS.length];
      /* A mais nova primeiro; a 2.ª mais nova é minha, as outras alternam. */
      notas.push({ id: String(500 - i), autor: i % 2 === 1 ? "eu" : "par", question: ex[0], answer: ex[1], created_at: new Date(agora - i * 7 * 60 * 60 * 1000).toISOString() });
    }
    giDuoEstados[chave] = {
      aceite: conta.aceite === true,
      notas: notas,
      usados: typeof conta.restam === "number" ? GI_DUO_LIMITE - conta.restam : 0
    };
  }
  return giDuoEstados[chave];
}

/* Fim do par (sair, bloquear): as notas e os aceites somem para os dois. */
function apagarGiDuoDaMissao(missaoId) {
  Object.keys(giDuoEstados).forEach(function (chave) {
    if (chave.split("|")[1] === String(missaoId)) delete giDuoEstados[chave];
  });
}

function missaoGiDuo(req, email, id) {
  var cenario = nomeDoCenario(req);
  if (cenario && CENARIOS[cenario]) {
    var pacote = montarCenario(cenario, usuarios[email]);
    var m = pacote && pacote.mission;
    return m && String(m.id) === String(id) ? m : null;
  }
  var achada = acharMissao(email, id);
  if (!achada) return null;
  var u = usuarios[email];
  if (achada.user_id !== u.id && achada.partner_id !== u.id && achada.user_name !== u.username) return null;
  return achada;
}

function duoAtivoGiDuo(missao) {
  /* Fim da missão pelo ends_at (PR 75, head 114f1a5), mesmo com status active. */
  var fim = missao.ends_at ? new Date(missao.ends_at).getTime() : NaN;
  if (!isNaN(fim) && fim <= Date.now()) return false;
  return missao.status === "active" && missao.mode === "parceiro" && missao.partner_id != null && !!missao.partner_name;
}

function notaGiDuo(n) {
  return { id: n.id, mine: n.autor === "eu", question: n.question, answer: n.answer, created_at: n.created_at };
}

function responderGiDuo(req, url, corpo) {
  var acesso = autorizar(req);
  if (acesso.status !== 200) return negar(acesso);
  var partes = url.match(/^\/api\/assistant\/duo\/([^/]+)(\/consent|\/ask|\/notes)?$/);
  if (!partes) return { status: 404, dados: { error: "Não encontrado." } };
  var parte = partes[2] || "";
  var metodo = req.method;
  var rotaOk = (parte === "" && metodo === "GET") || (parte === "/consent" && (metodo === "POST" || metodo === "DELETE")) ||
    (parte === "/ask" && metodo === "POST") || (parte === "/notes" && metodo === "GET");
  if (!rotaOk) return { status: 404, dados: { error: "Não encontrado." } };
  var id = /^[1-9]\d{0,9}$/.test(partes[1]) ? partes[1] : null;
  var email = acesso.email;
  var conta = contaGiDuo(email);
  if (conta && conta.indisponivel) return { status: 503, dados: { error: GI_DUO_TEXTOS.indisponivel, code: "duo_assistant_unavailable" } };

  var pergunta = "";
  if (parte === "/ask") {
    var bruta = corpo ? corpo.question : undefined;
    if (typeof bruta !== "string" || !bruta.trim()) return { status: 400, dados: { error: GI_DUO_TEXTOS.vazia, code: "question_invalid" } };
    pergunta = bruta.trim();
    /* Crise antes de tudo: nada é gravado e não gasta resposta. */
    if (conta && conta.pergunta === "crise") {
      var usados0 = id ? estadoGiDuoMock(email, id).usados : 0;
      return { status: 200, dados: { answer: GI_DUO_TEXTOS.crise, message: GI_DUO_TEXTOS.crise, source: "crisis", model: null, fallback_reason: null, saved: false, uses_left: Math.max(0, GI_DUO_LIMITE - usados0), crisis: true, crisis_level: "alto" } };
    }
    if (Array.from(pergunta).length > 500) return { status: 400, dados: { error: GI_DUO_TEXTOS.longa, code: "question_too_long" } };
  }
  if (!id) return { status: 404, dados: { error: GI_DUO_TEXTOS.naoEncontrada } };
  if (parte === "/consent" && metodo === "POST" && (!corpo || corpo.consent !== true)) {
    return { status: 400, dados: { error: GI_DUO_TEXTOS.aceiteCorpo, code: "consent_invalid" } };
  }
  var antes = null;
  if (parte === "/notes") {
    var q = queryDe(req).get("before");
    if (q !== null && !/^[1-9]\d{0,17}$/.test(q)) return { status: 400, dados: { error: GI_DUO_TEXTOS.notasErro, code: "cursor_invalid" } };
    antes = q;
  }
  var missao = missaoGiDuo(req, email, id);
  if (!missao) return { status: 404, dados: { error: GI_DUO_TEXTOS.naoEncontrada } };
  var estado = estadoGiDuoMock(email, id, missao);

  if (parte === "/consent" && metodo === "DELETE") {
    /* Erro: nada é apagado (no servidor, a transação volta atrás). */
    if (conta && conta.pararErro === 500) return { status: 500, dados: { error: GI_DUO_TEXTOS.aceiteErro } };
    if (conta && conta.pararErro === 503) return { status: 503, dados: { error: GI_DUO_TEXTOS.indisponivel, code: "duo_assistant_unavailable" } };
    var retirar = function () {
      var antesDe = estado.notas.length;
      estado.notas = estado.notas.filter(function (n) { return n.autor !== "eu"; });
      estado.aceite = false;
      return { status: 200, dados: { consent: { choice: null, decided_at: null, version: null }, notes_deleted: antesDe - estado.notas.length } };
    };
    if (conta && conta.pararLento) return new Promise(function (r) { setTimeout(function () { r(retirar()); }, ESPERA_LENTA_MS); });
    return retirar();
  }
  if (missao.mode === "rival") return { status: 409, dados: { error: GI_DUO_TEXTOS.rival, code: "rival_not_supported" } };
  if (!duoAtivoGiDuo(missao)) return { status: 409, dados: { error: GI_DUO_TEXTOS.inativo, code: "duo_inactive" } };
  var restam = Math.max(0, GI_DUO_LIMITE - estado.usados);

  if (parte === "" ) {
    return { status: 200, dados: { mission_id: Number(id), consent: { choice: estado.aceite ? "yes" : null, decided_at: estado.aceite ? new Date().toISOString() : null, version: estado.aceite ? GI_DUO_VERSAO : null }, consent_version: GI_DUO_VERSAO, uses_left: restam, daily_limit: GI_DUO_LIMITE } };
  }
  if (parte === "/consent") {
    if (conta && conta.aceiteErro) return { status: 500, dados: { error: GI_DUO_TEXTOS.aceiteErro } };
    estado.aceite = true;
    return { status: 200, dados: { consent: { choice: "yes", decided_at: new Date().toISOString(), version: GI_DUO_VERSAO }, consent_version: GI_DUO_VERSAO } };
  }
  if (parte === "/notes") {
    if (conta && conta.notasErro) return { status: 500, dados: { error: GI_DUO_TEXTOS.notasErro } };
    var lista = estado.notas.filter(function (n) { return antes === null || Number(n.id) < Number(antes); });
    var pagina = lista.slice(0, 20);
    return { status: 200, dados: { mission_id: Number(id), notes: pagina.map(notaGiDuo), next_before: lista.length > 20 ? pagina[pagina.length - 1].id : null } };
  }
  /* /ask */
  if (!estado.aceite || (conta && conta.pergunta === "sem-aceite")) {
    return { status: 403, dados: { error: GI_DUO_TEXTOS.aceiteFalta, code: "duo_consent_required", consent_version: GI_DUO_VERSAO } };
  }
  if (conta && conta.pergunta === "409") return { status: 409, dados: { error: GI_DUO_TEXTOS.inativo, code: "duo_inactive" } };
  var reserva = "Agora não consigo responder perguntas. O que vale para hoje: " + (missao.daily_minimum || "o mínimo combinado") + ".";
  if (restam <= 0) {
    return { status: 200, dados: { answer: reserva.replace("Agora não consigo responder perguntas.", "Você já usou as 4 respostas de hoje. Amanhã tem mais."), source: "fallback", model: null, fallback_reason: "daily_limit", saved: false, uses_left: 0 } };
  }
  if (conta && conta.pergunta === "reserva") {
    return { status: 200, dados: { answer: reserva, source: "fallback", model: null, fallback_reason: "ai_unavailable", saved: false, uses_left: restam } };
  }
  if (conta && conta.pergunta === "erro") return { status: 500, dados: { error: "assistant_failed", message: GI_DUO_TEXTOS.erro } };
  var resposta = "Pelo contrato, o mínimo é " + String(missao.daily_minimum || "o combinado").toLowerCase() + ". Escolha agora o horário em que isso cabe hoje e deixe o material à vista.";
  function responder() {
    estado.usados += 1;
    var sobra = Math.max(0, GI_DUO_LIMITE - estado.usados);
    if (conta && conta.pergunta === "nao-gravou") {
      return { status: 200, dados: { answer: resposta, source: "ai", model: "mock", fallback_reason: null, saved: false, code: "duo_note_save_failed", message: GI_DUO_TEXTOS.erro, uses_left: sobra } };
    }
    if (conta && conta.pergunta === "inativo") {
      return { status: 200, dados: { answer: resposta, source: "ai", model: "mock", fallback_reason: null, saved: false, code: "duo_inactive", message: GI_DUO_TEXTOS.inativo, uses_left: sobra } };
    }
    var nota = { id: String(giDuoProximaNota++), autor: "eu", question: pergunta, answer: resposta, created_at: new Date().toISOString() };
    estado.notas.unshift(nota);
    return { status: 200, dados: { answer: resposta, source: "ai", model: "mock", fallback_reason: null, saved: true, note: notaGiDuo(nota), uses_left: sobra } };
  }
  if (conta && conta.pergunta === "lento") return new Promise(function (r) { setTimeout(function () { r(responder()); }, ESPERA_LENTA_MS); });
  return responder();
}

/* ---------- Perfil (PR 93 do servidor) ----------
   PUT /api/users/me/avatar { avatar: "gato" | null | "" } → 200 { avatar }.
   Só as 8 chaves; URL, número, chave desconhecida ou corpo sem avatar → 400
   invalid_avatar. ?cenario= perfil-503 (sem a migração 029), perfil-erro (500),
   perfil-sem-rota (404, servidor antigo) e perfil-lento (espera 2,5 s e grava).
   As leituras ganham o desenho só onde o nome já sai: user.avatar no /me,
   avatar ao lado de username na comunidade e user_avatar/partner_avatar nas
   missões. Desenho dos outros (nomes de exemplo): NEXUS_MOCK_AVATARES='{"Ana":"gato"}'. */
var CHAVES_DESENHO = ["gato", "barco", "xicara", "bicicleta", "regador", "pipa", "cacto", "peixe"];
var desenhosSalvos = {};
var DESENHOS_DE_EXEMPLO = (function () {
  try {
    var bruto = JSON.parse(process.env.NEXUS_MOCK_AVATARES || "{}");
    return bruto && typeof bruto === "object" ? bruto : {};
  } catch (erro) {
    return {};
  }
})();
function desenhoValido(valor) {
  return typeof valor === "string" && CHAVES_DESENHO.indexOf(valor) !== -1 ? valor : null;
}
function desenhoDoApelido(nome, email) {
  if (typeof nome !== "string" || !nome) return null;
  /* As contas de teste repetem apelidos: só a própria conta usa o que gravou. */
  if (usuarios[email] && usuarios[email].username === nome) return desenhosSalvos[email] || null;
  return desenhoValido(DESENHOS_DE_EXEMPLO[nome]);
}
function comDesenhos(dados, info) {
  var copia = JSON.parse(JSON.stringify(dados));
  if (info.url === "/api/users/me") {
    if (copia.user && typeof copia.user === "object") copia.user.avatar = desenhosSalvos[info.email] || null;
    return copia;
  }
  var missoes = info.url === "/api/missions" || info.url.indexOf("/api/missions/") === 0;
  (function andar(no) {
    if (!no || typeof no !== "object") return;
    if (Array.isArray(no)) return no.forEach(andar);
    if (missoes) {
      if (typeof no.partner_name === "string" && !("partner_avatar" in no)) no.partner_avatar = desenhoDoApelido(no.partner_name, info.email);
      if (typeof no.user_name === "string" && !("user_avatar" in no)) no.user_avatar = desenhoDoApelido(no.user_name, info.email);
    } else if (typeof no.username === "string" && !("avatar" in no)) {
      no.avatar = desenhoDoApelido(no.username, info.email);
    }
    Object.keys(no).forEach(function (k) { andar(no[k]); });
  })(copia);
  return copia;
}
function responderDesenho(req, res) {
  var acesso = autorizar(req);
  if (acesso.status !== 200) return enviar(res, acesso.status, acesso.dados);
  var cenario = nomeDoCenario(req);
  if (req.method !== "PUT" || cenario === "perfil-sem-rota") return enviar(res, 404, { error: "Não encontrado." });
  var ERRO = "Não deu para salvar. O desenho anterior continua.";
  lerCorpo(req).then(function (corpo) {
    if (cenario === "perfil-503") return enviar(res, 503, { error: ERRO, code: "avatar_unavailable" });
    if (cenario === "perfil-erro") return enviar(res, 500, { error: ERRO });
    var tem = corpo && typeof corpo === "object" && !Array.isArray(corpo) && Object.prototype.hasOwnProperty.call(corpo, "avatar");
    var valor = tem ? corpo.avatar : undefined;
    var chave = valor === null || valor === "" ? null : desenhoValido(valor);
    if (!tem || (chave === null && valor !== null && valor !== "")) {
      return enviar(res, 400, { error: "Escolha um dos desenhos da lista.", code: "invalid_avatar" });
    }
    var gravar = function () {
      if (chave) desenhosSalvos[acesso.email] = chave;
      else delete desenhosSalvos[acesso.email];
      enviar(res, 200, { avatar: chave });
    };
    if (cenario === "perfil-lento") setTimeout(gravar, 2500);
    else gravar();
  }).catch(function () {
    enviar(res, 400, { error: "Escolha um dos desenhos da lista.", code: "invalid_avatar" });
  });
}

/* ---------- Moedas e Cantinho (PRs 94 e 98 do servidor) ----------
   GET /api/coins e /api/coins/ledger, POST /api/coins/buy { shape } ou { item },
   POST /api/coins/use { shape } ou { item, on }. No máximo 1 na cabeça, 1 no
   pescoço e 2 no chão. Saldo inicial por conta: NEXUS_MOCK_MOEDAS='{"email": 12}'.
   ?cenario= moedas-503 (sem a 030), moedas-sem-rota (404), moedas-erro (GET 500),
   troca-erro (buy 500), troca-lenta (buy espera 1,2 s), usar-erro (use 500),
   moedas-antigo (servidor sem items nem costura), itens-503 (compra e uso de item
   sem a 031), lugar-cheio (use 409 place_full). NEXUS_MOCK_CANTINHO='{"email":
   ["gorro"]}': itens já trocados e em uso.
   POST /api/checkins 201 ganha coins_earned: 1 na primeira vez do dia, 0 depois. */
var PRECOS_FORMA = { bolinha: 7, folha: 14, arco: 21, costura: 9 };
var ITENS_DO_CANTINHO = { caneca: [4, "chao"], vaso: [8, "chao"], gorro: [14, "cabeca"], cachecol: [12, "pescoco"] };
var LIMITES_DO_CANTINHO = { cabeca: 1, pescoco: 1, chao: 2 };
var CANTINHO_INICIAL = (function () {
  try {
    return JSON.parse(process.env.NEXUS_MOCK_CANTINHO || "{}") || {};
  } catch (erro) {
    return {};
  }
})();
var moedasPorConta = {};
var MOEDAS_INICIAIS = (function () {
  try {
    var bruto = JSON.parse(process.env.NEXUS_MOCK_MOEDAS || "{}");
    return bruto && typeof bruto === "object" ? bruto : {};
  } catch (erro) {
    return {};
  }
})();
function contaDeMoedas(email) {
  if (!moedasPorConta[email]) {
    var inicial = Number(MOEDAS_INICIAIS[email]) || 0;
    moedasPorConta[email] = { saldo: inicial, minhas: [], emUso: "padrao", dias: {}, trocas: [] };
    var itens = Array.isArray(CANTINHO_INICIAL[email]) ? CANTINHO_INICIAL[email] : [];
    moedasPorConta[email].itens = itens.slice();
    moedasPorConta[email].cantinho = itens.slice();
    itens.forEach(function (k) { moedasPorConta[email].trocas.unshift({ kind: "item", item: k, amount: -ITENS_DO_CANTINHO[k][0], created_at: new Date().toISOString() }); });
  }
  return moedasPorConta[email];
}
function corpoDasMoedas(email, antigo) {
  var c = contaDeMoedas(email);
  var corpo = {
    balance: c.saldo,
    in_use: c.emUso,
    shapes: ["padrao", "bolinha", "folha", "arco"].concat(antigo ? [] : "costura").map(function (k) {
      var preco = PRECOS_FORMA[k] || 0;
      var minha = k === "padrao" || c.minhas.indexOf(k) !== -1;
      return { key: k, price: preco, owned: minha, in_use: c.emUso === k, missing: minha ? 0 : Math.max(0, preco - c.saldo) };
    })
  };
  if (!antigo) corpo.items = Object.keys(ITENS_DO_CANTINHO).map(function (k) {
    var meu = c.itens.indexOf(k) !== -1;
    var custa = ITENS_DO_CANTINHO[k][0];
    return { key: k, price: custa, place: ITENS_DO_CANTINHO[k][1], owned: meu, in_use: c.cantinho.indexOf(k) !== -1, missing: meu ? 0 : Math.max(0, custa - c.saldo) };
  });
  return corpo;
}
/* { item } ou { item, on }: a mesma ordem de recusas do servidor. */
function responderItem(res, url, corpo, c, email, cenario) {
  var item = ITENS_DO_CANTINHO[corpo.item];
  var comprar = url === "/api/coins/buy";
  if (!item || corpo.shape !== undefined || (!comprar && corpo.on !== undefined && typeof corpo.on !== "boolean")) return enviar(res, 400, { code: "invalid_item", error: "Escolha um dos itens da lista." });
  if (cenario === "itens-503" || cenario === "moedas-antigo") return enviar(res, 503, { code: "items_unavailable", error: "Isso ainda não está disponível. Suas moedas estão guardadas. Tente mais tarde." });
  var tem = c.itens.indexOf(corpo.item) !== -1;
  var responder = function () { enviar(res, 200, corpoDasMoedas(email)); };
  if (comprar) {
    if (cenario === "troca-erro") return enviar(res, 500, { error: "x" });
    if (tem) return enviar(res, 409, { code: "already_owned", error: "Você já tem esse item." });
    if (item[0] > c.saldo) return enviar(res, 409, { code: "not_enough_coins", missing: item[0] - c.saldo, error: "Faltam moedas." });
    var trocar = function () {
      c.saldo -= item[0];
      c.itens.push(corpo.item);
      c.trocas.unshift({ kind: "item", item: corpo.item, amount: -item[0], created_at: new Date().toISOString() });
      if (cenario === "troca-gravou-erro") return enviar(res, 500, { error: "x" });
      responder();
    };
    return cenario === "troca-lenta" ? setTimeout(trocar, 1200) : trocar();
  }
  if (cenario === "usar-erro") return enviar(res, 500, { error: "x" });
  if (corpo.on === false) {
    c.cantinho = c.cantinho.filter(function (k) { return k !== corpo.item; });
    return responder();
  }
  if (!tem) return enviar(res, 403, { code: "not_owned", error: "Troque as moedas por esse item antes de usar." });
  if (c.cantinho.indexOf(corpo.item) === -1) {
    var noLugar = c.cantinho.filter(function (k) { return ITENS_DO_CANTINHO[k][1] === item[1]; }).length;
    if (cenario === "lugar-cheio" || noLugar >= LIMITES_DO_CANTINHO[item[1]]) return enviar(res, 409, { code: "place_full", error: "Tire um antes." });
    c.cantinho.push(corpo.item);
  }
  if (cenario === "usar-gravou-erro") return enviar(res, 500, { error: "x" });
  responder();
}
function responderMoedas(req, res, url) {
  var acesso = autorizar(req);
  if (acesso.status !== 200) return enviar(res, acesso.status, acesso.dados);
  var cenario = nomeDoCenario(req);
  if (cenario === "moedas-sem-rota") return enviar(res, 404, { error: "Não encontrado." });
  if (cenario === "moedas-503") return enviar(res, 503, { error: "As moedas ainda não estão disponíveis.", code: "coins_unavailable" });
  var email = acesso.email;
  if (url === "/api/coins" && req.method === "GET") {
    if (cenario === "moedas-erro") return enviar(res, 500, { error: "Não deu para abrir agora." });
    return enviar(res, 200, corpoDasMoedas(email, cenario === "moedas-antigo"));
  }
  if (url === "/api/coins/ledger" && req.method === "GET") return enviar(res, 200, { entries: contaDeMoedas(email).trocas, max: 1000 });
  if ((url === "/api/coins/buy" || url === "/api/coins/use") && req.method === "POST") {
    return lerCorpo(req).then(function (corpo) {
      var forma = corpo && typeof corpo.shape === "string" ? corpo.shape : "";
      var c = contaDeMoedas(email);
      if (corpo && corpo.item !== undefined) return responderItem(res, url, corpo, c, email, cenario);
      if (url === "/api/coins/buy") {
        if (!PRECOS_FORMA[forma]) return enviar(res, 400, { code: "invalid_shape", error: "Escolha uma das formas da lista." });
        if (cenario === "troca-erro") return enviar(res, 500, { error: "Não deu para trocar agora. Confira seu saldo e tente de novo." });
        if (c.minhas.indexOf(forma) !== -1) return enviar(res, 409, { code: "already_owned", error: "Você já tem essa forma." });
        var falta = PRECOS_FORMA[forma] - c.saldo;
        if (falta > 0) return enviar(res, 409, { code: "not_enough_coins", missing: falta, error: falta === 1 ? "Falta 1 moeda." : "Faltam " + falta + " moedas." });
        var trocar = function () {
          c.saldo -= PRECOS_FORMA[forma];
          c.minhas.push(forma);
          c.trocas.unshift({ kind: "forma", shape: forma, amount: -PRECOS_FORMA[forma], created_at: new Date().toISOString() });
          /* Gravou, mas a resposta se perdeu: o site tem de pedir o saldo de novo. */
          if (cenario === "troca-gravou-erro") return enviar(res, 500, { error: "x" });
          enviar(res, 200, corpoDasMoedas(email));
        };
        if (cenario === "troca-lenta") return setTimeout(trocar, 1200);
        return trocar();
      }
      if (forma !== "padrao" && !PRECOS_FORMA[forma]) return enviar(res, 400, { code: "invalid_shape", error: "Escolha uma das formas da lista." });
      if (cenario === "usar-erro") return enviar(res, 500, { error: "Não deu para trocar agora. Confira seu saldo e tente de novo." });
      if (forma !== "padrao" && c.minhas.indexOf(forma) === -1) return enviar(res, 403, { code: "not_owned", error: "Troque as moedas por essa forma antes de usar." });
      c.emUso = forma;
      if (cenario === "usar-gravou-erro") return enviar(res, 500, { error: "x" });
      enviar(res, 200, corpoDasMoedas(email));
    }).catch(function () {
      enviar(res, 400, { code: "invalid_shape", error: "Escolha uma das formas da lista." });
    });
  }
  return enviar(res, 404, { error: "Não encontrado." });
}
function comMoedaDoDia(dados, email) {
  var c = contaDeMoedas(email);
  var hoje = new Date().toISOString().slice(0, 10);
  var copia = Object.assign({}, dados);
  if (c.dias[hoje]) copia.coins_earned = 0;
  else {
    c.dias[hoje] = true;
    c.saldo += 1;
    c.trocas.unshift({ kind: "dia", date: hoje, amount: 1, created_at: new Date().toISOString() });
    copia.coins_earned = 1;
  }
  return copia;
}

/* Senha por e-mail ⚠️ (PRs 95 e 96). Só neste computador; nenhum e-mail sai.
   Tokens falsos e legíveis (o servidor de verdade assina com chave própria):
   - confirmar: "conf.<email em base64url>.<marca>"; marca "vencido" → 400;
   - nova senha: "nova.<email em base64url>.<versão da senha>.<marca>"; usar de
     novo (versão mudou) ou marca "vencido" → 400.
   E-mails já confirmados: NEXUS_MOCK_VERIFICADOS='["a@exemplo.com"]'.
   Cenários (?cenario=): email-503, email-429, email-sem-rota, verify-503,
   verify-429, verify-sem-rota, forgot-503, forgot-429, forgot-sem-rota,
   reset-503, reset-429, reset-sem-rota, email-antigo (/me sem email_verified).
   O mock não guarda e-mail, token nem link em arquivo ou log. */
var emailsVerificados = (function () {
  var mapa = {};
  try {
    (JSON.parse(process.env.NEXUS_MOCK_VERIFICADOS || "[]") || []).forEach(function (e) { if (typeof e === "string") mapa[e.toLowerCase()] = true; });
  } catch (erro) {}
  return mapa;
})();
var versaoDaSenha = {};
var pedidosDeLink = { confirmar: 0, esqueci: 0 };
function b64url(texto) {
  return Buffer.from(texto, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function deB64url(texto) {
  try { return Buffer.from(String(texto).replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"); } catch (erro) { return ""; }
}
function tokenDeConfirmar(email, marca) { return "conf." + b64url(email) + "." + (marca || "ok00000000"); }
function tokenDeNovaSenha(email, marca) { return "nova." + b64url(email) + "." + (versaoDaSenha[email] || 0) + "." + (marca || "ok00000000"); }
function responderSenhaPorEmail(req, res, url) {
  var cenario = nomeDoCenario(req);
  var sem = function (nome) { return cenario === nome + "-sem-rota"; };
  if (url === "/api/users/email/verify-request" || url === "/api/users/email/verify") {
    var qual = url === "/api/users/email/verify" ? "verify" : "email";
    if (sem(qual)) return enviar(res, 404, { error: "Não encontrado." });
    if (qual === "verify" && !req.headers.authorization) return enviar(res, 401, { code: "login_to_verify", error: "Entre na sua conta para confirmar o e-mail." });
    var acesso = autorizar(req);
    if (acesso.status !== 200) return enviar(res, acesso.status, acesso.dados);
    var email = acesso.email.toLowerCase();
    if (cenario === qual + "-503") return enviar(res, 503, { code: qual === "verify" ? "verify_unavailable" : "email_unavailable", error: "x" });
    if (cenario === qual + "-429") { res.setHeader("Retry-After", "60"); return enviar(res, 429, { code: "too_many_requests", error: "x" }); }
    if (qual === "email") {
      if (emailsVerificados[email]) return enviar(res, 200, { sent: false, email_verified: true });
      pedidosDeLink.confirmar += 1;
      return enviar(res, 200, { sent: true, email_verified: false });
    }
    return lerCorpo(req).then(function (corpo) {
      var t = corpo && typeof corpo.token === "string" ? corpo.token.split(".") : [];
      var dono = t.length === 3 && t[0] === "conf" ? deB64url(t[1]).toLowerCase() : "";
      /* Token de outra pessoa que não a da sessão: a mesma resposta de link inválido. */
      if (!dono || dono !== email || t[2] === "vencido") return enviar(res, 400, { code: "invalid_token", error: "Este link não vale mais. Peça um novo em Ajustes." });
      emailsVerificados[email] = true;
      enviar(res, 200, { email_verified: true });
    }).catch(function () { enviar(res, 400, { code: "invalid_token", error: "x" }); });
  }
  var qual2 = url === "/api/users/forgot-password" ? "forgot" : "reset";
  if (sem(qual2)) return enviar(res, 404, { error: "Não encontrado." });
  return lerCorpo(req).then(function (corpo) {
    if (qual2 === "forgot") {
      var digitado = corpo && typeof corpo.email === "string" ? corpo.email.trim() : "";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(digitado)) return enviar(res, 400, { code: "invalid_email", error: "Digite um e-mail válido." });
      if (cenario === "forgot-503") return enviar(res, 503, { code: "email_unavailable", error: "x" });
      if (cenario === "forgot-429") { res.setHeader("Retry-After", "60"); return enviar(res, 429, { code: "too_many_requests", error: "x" }); }
      /* Sempre a mesma resposta, exista ou não a conta. */
      if (emailsVerificados[digitado.toLowerCase()]) pedidosDeLink.esqueci += 1;
      return enviar(res, 200, { ok: true, message: "Se este e-mail estiver confirmado no Nexus, enviamos um link para criar uma senha nova. Confira a caixa de entrada e o spam." });
    }
    if (cenario === "reset-503") return enviar(res, 503, { code: "reset_unavailable", error: "x" });
    if (cenario === "reset-429") { res.setHeader("Retry-After", "60"); return enviar(res, 429, { code: "too_many_requests", error: "x" }); }
    var t2 = corpo && typeof corpo.token === "string" ? corpo.token.split(".") : [];
    var dono2 = t2.length === 4 && t2[0] === "nova" ? deB64url(t2[1]).toLowerCase() : "";
    var invalido = { code: "invalid_token", error: "Este link não vale mais. Peça um novo na tela de entrar." };
    if (!dono2 || !usuarios[dono2] || !emailsVerificados[dono2] || t2[3] === "vencido" || String(versaoDaSenha[dono2] || 0) !== t2[2]) return enviar(res, 400, invalido);
    var senha = corpo && typeof corpo.password === "string" ? corpo.password : "";
    if (senha.length < 6) return enviar(res, 400, { code: "password_short", error: "A senha precisa ter pelo menos 6 caracteres." });
    if (senha.length > 200) return enviar(res, 400, { code: "password_long", error: "A senha pode ter no máximo 200 caracteres." });
    /* As contas de teste entram com "senha123" (o login do mock não confere a senha). */
    if ((usuarios[dono2].senha || "senha123") === senha) return enviar(res, 400, { code: "same_password", error: "Escolha uma senha diferente da atual." });
    usuarios[dono2].senha = senha;
    versaoDaSenha[dono2] = (versaoDaSenha[dono2] || 0) + 1;
    enviar(res, 200, { ok: true, message: "Senha trocada. Entre com a nova senha." });
  }).catch(function () { enviar(res, 400, { code: "invalid_token", error: "x" }); });
}

function enviar(res, status, dados) {
  if (res.__moeda && status === 201 && dados && typeof dados === "object" && !dados.crisis) {
    dados = comMoedaDoDia(dados, res.__moeda);
    res.__moeda = null;
  }
  if (res.__perfil && status < 300 && dados && typeof dados === "object") {
    try {
      dados = comDesenhos(dados, res.__perfil);
    } catch (erro) {
      /* Sem desenho, a resposta sai como era. */
    }
  }
  var corpo = JSON.stringify(dados);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, X-Timezone",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Content-Length": Buffer.byteLength(corpo),
    "Cache-Control": "no-store"
  });
  res.end(corpo);
}

function lerCorpo(req) {
  return new Promise(function (resolve, reject) {
    var bruto = "";
    req.on("data", function (parte) {
      bruto += parte;
      if (bruto.length > 20000) {
        reject(new Error("corpo grande"));
        req.destroy();
      }
    });
    req.on("end", function () {
      if (!bruto) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(bruto));
      } catch (erro) {
        reject(erro);
      }
    });
    req.on("error", reject);
  });
}

/* Contas de teste que ainda não responderam sobre a nota (a pergunta aparece). */
function semRespostaDaNota(email) {
  return email === "primeira-vez@exemplo.com" || email === "escolha-falha@exemplo.com";
}

function garantirUsuario(email, username) {
  if (!usuarios[email]) {
    usuarios[email] = {
      id: proximoUsuario,
      email: email,
      username: username || "pessoa",
      missoes: [],
      lembrete: null,
      avisos: [],
      checkins: {},
      /* Aceite dos termos (PR 28): a maioria já aceitou a versão atual. */
      aceite: aceiteInicial(email),
      /* Nota (PR 27): true = sim, false = não, null = ainda não respondeu. */
      notaConsent: semRespostaDaNota(email) ? null : (email === "nao-guarda@exemplo.com" ? false : true),
      notaConsentEm: semRespostaDaNota(email) ? null : new Date().toISOString(),
      /* Avisos (PR 29): nada nasce ligado. */
      lembretes: null,
      lembretesEm: null,
      novidades: null,
      novidadesEm: null
    };
    proximoUsuario += 1;
  }
  return usuarios[email];
}

function tokenDe(email) {
  /* Como no servidor, o miolo do cartão leva o userId (é só o que o site lê). */
  var miolo = Buffer.from(JSON.stringify({ userId: usuarios[email].id }), "utf8").toString("base64url");
  return "teste-local." + miolo + "." + encodeURIComponent(email);
}

var VERSAO_TERMOS = "beta-4";
var VERSAO_PRIVACIDADE = "beta-4";
var MSG_ACEITE_CADASTRO = "Para criar a conta, marque que você leu e aceita os termos e a política de privacidade.";
var MSG_ACEITE_REACEITE = "Para continuar, marque que você leu e aceita os termos e a política de privacidade.";
/* Igual ao servidor (PR 30 do servidor): o mesmo texto do site. */
var MSG_VERSAO_ANTIGA = "Os termos ou a política de privacidade mudaram. Atualize a página (ou feche e abra o app) para ver a versão atual e aceite de novo.";
var MSG_SESSAO_ENCERRADA = "Sessão encerrada. Entre de novo.";
var MSG_SESSAO_INDISPONIVEL = "Não foi possível conferir sua sessão agora. Tente de novo em instantes.";

/* Como lib/legal-acceptance.js do servidor: só a versão atual vale. */
function conferirAceite(corpo, reaceite) {
  var termos = corpo && corpo.terms_version;
  var privacidade = corpo && corpo.privacy_version;
  var falta = function (v) { return typeof v !== "string" || !v.trim(); };
  if (falta(termos) || falta(privacidade)) {
    return { ok: false, status: 400, dados: { error: reaceite ? MSG_ACEITE_REACEITE : MSG_ACEITE_CADASTRO, code: "legal_acceptance_required" } };
  }
  if (termos !== VERSAO_TERMOS || privacidade !== VERSAO_PRIVACIDADE) {
    return { ok: false, status: 400, dados: { error: MSG_VERSAO_ANTIGA, code: "legal_version_outdated", current_terms_version: VERSAO_TERMOS, current_privacy_version: VERSAO_PRIVACIDADE } };
  }
  return { ok: true };
}

/* Contas de teste que entram sem o aceite da versão atual. */
function aceiteInicial(email) {
  if (email === "reaceitar@exemplo.com" || email === "aceite-falha@exemplo.com") return null;
  if (email === "aceite-antigo@exemplo.com") return { termos: "beta-0", privacidade: "beta-0", em: "2026-11-01T10:00:00.000Z" };
  return { termos: VERSAO_TERMOS, privacidade: VERSAO_PRIVACIDADE, em: new Date().toISOString() };
}

function legalDe(usuario) {
  var aceite = usuario.aceite || null;
  return {
    terms_version: aceite ? aceite.termos : null,
    terms_accepted_at: aceite ? aceite.em : null,
    privacy_version: aceite ? aceite.privacidade : null,
    privacy_accepted_at: aceite ? aceite.em : null,
    current_terms_version: VERSAO_TERMOS,
    current_privacy_version: VERSAO_PRIVACIDADE,
    needs_acceptance: !aceite || aceite.termos !== VERSAO_TERMOS || aceite.privacidade !== VERSAO_PRIVACIDADE
  };
}

function aceitarTermosMock(email, corpo) {
  var conferencia = conferirAceite(corpo, true);
  if (!conferencia.ok) return { status: conferencia.status, dados: conferencia.dados };
  if (email === "aceite-falha@exemplo.com") return { status: 500, dados: { error: "Não foi possível guardar seu aceite. Tente de novo." } };
  usuarios[email].aceite = { termos: VERSAO_TERMOS, privacidade: VERSAO_PRIVACIDADE, em: new Date().toISOString() };
  return { status: 200, dados: { legal: legalDe(usuarios[email]) } };
}

var excluidos = {};

function escolhaNotaDe(usuario) {
  var c = usuario.notaConsent;
  return {
    note_consent: c === true ? "yes" : (c === false ? "no" : null),
    decided_at: c == null ? null : usuario.notaConsentEm,
    version: c == null ? null : "nota-beta-2"
  };
}

function avisosDe(usuario) {
  var um = function (valor, em) {
    return { choice: valor === true ? "yes" : (valor === false ? "no" : null), decided_at: valor == null ? null : em };
  };
  return {
    reminders: um(usuario.lembretes, usuario.lembretesEm),
    news: um(usuario.novidades, usuario.novidadesEm),
    messages: um(usuario.avisosMensagem, usuario.avisosMensagemEm)
  };
}

/* Rotas de dados da pessoa (PR 26, 27 e 29). Devolve null se não é daqui. */
function responderDados(req, url, corpo) {
  var metodo = req.method;
  var nota = url === "/api/users/me/note-consent";
  var avisos = url === "/api/users/me/notification-preferences";
  var excluir = url === "/api/users/me" && metodo === "DELETE";
  if (!nota && !avisos && !excluir) return null;
  var acesso = autorizar(req);
  if (acesso.status !== 200) return negar(acesso);
  var email = acesso.email;
  var usuario = usuarios[email];
  var agora = new Date().toISOString();
  if (nota && metodo === "GET") return { status: 200, dados: escolhaNotaDe(usuario) };
  if (nota && metodo === "POST") {
    if (!corpo || corpo.consent !== true) return { status: 400, dados: { error: "Escolha não reconhecida. Toque de novo em «Sim, guardar minhas notas».", code: "consent_required" } };
    if (email === "escolha-falha@exemplo.com") return { status: 500, dados: { error: "Não foi possível guardar sua escolha. Tente de novo." } };
    usuario.notaConsent = true;
    usuario.notaConsentEm = agora;
    return { status: 200, dados: escolhaNotaDe(usuario) };
  }
  if (nota && metodo === "DELETE") {
    if (email === "escolha-falha@exemplo.com") return { status: 500, dados: { error: "Não foi possível guardar sua escolha. Tente de novo." } };
    usuario.notaConsent = false;
    usuario.notaConsentEm = agora;
    var apagadas = 0;
    Object.keys(usuario.checkins).forEach(function (id) {
      usuario.checkins[id].forEach(function (item) {
        if (item.note) { item.note = null; apagadas += 1; }
      });
    });
    var saida = escolhaNotaDe(usuario);
    saida.notes_deleted = apagadas;
    return { status: 200, dados: saida };
  }
  if (avisos && metodo === "GET") return { status: 200, dados: avisosDe(usuario) };
  if (avisos && metodo === "PUT") {
    var chaves = corpo && typeof corpo === "object" ? Object.keys(corpo) : [];
    var valido = chaves.length > 0 && chaves.every(function (k) {
      return (k === "reminders" || k === "news" || k === "messages") && typeof corpo[k] === "boolean";
    });
    if (!valido) return { status: 400, dados: { error: "Escolha não reconhecida. Toque de novo no interruptor.", code: "preferences_invalid" } };
    if (email === "avisos-falha@exemplo.com") return { status: 500, dados: { error: "Não foi possível salvar. Tente de novo." } };
    if (typeof corpo.reminders === "boolean") { usuario.lembretes = corpo.reminders; usuario.lembretesEm = agora; }
    if (typeof corpo.news === "boolean") { usuario.novidades = corpo.news; usuario.novidadesEm = agora; }
    if (typeof corpo.messages === "boolean") { usuario.avisosMensagem = corpo.messages; usuario.avisosMensagemEm = agora; }
    return { status: 200, dados: avisosDe(usuario) };
  }
  if (excluir) {
    var senha = corpo && corpo.password;
    if (email === "admin@exemplo.com") return { status: 403, dados: { error: "A conta de administração não pode ser excluída por aqui.", code: "admin_account" } };
    if (typeof senha !== "string" || !senha) return { status: 400, dados: { error: "Digite sua senha para confirmar.", code: "password_required" } };
    if (senha === "muitas") return { status: 429, dados: { error: "Muitas tentativas com a senha errada. Sua conta não foi excluída. Tente de novo em 15 minutos.", code: "too_many_attempts" } };
    if (senha === "errada") return { status: 403, dados: { error: "Senha incorreta. Sua conta não foi excluída.", code: "wrong_password" } };
    if (email === "excluir-falha@exemplo.com") return { status: 500, dados: { error: "Não foi possível excluir agora. Tente de novo." } };
    excluidos[email] = true;
    delete usuarios[email];
    delete emailsUsados[email];
    return { status: 200, dados: { deleted: true } };
  }
  return { status: 404, dados: { error: "Não encontrado." } };
}

function sessao(email, username) {
  garantirUsuario(email, username);
  return {
    token: tokenDe(email),
    user: {
      username: username || "pessoa",
      email: email,
      legal: legalDe(usuarios[email])
    }
  };
}

function autorizar(req) {
  var header = req.headers.authorization || "";
  if (!header) {
    return { status: 401, email: "", dados: { error: "Acesso negado. Token não fornecido." } };
  }
  var partes = header.split(" ");
  if (partes.length !== 2 || partes[0] !== "Bearer" || partes[1].indexOf("teste-local.") !== 0) {
    return { status: 403, email: "", dados: { error: "Token inválido ou expirado." } };
  }
  var email = "";
  try {
    email = decodeURIComponent(partes[1].split(".").slice(2).join("."));
  } catch (erro) {
    email = "";
  }
  if (email && excluidos[email]) {
    return { status: 401, email: "", dados: { error: MSG_SESSAO_ENCERRADA, code: "session_ended" } };
  }
  if (!email || !usuarios[email]) {
    return { status: 403, email: "", dados: { error: "Token inválido ou expirado." } };
  }
  if (email === "sessao-encerrada@exemplo.com") {
    return { status: 401, email: "", dados: { error: MSG_SESSAO_ENCERRADA, code: "session_ended" } };
  }
  if (email === "sessao-indisponivel@exemplo.com") {
    return { status: 503, email: "", dados: { error: MSG_SESSAO_INDISPONIVEL, code: "auth_unavailable" } };
  }
  return { status: 200, email: email, dados: {} };
}

function queryDe(req) {
  var i = req.url.indexOf("?");
  if (i < 0) return new URLSearchParams();
  return new URLSearchParams(req.url.slice(i + 1));
}

function nomeDoCenario(req) {
  var pedido = queryDe(req).get("cenario") || "";
  if (!/^[a-z0-9-]{1,40}$/.test(pedido)) return "";
  return pedido;
}

/* O lembrete falso só existe no desenvolvimento, como o exemplo da tela 4.
   Uma página publicada não pode receber «horário salvo» deste processo. */
function hostDoPedido(req) {
  var origem = "";
  if (req.headers && typeof req.headers.origin === "string") origem = req.headers.origin;
  if (!origem && req.headers && typeof req.headers.referer === "string") origem = req.headers.referer;
  if (!origem) return "";
  try {
    return new URL(origem).hostname;
  } catch (erro) {
    return "";
  }
}

function pedidoDeDesenvolvimento(req) {
  var host = hostDoPedido(req);
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "::1";
}

function cenarioDe(req, email) {
  var pedido = queryDe(req).get("cenario") || "";
  if (pedido && CENARIOS[pedido]) return pedido;
  if (CENARIO_POR_EMAIL[email]) return CENARIO_POR_EMAIL[email];
  return "";
}

function numeroDoDia(startedAt) {
  var inicio = new Date(startedAt);
  if (!startedAt || isNaN(inicio.getTime())) return 1;
  var dia = Math.floor((Date.now() - inicio.getTime()) / MS_DIA) + 1;
  if (dia < 1) return 1;
  return dia;
}

function calcularBrio(doneDays, todayDay, streak) {
  var completedDays = doneDays.size;
  var totalDays = Math.max(todayDay, 1);
  var consistency = Math.round((completedDays / totalDays) * 100);
  var recoveredAfterMiss = false;
  var seenMiss = false;
  var day;
  for (day = 1; day <= todayDay; day++) {
    if (doneDays.has(day)) {
      if (seenMiss) {
        recoveredAfterMiss = true;
        break;
      }
    } else {
      seenMiss = true;
    }
  }
  var consistencyPart = Math.round(consistency * 0.6);
  var streakPart = Math.min(streak * 6, 24);
  var recoveryPart = completedDays === 0 ? 0 : (recoveredAfterMiss ? 16 : 8);
  var brio = Math.min(100, consistencyPart + streakPart + recoveryPart);
  return { brio: brio, consistency: consistency, recovered: recoveredAfterMiss };
}

function calcularRecuperacao(doneDays, todayDay) {
  var missedYesterday = todayDay > 1 && !doneDays.has(todayDay - 1);
  var missedDays = 0;
  var day;
  for (day = todayDay; day >= 1; day--) {
    if (doneDays.has(day)) break;
    missedDays += 1;
  }
  var antes = 0;
  if (!doneDays.has(todayDay)) antes = Math.max(0, missedDays - 1);
  return {
    missed_yesterday: missedYesterday,
    missed_days: missedDays,
    missed_days_before_today: antes,
    recovery_needed: missedYesterday && !doneDays.has(todayDay)
  };
}

function sequenciaDe(doneDays, todayDay, extra) {
  var streak = 0;
  var d;
  for (d = todayDay; d >= 1; d--) {
    if (doneDays.has(d)) streak += 1;
    else break;
  }
  var brio = calcularBrio(doneDays, todayDay, streak);
  var recovery = calcularRecuperacao(doneDays, todayDay);
  var corpo = {
    streak: streak,
    total: doneDays.size,
    today_done: doneDays.has(todayDay),
    brio: brio.brio,
    consistency: brio.consistency,
    recovered: brio.recovered,
    missed_yesterday: recovery.missed_yesterday,
    missed_days: recovery.missed_days,
    missed_days_before_today: recovery.missed_days_before_today,
    recovery_needed: recovery.recovery_needed
  };
  if (extra && !extra.omitirDificeis) {
    var diasDificeis = extra.dificeis || [];
    corpo.difficult_days = diasDificeis;
    corpo.difficult_days_used = diasDificeis.length;
    if (typeof extra.restantes === "number") corpo.difficult_days_remaining = extra.restantes;
  }
  return corpo;
}

function novaMissao(usuario, campos) {
  var agora = campos.started_at ? new Date(campos.started_at) : new Date();
  var id = campos.id;
  if (!id) {
    id = proximaMissao;
    proximaMissao += 1;
  }
  return {
    id: id,
    user_id: usuario.id,
    partner_id: campos.partner_id || null,
    title: campos.title,
    category: campos.category,
    description: campos.description || null,
    daily_minimum: typeof campos.daily_minimum === "string" ? campos.daily_minimum : null,
    commitment_window: null,
    why_it_matters: typeof campos.why_it_matters === "string" ? campos.why_it_matters : null,
    fallback_plan: null,
    proof_mode: campos.proof_mode || "self_report",
    study_focus: null,
    study_current_stage: null,
    study_target_outcome: null,
    level: "iniciante",
    mode: campos.mode || "solo",
    match_preference: campos.match_preference || null,
    duration_days: duracaoMock(campos.duration_days),
    user_score: campos.user_score || 0,
    partner_score: campos.partner_score || 0,
    status: campos.status || "active",
    started_at: agora.toISOString(),
    partner_started_at: null,
    pair_started_at: campos.pair_started_at || null,
    ends_at: new Date(agora.getTime() + duracaoMock(campos.duration_days) * MS_DIA).toISOString(),
    merged_into_id: null,
    user_contact: null,
    partner_contact: null,
    created_at: agora.toISOString(),
    user_name: usuario.username,
    partner_name: campos.partner_name || null,
    mission_weekdays: Array.isArray(campos.mission_weekdays) ? campos.mission_weekdays : null,
    area: campos.area === "mente" || campos.area === "corpo" || campos.area === "rotina" ? campos.area : null,
    subject: typeof campos.subject === "string" && campos.subject ? campos.subject : null
  };
}

function dataCivilHoje() {
  var agora = new Date();
  function dois(n) { return (n < 10 ? "0" : "") + n; }
  return agora.getFullYear() + "-" + dois(agora.getMonth() + 1) + "-" + dois(agora.getDate());
}

/* O mock imita o contrato: day e local_date. Sem started_at, os dois vêm null.
   Se a missão já trouxer day (cenário), não troca. */
function comDiaDeHoje(missao) {
  if (!missao || typeof missao !== "object") return missao;
  if (Object.prototype.hasOwnProperty.call(missao, "day")) return missao;
  if (!missao.started_at) return Object.assign({}, missao, { day: null, local_date: null });
  return Object.assign({}, missao, { day: numeroDoDia(missao.started_at), local_date: dataCivilHoje() });
}

function topoComDia(corpo, dia) {
  if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) return corpo;
  if (Object.prototype.hasOwnProperty.call(corpo, "day")) return corpo;
  var numero = typeof dia === "number" && isFinite(dia) ? dia : null;
  return Object.assign({}, corpo, { day: numero, local_date: numero == null ? null : dataCivilHoje() });
}

function paraLista(missao) {
  return Object.assign({}, comDiaDeHoje(missao), {
    matching_enabled: false,
    counterpart_user_id: missao.partner_id,
    partner_mission_id: null,
    match_started_at: missao.pair_started_at || null,
    partner_last_checkin_day: null,
    partner_last_checkin_at: null
  });
}

function sequenciaDoCenario(spec, dificeis, restantes, acrescentouDificil) {
  if (spec.omitirDificeis || (!Array.isArray(spec.dificeis) && !acrescentouDificil)) {
    return { omitirDificeis: true };
  }
  var extra = { dificeis: dificeis };
  if (typeof restantes === "number") extra.restantes = restantes;
  return extra;
}

/* Como lib/mission-public.js do servidor: o que é só do dono sai da resposta
   das outras pessoas. Antes do PR 102, a descrição ainda ia ao par. */
var descricoesDoCenario = {};
function soDoDono(missao, quemLe, servidorAntigo) {
  if (missao.user_id === quemLe) return missao;
  var saida = Object.assign({}, missao);
  (servidorAntigo ? ["commitment_window", "urge_plan"] : ["commitment_window", "urge_plan", "context", "description"]).forEach(function (campo) { delete saida[campo]; });
  return saida;
}

function montarCenario(nome, usuario) {
  var spec = CENARIOS[nome];
  if (!spec) return null;
  if (spec.erro) return { erro: true };
  if (spec.vazio) return { vazio: true };

  var dia = spec.dia;
  var extra = registroDoCenario[usuario.email + "|" + nome];
  var feitos = spec.feitos.slice();
  var diasDaSemana = null;
  if (Array.isArray(spec.diasRelativos)) {
    var semanaHoje = semanaDe(new Date());
    diasDaSemana = spec.diasRelativos.map(function (o) {
      return (((semanaHoje - 1 + o) % 7) + 7) % 7 + 1;
    }).sort(function (a, b) { return a - b; });
  }
  if (Array.isArray(spec.livres)) {
    var semanaDoDia1 = (((semanaDe(new Date()) - 1 - (dia - 1)) % 7) + 7) % 7 + 1;
    var foraDaMissao = spec.livres.map(function (n) { return (((semanaDoDia1 - 1 + n - 1) % 7) + 7) % 7 + 1; });
    diasDaSemana = [1, 2, 3, 4, 5, 6, 7].filter(function (w) { return foraDaMissao.indexOf(w) === -1; });
  }
  if (extra && feitos.indexOf(extra.day) === -1) feitos.push(extra.day);
  var dificeis = Array.isArray(spec.dificeis) ? spec.dificeis.slice() : [];
  if (diasDaSemana && !Array.isArray(spec.livres)) {
    var semanaDia1 = (((semanaDe(new Date()) - 1 - (dia - 1)) % 7) + 7) % 7 + 1;
    var primeiro = true;
    for (var n = 1; n < dia; n++) {
      var semanaN = (((semanaDia1 - 1 + n - 1) % 7) + 7) % 7 + 1;
      if (diasDaSemana.indexOf(semanaN) === -1) continue;
      if (feitos.indexOf(n) === -1) feitos.push(n);
      if (primeiro) {
        dificeis.push(n);
        primeiro = false;
      }
    }
  }
  var acrescentouDificil = false;
  if (!spec.omitirDificeis && extra && extra.difficult === true && dificeis.indexOf(extra.day) === -1) {
    dificeis.push(extra.day);
    acrescentouDificil = true;
  }
  var restantes = spec.restantes;
  if (acrescentouDificil && typeof restantes === "number") restantes = Math.max(0, restantes - 1);
  var notaDoDia = spec.nota || null;
  if (extra && extra.note) notaDoDia = extra.note;
  var inicio = new Date(Date.now() - (dia - 1) * MS_DIA).toISOString();
  var partner = null;
  if (spec.modo === "parceiro" || spec.modo === "rival") {
    partner = { id: usuario.id + 1000, name: spec.parNome || "Par Teste" };
  }
  var categoria = spec.categoria || "aprendizagem";

  var mission = novaMissao(usuario, {
    id: 7,
    title: spec.titulo || "Ler uma página por dia",
    category: categoria,
    daily_minimum: typeof spec.minimo === "string" ? spec.minimo : "Uma página",
    why_it_matters: spec.porque === "" ? "" : (spec.porque || "Quero ler sem traduzir"),
    proof_mode: spec.prova || (categoria === "fitness" ? "workout_proof" : "study_note"),
    mode: spec.modo || "solo",
    match_preference: spec.esperando || spec.aguardando === "duo"
      ? "parceiro"
      : (spec.modo === "parceiro" ? "parceiro" : (spec.modo === "rival" ? "rival" : null)),
    status: spec.status || (spec.esperando ? "waiting" : "active"),
    started_at: inicio,
    partner_id: partner ? partner.id : null,
    partner_name: partner ? partner.name : null,
    user_score: feitos.length,
    partner_score: (spec.parFeitos || []).length,
    pair_started_at: partner ? inicio : null
  });
  if (spec.aguardando) mission.pending_invite = spec.aguardando;
  /* Chat: depois de bloquear, o par acabou (a missão fica em Solo). */
  if (spec.parSaiu || chatBloqueados[usuario.email + "|" + nome]) {
    mission.mode = "solo";
    mission.partner_id = null;
    mission.partner_name = null;
    mission.pair_started_at = null;
  } else if (spec.souParceiro && partner) {
    /* Duo na missão da outra pessoa: ela é a dona, eu sou o par (os ids também). */
    mission.user_id = partner.id;
    mission.partner_id = usuario.id;
    mission.user_name = partner.name;
    mission.partner_name = usuario.username;
  }
  var descrita = usuario.email + "|" + nome;
  mission.context = Object.prototype.hasOwnProperty.call(descricoesDoCenario, descrita) ? descricoesDoCenario[descrita] : (spec.contexto || null);
  mission = soDoDono(mission, usuario.id, spec.servidorAntigo === true);
  if (diasDaSemana) mission.mission_weekdays = diasDaSemana;
  if (typeof spec.duracao === "number" && isFinite(spec.duracao) && spec.duracao >= 1) {
    mission.duration_days = Math.floor(spec.duracao);
    var inicioDuracao = new Date(mission.started_at).getTime();
    if (!isNaN(inicioDuracao)) mission.ends_at = new Date(inicioDuracao + mission.duration_days * MS_DIA).toISOString();
  }
  var extraDias = extensoes[usuario.email + "|" + nome] || 0;
  if (extraDias > 0) {
    mission.duration_days += extraDias;
    var inicioMs = new Date(mission.started_at).getTime();
    if (!isNaN(inicioMs)) {
      mission.ends_at = new Date(inicioMs + mission.duration_days * MS_DIA).toISOString();
    }
    if (mission.status === "completed") mission.status = "active";
  }

  /* Como no servidor (GET /api/checkins/:id): um grupo por id de quem registrou.
     Quem não tem registro não aparece. */
  var progress = {};
  if (feitos.length) progress[String(usuario.id)] = {
    username: usuario.username,
    checkins: feitos.map(function (diaFeito) {
      var item = {
        day: diaFeito,
        completed: true,
        note: diaFeito === dia && notaDoDia ? notaDoDia : null
      };
      if (!spec.omitirDificeis && (Array.isArray(spec.dificeis) || acrescentouDificil)) {
        item.difficult = dificeis.indexOf(diaFeito) !== -1;
      }
      return item;
    })
  };
  if (partner && (spec.parFeitos || []).length) {
    /* Do par: o dia, se fez e se foi difícil; nunca a nota. */
    progress[String(partner.id)] = {
      username: partner.name,
      checkins: spec.parFeitos.map(function (diaFeito) {
        return { day: diaFeito, completed: true, difficult: (spec.parDificeis || []).indexOf(diaFeito) !== -1, logged_late: false };
      })
    };
  }

  var streak = ajustarSequencia(sequenciaDe(new Set(feitos), dia, sequenciaDoCenario(spec, dificeis, restantes, acrescentouDificil)), spec);
  if (diasDaSemana) {
    /* Como o servidor: o dia livre não é falta e não pede recuperação. */
    Object.assign(streak, camposDosDias(mission, dia), {
      missed_yesterday: false,
      missed_days: 0,
      missed_days_before_today: 0,
      recovery_needed: false
    });
  }
  var diaServidor = typeof spec.diaServidor === "number" ? spec.diaServidor : dia;
  mission.day = diaServidor;
  mission.local_date = dataCivilHoje();
  streak.day = diaServidor;
  streak.local_date = mission.local_date;
  return {
    mission: mission,
    progress: { progress: progress },
    streak: streak,
    erroProgresso: spec.erroProgresso === true
  };
}

function ajustarSequencia(streak, spec) {
  if (spec.omitirMissedDays) delete streak.missed_days;
  if (spec.omitirAntes) delete streak.missed_days_before_today;
  if (spec.omitirOntem) delete streak.missed_yesterday;
  if (spec.forcarSequencia) {
    Object.keys(spec.forcarSequencia).forEach(function (chave) {
      streak[chave] = spec.forcarSequencia[chave];
    });
  }
  return streak;
}

/* Contexto da missão (PR 63 do servidor; decisão de 01/12). As frases são as
   do servidor no PR 64 (head ffed7f1), com «descrição».
   - POST /api/missions aceita context (até 280; vazio fica de fora).
   - PATCH /api/missions/:id/context { context }: vazio apaga; «crise-teste» no
     texto → 200 crisis: true e nada gravado; missão de outra pessoa → 404.
   Cenários (?cenario=): contexto-antigo → 404 (servidor sem a rota);
   contexto-lento → espera; contexto-400 → 400 com a frase do servidor;
   contexto-indisponivel → 503 (antes da 021, também ao criar com contexto). */
var CONTEXTO_MAX = 280;

function textoDoContexto(valor) {
  if (valor === undefined || valor === null) return { ok: true, valor: null };
  if (typeof valor !== "string") return { ok: false };
  var t = valor.replace(/\s+/g, " ").trim();
  if (!t) return { ok: true, valor: null };
  if (Array.from(t).length > CONTEXTO_MAX) return { ok: false, longo: true };
  return { ok: true, valor: t };
}

async function criarMissaoComContexto(email, corpo, req) {
  var lido = textoDoContexto(corpo && corpo.context);
  if (!lido.ok) return { status: 400, dados: { error: "A descrição passou do limite de 280 letras. Encurte um pouco e guarde de novo.", code: "context_too_long" } };
  if (lido.valor && nomeDoCenario(req) === "contexto-indisponivel") {
    return { status: 503, dados: { error: "Ainda não dá para guardar a descrição. Tente de novo mais tarde.", code: "context_unavailable" } };
  }
  var resultado = await criarMissao(email, corpo);
  if (resultado.status === 201 && resultado.dados && resultado.dados.mission) resultado.dados.mission.context = lido.valor;
  return resultado;
}

async function contextoMock(email, id, corpo, cenario) {
  if (/contexto-antigo/.test(cenario || "")) return { status: 404, dados: { error: "Não encontrado." } };
  /* contexto-lento: espera antes de responder (para ver «Guardando…»);
     contexto-400: o 400 do servidor com a frase dele. */
  if (/contexto-lento/.test(cenario || "")) await new Promise(function (r) { setTimeout(r, ESPERA_LENTA_MS); });
  if (/contexto-400/.test(cenario || "")) return { status: 400, dados: { error: "A descrição passou do limite de 280 letras. Encurte um pouco e guarde de novo.", code: "context_too_long" } };
  var bruto = corpo ? corpo.context : undefined;
  if (typeof bruto === "string" && bruto.toLowerCase().indexOf("crise-teste") !== -1) {
    return { status: 200, dados: { saved: false, crisis: true, crisis_level: "alto", message: "A descrição não foi guardada. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo." } };
  }
  if (bruto === undefined) return { status: 400, dados: { error: "A descrição precisa ser um texto. Escreva de novo e guarde.", code: "invalid_context" } };
  var lido = textoDoContexto(bruto);
  if (!lido.ok) return { status: 400, dados: { error: lido.longo ? "A descrição passou do limite de 280 letras. Encurte um pouco e guarde de novo." : "A descrição precisa ser um texto. Escreva de novo e guarde.", code: lido.longo ? "context_too_long" : "invalid_context" } };
  if (cenario === "contexto-indisponivel") return { status: 503, dados: { error: "Ainda não dá para guardar a descrição. Tente de novo mais tarde.", code: "context_unavailable" } };
  /* Só o dono escreve (PR 102 do servidor); para as outras pessoas, 404. */
  var conta = CENARIO_POR_EMAIL[email] || (/^descricao-/.test(cenario || "") ? cenario : "");
  var pacote = conta ? montarCenario(conta, usuarios[email]) : null;
  var doCenario = pacote && pacote.mission && String(pacote.mission.id) === String(id) ? pacote.mission : null;
  if (doCenario && doCenario.user_id !== usuarios[email].id && CENARIOS[conta].servidorAntigo !== true) doCenario = null;
  var missao = doCenario || acharMissao(email, id);
  if (!missao) return { status: 404, dados: { error: "Missão não encontrada." } };
  if (doCenario) descricoesDoCenario[email + "|" + conta] = lido.valor;
  missao.context = lido.valor;
  return { status: 200, dados: { saved: true, context: lido.valor, message: lido.valor ? "Descrição guardada." : "Descrição apagada." } };
}

function acharMissao(email, id) {
  var lista = usuarios[email].missoes;
  for (var i = 0; i < lista.length; i++) {
    if (String(lista[i].id) === String(id)) return lista[i];
  }
  return null;
}

function progressoGuardado(email, id) {
  var usuario = usuarios[email];
  var lista = usuario.checkins[id] || [];
  var progress = {};
  if (lista.length) {
    progress[String(usuario.id)] = {
      username: usuario.username,
      checkins: lista.map(function (item) {
        var saida = {
          day: item.day,
          completed: item.completed === true,
          note: item.note || null
        };
        if (item.difficult === true) saida.difficult = true;
        return saida;
      })
    };
  }
  return { progress: progress };
}

/* Chave de teste: só neste computador. Muda a cada pedido, como no servidor. */
function chaveDeTeste(email) {
  proximaChaveRecuperacao += 1;
  return "teste-local." + Buffer.from(String(email), "utf8").toString("base64url") + "." + proximaChaveRecuperacao.toString(36);
}

function chaveValidaPara(chave, email) {
  var partes = String(chave).split(".");
  return partes.length === 3 && partes[0] === "teste-local" &&
    partes[1] === Buffer.from(String(email), "utf8").toString("base64url") &&
    /^[a-z0-9]+$/.test(partes[2]);
}

function chaveRecuperacaoMock(acesso) {
  return { status: 200, dados: { key: chaveDeTeste(acesso.email), days: 90 } };
}

function recuperarMock(corpo) {
  var email = typeof corpo.email === "string" ? corpo.email.trim().toLowerCase() : "";
  var chave = typeof corpo.key === "string" ? corpo.key.trim() : "";
  var senha = typeof corpo.password === "string" ? corpo.password : "";
  var agora = Date.now();
  var tentativa = tentativasRecuperacao[email];
  if (tentativa && tentativa.ate > agora) {
    var faltam = Math.ceil((tentativa.ate - agora) / 1000);
    return { status: 429, dados: { error: "Muitas tentativas com a chave errada. Tente de novo em 15 minutos.", code: "too_many_attempts", retryAfter: faltam } };
  }
  if (!email || !chave || !senha) {
    return { status: 400, dados: { error: "Preencha o e-mail, a chave e a nova senha." } };
  }
  if (senha.length < 6) {
    return { status: 400, dados: { error: "Password deve ter pelo menos 6 caracteres." } };
  }
  if (senha.length > 200) {
    return { status: 400, dados: { error: "Password deve ter no máximo 200 caracteres." } };
  }
  if (!chaveValidaPara(chave, email) || !usuarios[email] || chavesRecuperacaoUsadas[chave]) {
    tentativa = tentativa || { erros: 0, ate: 0 };
    tentativa.erros += 1;
    if (tentativa.erros >= 5) {
      tentativa.ate = agora + 15 * 60 * 1000;
      tentativasRecuperacao[email] = tentativa;
      return { status: 429, dados: { error: "Muitas tentativas com a chave errada. Tente de novo em 15 minutos.", code: "too_many_attempts", retryAfter: 900 } };
    }
    tentativasRecuperacao[email] = tentativa;
    return { status: 400, dados: { error: "Chave inválida ou vencida. Confira o arquivo salvo.", code: "invalid_recovery_key" } };
  }
  delete tentativasRecuperacao[email];
  usuarios[email].senha = senha;
  chavesRecuperacaoUsadas[chave] = true;
  return { status: 200, dados: { ok: true } };
}

async function login(corpo) {
  var email = typeof corpo.email === "string" ? corpo.email.trim() : "";
  var senha = typeof corpo.password === "string" ? corpo.password : "";
  if (!email || !senha) {
    return { status: 400, dados: { error: "Email e password são obrigatórios." } };
  }
  if (email === "falha@exemplo.com") {
    return { status: 500, dados: { error: "Erro interno." } };
  }
  if (email === "lento@exemplo.com") {
    await new Promise(function (resolver) {
      setTimeout(resolver, ESPERA_LENTA_MS);
    });
  }
  if (senha === "errada") {
    return { status: 401, dados: { error: "Credenciais inválidas." } };
  }
  return { status: 200, dados: sessao(email, "pessoa") };
}

function cadastro(corpo) {
  var username = typeof corpo.username === "string" ? corpo.username.trim() : "";
  var email = typeof corpo.email === "string" ? corpo.email.trim() : "";
  var senha = typeof corpo.password === "string" ? corpo.password : "";
  if (!username || !email || !senha) {
    return { status: 400, dados: { error: "Todos os campos são obrigatórios." } };
  }
  if (senha.length < 6) {
    return { status: 400, dados: { error: "Password deve ter pelo menos 6 caracteres." } };
  }
  /* Caso negado do site: 403 sem o campo under_age (a tela tem de mostrar a do menor). */
  if (email === "menor-sem-campo@exemplo.com") {
    return { status: 403, dados: { error: MSG_MENOR } };
  }
  var idade = conferirIdade(corpo.birth_date);
  if (!idade.ok) return { status: idade.status, dados: idade.dados };
  /* Aceite depois da idade, como no servidor (PR 28). Nada é criado sem ele. */
  var aceite = conferirAceite(corpo, false);
  if (!aceite.ok) return { status: aceite.status, dados: aceite.dados };
  if (email === "termos-mudaram@exemplo.com") {
    return { status: 400, dados: { error: MSG_VERSAO_ANTIGA, code: "legal_version_outdated", current_terms_version: VERSAO_TERMOS, current_privacy_version: VERSAO_PRIVACIDADE } };
  }
  if (emailsUsados[email] || nomesUsados[username]) {
    return { status: 400, dados: { error: "Email ou username já está em uso." } };
  }
  if (email === "falha@exemplo.com") {
    return { status: 500, dados: { error: "Erro interno." } };
  }
  if (email === "sem-migracao@exemplo.com") {
    return { status: 503, dados: { error: "Não deu para criar a conta agora. Tente de novo mais tarde." } };
  }
  emailsUsados[email] = true;
  nomesUsados[username] = true;
  var criada = sessao(email, username);
  /* Conta nova: como no servidor, ainda sem resposta sobre a nota. */
  usuarios[email].notaConsent = null;
  usuarios[email].notaConsentEm = null;
  return { status: 201, dados: criada };
}

/* Como lib/adult-age.js do servidor: a data só é conferida, nunca guardada. */
var MSG_DATA_FALTA = "Falta a data de nascimento. Preencha e envie de novo.";
var MSG_DATA_INVALIDA = "A data de nascimento não parece certa. Use o formato dia, mês e ano e envie de novo.";
var MSG_MENOR = "O Nexus é só para maiores de 18 anos, por isso não dá para criar a conta agora. Nada do que você escreveu foi guardado.";

function conferirIdade(valor, agora) {
  if (valor === undefined || valor === null || valor === "") {
    return { ok: false, status: 400, dados: { error: MSG_DATA_FALTA } };
  }
  var m = typeof valor === "string" ? valor.match(/^(\d{4})-(\d{2})-(\d{2})$/) : null;
  if (!m) return { ok: false, status: 400, dados: { error: MSG_DATA_INVALIDA } };
  var ano = Number(m[1]);
  var mes = Number(m[2]);
  var dia = Number(m[3]);
  var data = new Date(Date.UTC(ano, mes - 1, dia));
  if (data.getUTCFullYear() !== ano || data.getUTCMonth() !== mes - 1 || data.getUTCDate() !== dia) {
    return { ok: false, status: 400, dados: { error: MSG_DATA_INVALIDA } };
  }
  /* Hoje no fuso mais atrasado (UTC-12): ninguém faz 18 antes da hora. */
  var hoje = new Date((typeof agora === "number" ? agora : Date.now()) - 12 * 60 * 60 * 1000);
  var hojeUtc = Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate());
  if (data.getTime() > hojeUtc) return { ok: false, status: 400, dados: { error: MSG_DATA_INVALIDA } };
  /* Date.UTC leva 29/02 de ano não bissexto para 01/03. */
  var dezoito = Date.UTC(ano + 18, mes - 1, dia);
  if (dezoito > hojeUtc) return { ok: false, status: 403, dados: { error: MSG_MENOR, under_age: true } };
  return { ok: true };
}

function listarMissoes(email) {
  return { status: 200, dados: usuarios[email].missoes.map(paraLista) };
}

/* Crise no contrato (PR 47 do servidor): qualquer texto do pedido com o
   marcador de teste «crise-teste» (título, mínimo, porquê...) responde 200 com
   crisis: true e NÃO cria a missão. O mock não lê o texto de verdade: o
   sinal é só o marcador. */
function criseNoContratoMock(corpo) {
  var dados = corpo && typeof corpo === "object" ? corpo : {};
  var achou = Object.keys(dados).some(function (chave) {
    return typeof dados[chave] === "string" && dados[chave].toLowerCase().indexOf("crise-teste") !== -1;
  });
  if (!achou) return null;
  return {
    status: 200,
    dados: {
      saved: false,
      crisis: true,
      crisis_level: "alto",
      message: "A missão não foi criada. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo."
    }
  };
}

var AREAS_MISSAO = ["mente", "corpo", "rotina"];

function lerAreaMissao(valor) {
  if (valor === undefined || valor === null) return { ok: true, valor: null };
  if (typeof valor !== "string" || AREAS_MISSAO.indexOf(valor) === -1) {
    return { ok: false, status: 400, dados: { error: "Escolha uma área: Mente, Corpo ou Rotina.", code: "invalid_area" } };
  }
  return { ok: true, valor: valor };
}

function lerAssuntoMissao(valor) {
  if (valor === undefined || valor === null) return { ok: true, valor: null };
  if (typeof valor !== "string") {
    return { ok: false, status: 400, dados: { error: "O assunto precisa ser um texto curto.", code: "invalid_subject" } };
  }
  var texto = valor.replace(/\s+/g, " ").trim();
  if (!texto) return { ok: true, valor: null };
  if (Array.from(texto).length > 60) {
    return { ok: false, status: 400, dados: { error: "O assunto passou de 60 caracteres. Encurte um pouco e envie de novo.", code: "invalid_subject" } };
  }
  return { ok: true, valor: texto };
}

/* Duração da missão (decisão de 05/12), como a rota de verdade: 7, 14 ou 30.
   Sem o campo, 30. Outro valor → 400 code invalid_duration, sem criar.
   Missões de exemplo sem duração continuam com 30. */
function duracaoMock(valor) {
  return [7, 14, 30].indexOf(valor) === -1 ? 30 : valor;
}

function lerDuracaoMissao(valor) {
  if (valor === undefined || valor === null || valor === "") return { ok: true, valor: 30 };
  var n = typeof valor === "number" || typeof valor === "string" ? Number(valor) : NaN;
  if ([7, 14, 30].indexOf(n) === -1) {
    return { ok: false, status: 400, dados: { error: "A missao dura 7, 14 ou 30 dias.", code: "invalid_duration" } };
  }
  return { ok: true, valor: n };
}

async function criarMissao(email, corpo) {
  var title = typeof corpo.title === "string" ? corpo.title.trim() : "";
  var category = typeof corpo.category === "string" ? corpo.category.trim() : "";
  if (!title || !category) {
    return { status: 400, dados: { error: "Titulo e categoria sao obrigatorios." } };
  }
  var temDias = corpo.mission_weekdays !== undefined && corpo.mission_weekdays !== null;
  var dias = validarDias(corpo.mission_weekdays);
  if (!dias.ok) return { status: 400, dados: { error: dias.erro } };
  var area = lerAreaMissao(corpo.area);
  if (!area.ok) return { status: area.status, dados: area.dados };
  var assunto = lerAssuntoMissao(corpo.subject);
  if (!assunto.ok) return { status: assunto.status, dados: assunto.dados };
  var duracao = lerDuracaoMissao(corpo.duration_days);
  if (!duracao.ok) return { status: duracao.status, dados: duracao.dados };
  /* «Quando e onde»: como o servidor, aparado, até 120 letras. */
  var janela = typeof corpo.commitment_window === "string" ? corpo.commitment_window.trim() : "";
  if (Array.from(janela).length > 120) return { status: 400, dados: { error: "O «quando e onde» passou do limite de 120 letras. Encurte um pouco e guarde de novo.", code: "commitment_window_too_long" } };
  if (title === "falha") {
    return { status: 500, dados: { error: "Erro ao criar missao." } };
  }
  if (temDias && title === "sem-migracao") {
    return { status: 503, dados: { error: "A escolha dos dias da missão ainda não está disponível. Crie a missão sem escolher os dias ou tente mais tarde." } };
  }
  if ((area.valor || assunto.valor) && title === "sem-area") {
    return { status: 503, dados: { error: "A escolha da área da missão ainda não está disponível. Crie a missão sem escolher a área ou tente mais tarde.", code: "area_unavailable" } };
  }
  if (temDias && title === "dias-servidor") {
    return { status: 400, dados: { error: MSG_DIAS_MINIMO } };
  }
  /* Várias missões (decisão de 01/12): no máximo 3 ativas ao mesmo tempo.
     Como o servidor (PR 65+ do nexus-backend): 409 mission_limit, sem criar.
     O formato exato do corpo segue o que se sabe do servidor; o site lê
     só o code e o limit. */
  var ativasAgora = (usuarios[email].missoes || []).filter(function (m) { return m.status === "active" || m.status === "waiting"; }).length;
  if (ativasAgora >= LIMITE_MISSOES_MOCK) {
    var frase = "Você já tem " + LIMITE_MISSOES_MOCK + " missões ativas. Termine ou abandone uma para abrir outra.";
    return { status: 409, dados: { error: frase, message: frase, code: "mission_limit", limit: LIMITE_MISSOES_MOCK, active: ativasAgora } };
  }
  if (title === "lento") {
    await new Promise(function (resolver) {
      setTimeout(resolver, ESPERA_MISSAO_MS);
    });
  }
  var mission = novaMissao(usuarios[email], {
    title: title,
    category: category,
    daily_minimum: typeof corpo.daily_minimum === "string" ? corpo.daily_minimum : null,
    why_it_matters: typeof corpo.why_it_matters === "string" ? corpo.why_it_matters : null,
    proof_mode: typeof corpo.proof_mode === "string" && corpo.proof_mode ? corpo.proof_mode : "self_report",
    mode: "solo",
    status: "active",
    mission_weekdays: dias.valor,
    area: area.valor,
    subject: assunto.valor,
    commitment_window: janela || null,
    duration_days: duracao.valor
  });
  usuarios[email].missoes.unshift(mission);
  return {
    status: 201,
    dados: {
      mission: mission,
      matched: false,
      matchedWith: null,
      matchingEnabled: false,
      message: "Missao solo criada."
    }
  };
}

function inscrever(email, corpo) {
  var sub = corpo && corpo.subscription;
  if (!sub || !sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) {
    return { status: 400, dados: { error: "Subscricao invalida." } };
  }
  usuarios[email].avisos.push({
    endpoint: sub.endpoint,
    keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }
  });
  return { status: 200, dados: { success: true, message: "Notificacoes ativadas." } };
}

async function salvarLembrete(email, corpo, cenario) {
  if (cenario === "lembrete-erro") {
    return { status: 500, dados: { error: "Não foi possível salvar o horário." } };
  }
  if (cenario === "lembrete-lento") {
    await new Promise(function (resolver) {
      setTimeout(resolver, ESPERA_MISSAO_MS);
    });
  }
  var hora = typeof corpo.reminder_time === "string" ? corpo.reminder_time : "";
  var fuso = typeof corpo.timezone === "string" ? corpo.timezone.trim() : "";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora) || !fuso) {
    return { status: 400, dados: { error: "Horário inválido." } };
  }
  usuarios[email].lembrete = { reminder_time: hora, timezone: fuso };
  return { status: 200, dados: { reminder_time: hora, timezone: fuso } };
}

var MSG_LIMITE_DIFICIL = "Você já usou os 4 dias difíceis desta missão.";
var MSG_SEGUIDOS_DIFICIL = "Não dá para ter mais de 2 dias difíceis seguidos.";
var MSG_MINIMO_DIFICIL = "Para marcar o dia difícil, confirme que fez o mínimo do contrato e tente de novo.";

function checkinDeResposta(id, email, dia, noteLimpa, querDificil, spec) {
  var checkin = {
    id: 1,
    mission_id: Number(id),
    user_id: usuarios[email].id,
    day_number: dia,
    completed: true,
    note: noteLimpa,
    created_at: new Date().toISOString()
  };
  if (querDificil && spec && spec.respostaColuna) checkin.is_difficult = true;
  else if (querDificil) checkin.difficult = true;
  return checkin;
}

function erroDeDificil(email, id, cenario, spec, dia) {
  var dias = [];
  function por(n) {
    if (!isFinite(n) || n === dia || dias.indexOf(n) !== -1) return;
    dias.push(n);
  }
  if (spec && Array.isArray(spec.dificeis) && !spec.omitirDificeis) {
    spec.dificeis.forEach(function (item) { por(Number(item)); });
  }
  var extra = cenario ? registroDoCenario[email + "|" + cenario] : null;
  if (extra && extra.difficult === true) por(Number(extra.day));
  if (!spec) {
    var lista = usuarios[email].checkins[String(id)] || [];
    lista.forEach(function (item) {
      if (item.difficult === true) por(Number(item.day));
    });
  }
  if (dias.length >= 4) return MSG_LIMITE_DIFICIL;
  if (dias.indexOf(dia - 1) !== -1 && dias.indexOf(dia - 2) !== -1) return MSG_SEGUIDOS_DIFICIL;
  return "";
}

function erroDeProva(proof, note) {
  var text = typeof note === "string" ? note.trim() : "";
  if (proof === "workout_proof" && text.length < 8) {
    return "Esta missao exige uma prova curta antes do check-in.";
  }
  if (proof === "study_note" && text.length < 12) {
    return "Esta missao de estudo exige uma nota curta com o que estudaste hoje.";
  }
  if (proof === "artifact_note" && text.length < 12) {
    return "Esta missao exige um registo curto do que produziste hoje.";
  }
  if (proof === "text_note" && text.length < 8) {
    return "Esta missao exige uma nota curta antes do check-in.";
  }
  return "";
}

var LIMITE_NOTA = 280;
var MSG_NOTA_LONGA = "A frase passou de 280 caracteres. Encurte um pouco e envie de novo.";

async function registrarCheckin(email, corpo, cenario) {
  var id = corpo && corpo.mission_id;
  if (!id) return { status: 400, dados: { error: "mission_id é obrigatório." } };
  var spec = cenario && CENARIOS[cenario] ? CENARIOS[cenario] : null;
  if (spec && spec.erroPost === 500) {
    return { status: 500, dados: { error: "Erro ao registar check-in." } };
  }
  if (spec && spec.erroPost === "prova") {
    return { status: 400, dados: { error: "Esta missao de estudo exige uma nota curta com o que estudaste hoje." } };
  }
  if (spec && spec.erroPost === "seguidos") {
    return { status: 400, dados: { error: MSG_SEGUIDOS_DIFICIL } };
  }
  if (spec && spec.erroPost === "quatro") {
    return { status: 400, dados: { error: MSG_LIMITE_DIFICIL } };
  }
  if (spec && spec.espera) {
    await new Promise(function (resolver) {
      setTimeout(resolver, ESPERA_MISSAO_MS);
    });
  }

  var pacote = cenario ? montarCenario(cenario, usuarios[email]) : null;
  var missao = pacote && pacote.mission ? pacote.mission : acharMissao(email, id);
  if (!missao || String(missao.id) !== String(id)) {
    return { status: 404, dados: { error: "Missão não encontrada." } };
  }
  if (missao.status !== "active") {
    return { status: 400, dados: { error: "Missão não está ativa." } };
  }
  var nota = typeof corpo.note === "string" ? corpo.note : "";
  /* Igual ao servidor: o dia difícil pede minimum_done: true (o toque
     «Fiz o mínimo») e não pede a prova escrita. O check-in comum pede. */
  var pedeDificil = corpo && corpo.difficult === true;
  if (pedeDificil && corpo.minimum_done !== true) {
    return { status: 400, dados: { error: MSG_MINIMO_DIFICIL } };
  }
  var crise = !!(spec && spec.crisePost);
  /* Lista de transtorno alimentar na nota (PR 66): o dia conta, a nota não é
     guardada e a resposta leva crisis_kind. A nota não tem aviso calmo. */
  var alimentarNota = alimentarMock(nota);
  if (alimentarNota && alimentarNota.aviso) alimentarNota = null;
  if (alimentarNota) crise = true;
  /* Como no servidor: mais de 280 caracteres reais dá 400, mas o filtro
     de crise vem antes (nota com crise não chega a este limite). */
  if (!crise && Array.from(nota).length > LIMITE_NOTA) {
    return { status: 400, dados: { error: MSG_NOTA_LONGA } };
  }
  /* Como no servidor: com crise, a prova escrita não é exigida. */
  var prova = (pedeDificil || crise) ? null : erroDeProva(missao.proof_mode, nota);
  if (prova) return { status: 400, dados: { error: prova } };
  var dia = numeroDoDia(missao.started_at);
  if (dia > missao.duration_days) {
    return { status: 400, dados: { error: "A missão já terminou." } };
  }
  /* Como o servidor (PR 16): num dia livre, comum ou difícil, nada é gravado. */
  if (!verificadorDe(missao)(dia)) {
    var livre = { error: MSG_DIA_LIVRE, free_day: true };
    if (crise) livre.crisis = true;
    return { status: 400, dados: livre };
  }
  var querDificil = corpo && corpo.difficult === true && !(spec && spec.ignoraDifficult);
  if (querDificil) {
    var bloqueio = erroDeDificil(email, id, cenario, spec, dia);
    if (bloqueio) return { status: 400, dados: { error: bloqueio } };
  }

  var already = false;
  if (spec && spec.postJaFeito) already = true;
  else if (pacote && pacote.streak && pacote.streak.today_done) already = true;
  else {
    var lista = usuarios[email].checkins[String(id)] || [];
    already = lista.some(function (item) {
      return Number(item.day) === dia && item.completed === true;
    });
  }

  /* Como no servidor: com crise, a nota não é guardada; sem o «sim» da
     pessoa (PR 27), também não. */
  var noteLimpa = !crise && nota.trim() && usuarios[email].notaConsent === true ? nota.trim() : null;
  if (!pacote) {
    if (!usuarios[email].checkins[String(id)]) usuarios[email].checkins[String(id)] = [];
    var guardados = usuarios[email].checkins[String(id)];
    var achei = false;
    guardados.forEach(function (item) {
      if (Number(item.day) === dia) {
        item.completed = true;
        item.note = noteLimpa;
        if (querDificil) item.difficult = true;
        achei = true;
      }
    });
    if (!achei) guardados.push({ day: dia, completed: true, note: noteLimpa, difficult: querDificil });
  }
  if (cenario) {
    registroDoCenario[email + "|" + cenario] = { day: dia, note: noteLimpa, difficult: querDificil };
  }

  var resposta = {
    checkin: checkinDeResposta(id, email, dia, noteLimpa, querDificil, spec),
    day: dia,
    local_date: dataCivilHoje(),
    already_done: already,
    note_saved: noteLimpa !== null,
    message: already ? ("Dia " + dia + " já estava registado!") : ("Dia " + dia + " registado! 🔥")
  };
  if (crise) {
    resposta.crisis = true;
    resposta.crisis_level = alimentarNota ? alimentarNota.crisis_level : "alto";
    if (alimentarNota) resposta.crisis_kind = alimentarNota.crisis_kind;
  }
  return { status: 201, dados: resposta };
}

function contarFeitos(checkins) {
  var n = 0;
  (checkins || []).forEach(function (item) {
    if (item && item.completed === true) n += 1;
  });
  return n;
}

function grupoDoProgresso(progresso, id) {
  if (!progresso || !progresso.progress || id == null) return null;
  return progresso.progress[String(id)] || null;
}

function diasDoGrupo(progresso, id) {
  var grupo = grupoDoProgresso(progresso, id);
  if (!grupo) return 0;
  return contarFeitos(grupo.checkins);
}

function sequenciaAtual(checkins, dia) {
  var feitos = {};
  (checkins || []).forEach(function (item) {
    if (item && item.completed === true) feitos[item.day] = true;
  });
  var streak = 0;
  var d;
  for (d = dia; d >= 1; d--) {
    if (feitos[d]) streak += 1;
    else break;
  }
  return streak;
}

/* A mesma forma da rota de verdade. A chave null vira a string "null". */
function corpoDoPlacar(missao, progresso, email) {
  var usuario = usuarios[email];
  var diasDono = diasDoGrupo(progresso, missao.user_id);
  var diasPar = missao.partner_id ? diasDoGrupo(progresso, missao.partner_id) : 0;
  var scores = {};
  scores[missao.user_name == null ? "null" : String(missao.user_name)] = diasDono;
  scores[missao.partner_name == null ? "null" : String(missao.partner_name)] = diasPar;
  var meus = grupoDoProgresso(progresso, usuario.id);
  var leader = "Empate!";
  if (diasDono > diasPar) leader = missao.user_name;
  else if (diasPar > diasDono) leader = missao.partner_name;
  /* Pontos do Rival (PR 37): 10 por dia cumprido. */
  var points = {};
  Object.keys(scores).forEach(function (k) { points[k] = scores[k] * 10; });
  return {
    mission_id: missao.id,
    mode: missao.mode,
    scores: scores,
    points: points,
    points_per_day: 10,
    leader: leader,
    my_streak: sequenciaAtual(meus && meus.checkins, numeroDoDia(missao.started_at))
  };
}

function abandonarMissaoMock(email, id, cenario) {
  var pacote = cenario ? montarCenario(cenario, usuarios[email]) : null;
  var missao = null;
  if (pacote && pacote.mission && String(pacote.mission.id) === String(id)) missao = pacote.mission;
  else if (!pacote || pacote.vazio || pacote.erro) missao = acharMissao(email, id);
  if (pacote && pacote.mission && String(pacote.mission.id) !== String(id)) missao = null;
  if (!missao || String(missao.id) !== String(id) || missao.status !== "active") {
    return { status: 404, dados: { error: "Missao ativa nao encontrada." } };
  }
  var usuario = usuarios[email];
  var temPar = missao.partner_id && missao.mode !== "solo";
  if (!temPar) {
    if (missao.user_id !== usuario.id) {
      return { status: 403, dados: { error: "Nao autorizado para encerrar esta missao." } };
    }
    missao.status = "abandoned";
    missao.ends_at = new Date().toISOString();
    return { status: 200, dados: { success: true, message: "Missao solo encerrada." } };
  }
  /* Grande Irmão do Duo: o par acabou, as notas somem para os dois. */
  apagarGiDuoDaMissao(missao.id);
  if (missao.partner_id === usuario.id) {
    missao.partner_id = null;
    missao.partner_name = null;
    missao.mode = "solo";
  } else if (missao.user_id === usuario.id) {
    missao.user_id = missao.partner_id;
    missao.user_name = missao.partner_name;
    missao.partner_id = null;
    missao.partner_name = null;
    missao.mode = "solo";
  } else {
    return { status: 403, dados: { error: "Nao autorizado para encerrar esta missao." } };
  }
  return {
    status: 200,
    dados: { success: true, message: "Saíste da missão. A outra pessoa continua em solo." }
  };
}

function estenderMissao(email, id, corpo, cenario) {
  if (!corpo || Number(corpo.days) !== 36) {
    return { status: 400, dados: { error: "Dias inválidos." } };
  }
  if (cenario === "extend-erro") {
    return { status: 500, dados: { error: "Não foi possível abrir os próximos 36 dias." } };
  }
  var spec = cenario && CENARIOS[cenario] ? CENARIOS[cenario] : null;
  var pacote = spec ? montarCenario(cenario, usuarios[email]) : null;
  var missao = pacote && pacote.mission ? pacote.mission : acharMissao(email, id);
  if (!missao || String(missao.id) !== String(id)) {
    return { status: 404, dados: { error: "Missão não encontrada." } };
  }
  if (!pacote) {
    missao.duration_days = Number(missao.duration_days) + 36;
    var inicioMs = new Date(missao.started_at).getTime();
    if (!isNaN(inicioMs)) {
      missao.ends_at = new Date(inicioMs + missao.duration_days * MS_DIA).toISOString();
    }
    if (missao.status === "completed") missao.status = "active";
    return { status: 200, dados: { mission: missao, days: 36 } };
  }
  extensoes[email + "|" + cenario] = (extensoes[email + "|" + cenario] || 0) + 36;
  var deNovo = montarCenario(cenario, usuarios[email]);
  return { status: 200, dados: { mission: deNovo.mission, days: 36 } };
}

var bloqueiosPorPessoa = {};
/* Bloqueio pela Comunidade (PR 91 do servidor): quem bloqueou quem, pelo
   apelido (no mock o apelido é único). Vale nos dois sentidos. */
var bloqueadosNaComunidade = {};
var pedidosDeBloqueio = { total: 0, ultimos: [] };
function bloqueadoEntre(email, username) {
  var meu = usuarios[email] ? usuarios[email].username : "";
  if (bloqueadosNaComunidade[email] && bloqueadosNaComunidade[email][username]) return true;
  return Object.keys(bloqueadosNaComunidade).some(function (outro) {
    return usuarios[outro] && usuarios[outro].username === username && bloqueadosNaComunidade[outro][meu];
  });
}
var donoDoBloqueio = {};
var proximoIdBloqueio = 1001;

function criarBloqueio(email, username, createdAt) {
  var id = proximoIdBloqueio;
  proximoIdBloqueio += 1;
  donoDoBloqueio[String(id)] = email;
  return { block_id: id, username: username, created_at: createdAt };
}

function listaDeBloqueios(email) {
  if (!bloqueiosPorPessoa[email]) {
    bloqueiosPorPessoa[email] = [
      criarBloqueio(email, "Pessoa Leste", "2026-11-23T12:00:00.000Z"),
      criarBloqueio(email, "Pessoa Oeste", "2026-11-02T12:00:00.000Z")
    ];
  }
  return bloqueiosPorPessoa[email];
}

function publicoBloqueio(item) {
  return { block_id: item.block_id, username: item.username, created_at: item.created_at };
}

function copiaDeBloqueios(email) {
  return listaDeBloqueios(email).map(publicoBloqueio).sort(function (a, b) {
    return String(b.created_at).localeCompare(String(a.created_at));
  }).slice(0, 100);
}

function removerMeuBloqueio(email, id) {
  if (donoDoBloqueio[String(id)] !== email) return;
  var desfeito = (bloqueiosPorPessoa[email] || []).filter(function (item) { return String(item.block_id) === String(id); })[0];
  if (desfeito && bloqueadosNaComunidade[email]) delete bloqueadosNaComunidade[email][desfeito.username];
  var lista = bloqueiosPorPessoa[email] || [];
  bloqueiosPorPessoa[email] = lista.filter(function (item) {
    return String(item.block_id) !== String(id);
  });
  delete donoDoBloqueio[String(id)];
}

function esperarBloqueio(resultado) {
  return new Promise(function (resolver) {
    setTimeout(function () { resolver(resultado); }, 8000);
  });
}

/* Lista e desbloqueio. Só em localhost, 127.0.0.1 e [::1].
   Fora disso responde 404 e não mexe na lista. */
function responderBloqueios(req, url) {
  if (!pedidoDeDesenvolvimento(req)) {
    return { status: 404, dados: { error: "Não encontrado." } };
  }
  var acesso = autorizar(req);
  if (acesso.status !== 200) return negar(acesso);
  var cenario = nomeDoCenario(req);
  var email = acesso.email;
  if (req.method === "GET" && url === "/api/users/me/blocks") {
    if (cenario === "bloqueados-erro") return { status: 500, dados: { error: "Não foi possível abrir a lista." } };
    if (cenario === "bloqueados-503") return { status: 503, dados: { error: "Esta parte ainda não está disponível." } };
    if (cenario === "bloqueados-429") return { status: 429, dados: { error: "Você pediu a lista muitas vezes. Espere um pouco e tente de novo." } };
    if (cenario === "bloqueados-vazio") return { status: 200, dados: { blocks: [] } };
    var lista = { status: 200, dados: { blocks: copiaDeBloqueios(email) } };
    if (cenario === "bloqueados-lento") return esperarBloqueio(lista);
    return lista;
  }
  var apagar = url.match(/^\/api\/users\/me\/blocks\/([^/]+)$/);
  if (apagar && req.method === "DELETE") {
    var id = "";
    try { id = decodeURIComponent(apagar[1]); } catch (erroId) { id = ""; }
    if (!/^[1-9]\d{0,17}$/.test(id)) return { status: 400, dados: { error: "Identificador inválido." } };
    if (cenario === "desbloqueio-erro" || cenario === "bloqueados-erro") {
      return { status: 500, dados: { error: "Não foi possível desbloquear agora." } };
    }
    if (cenario === "desbloqueio-503" || cenario === "bloqueados-503") {
      return { status: 503, dados: { error: "O desbloqueio ainda não está disponível." } };
    }
    if (cenario === "desbloqueio-429" || cenario === "bloqueados-429") {
      return { status: 429, dados: { error: "Você tentou desbloquear muitas vezes. Espere um pouco e tente de novo." } };
    }
    if (cenario === "desbloqueio-lento") {
      return new Promise(function (resolver) {
        setTimeout(function () {
          removerMeuBloqueio(email, id);
          resolver({ status: 200, dados: { unblocked: true } });
        }, 8000);
      });
    }
    removerMeuBloqueio(email, id);
    return { status: 200, dados: { unblocked: true } };
  }
  return { status: 404, dados: { error: "Não encontrado." } };
}

function negar(acesso) {
  return { status: acesso.status, dados: acesso.dados };
}

function responderHoje(req, res, email) {
  var caminho = req.url.split("?")[0];
  var cenario = cenarioDe(req, email);
  /* «missoes-varias» usa duas missões reais do mock: o detalhe, a sequência e
     o progresso da segunda precisam responder como os de qualquer missão. */
  var pacote = cenario && cenario !== "missoes-varias" ? montarCenario(cenario, usuarios[email]) : null;
  /* Missão nova criada pela tela numa conta de cenário (Dia 30 → «Começar
     outra missão», auditoria de 30/11, item 8): as rotas dessa missão respondem
     como as de qualquer missão do mock, e a lista vem da mais nova para a mais
     velha, como no servidor (ORDER BY created_at DESC), com a do cenário por
     último. Sem missão criada, nada muda. */
  var idPedido = caminho.match(/^\/api\/(?:missions|checkins)\/(\d+)/);
  if (pacote && pacote.mission && idPedido && idPedido[1] !== String(pacote.mission.id) && acharMissao(email, idPedido[1])) pacote = null;
  var criadas = (usuarios[email].missoes || []).filter(function (m) { return !pacote || !pacote.mission || String(m.id) !== String(pacote.mission.id); });

  if (caminho === "/api/missions") {
    if (pacote && pacote.erro) {
      enviar(res, 500, { error: "Erro ao listar missoes." });
      return true;
    }
    if (pacote && pacote.vazio) {
      enviar(res, 200, []);
      return true;
    }
    if (pacote) {
      enviar(res, 200, criadas.slice().reverse().map(paraLista).concat([paraLista(pacote.mission)]));
      return true;
    }
    var lista = listarMissoes(email);
    enviar(res, lista.status, lista.dados);
    return true;
  }

  var missao = caminho.match(/^\/api\/missions\/(\d+)$/);
  if (missao) {
    if (pacote && pacote.erro) {
      enviar(res, 500, { error: "Erro ao obter missao." });
      return true;
    }
    if (pacote && pacote.vazio) {
      enviar(res, 404, { error: "Missao nao encontrada." });
      return true;
    }
    if (pacote) {
      if (String(pacote.mission.id) !== missao[1]) {
        enviar(res, 404, { error: "Missao nao encontrada." });
        return true;
      }
      enviar(res, 200, comDiaDeHoje(pacote.mission));
      return true;
    }
    var achada = acharMissao(email, missao[1]);
    if (!achada) {
      enviar(res, 404, { error: "Missao nao encontrada." });
      return true;
    }
    enviar(res, 200, comDiaDeHoje(achada));
    return true;
  }

  var sequencia = caminho.match(/^\/api\/checkins\/(\d+)\/streak$/);
  if (sequencia) {
    if (pacote && pacote.erro) {
      enviar(res, 500, { error: "Erro ao calcular sequência." });
      return true;
    }
    if (pacote && !pacote.vazio) {
      if (String(pacote.mission.id) !== sequencia[1]) {
        enviar(res, 404, { error: "Missão não encontrada." });
        return true;
      }
      enviar(res, 200, topoComDia(pacote.streak, pacote.mission && pacote.mission.day));
      return true;
    }
    var missaoSeq = acharMissao(email, sequencia[1]);
    if (!missaoSeq) {
      enviar(res, 404, { error: "Missão não encontrada." });
      return true;
    }
    var feitos = new Set();
    var dificeisGuardados = [];
    (usuarios[email].checkins[sequencia[1]] || []).forEach(function (item) {
      if (item.completed === true) feitos.add(Number(item.day));
      if (item.difficult === true) dificeisGuardados.push(Number(item.day));
    });
    var extraSeq = null;
    if (dificeisGuardados.length) {
      extraSeq = {
        dificeis: dificeisGuardados,
        restantes: Math.max(0, 4 - dificeisGuardados.length)
      };
    }
    var diaSeq = numeroDoDia(missaoSeq.started_at);
    enviar(res, 200, topoComDia(Object.assign(sequenciaDe(feitos, diaSeq, extraSeq), camposDosDias(missaoSeq, diaSeq)), diaSeq));
    return true;
  }

  var placar = caminho.match(/^\/api\/checkins\/(\d+)\/score$/);
  if (placar) {
    if (pacote && pacote.erro) {
      enviar(res, 500, { error: "Erro ao obter placar." });
      return true;
    }
    var missaoPlacar = pacote && pacote.mission ? pacote.mission : acharMissao(email, placar[1]);
    if (!missaoPlacar || String(missaoPlacar.id) !== placar[1]) {
      enviar(res, 404, { error: "Missão não encontrada." });
      return true;
    }
    var progressoPlacar = pacote && pacote.progress ? pacote.progress : progressoGuardado(email, placar[1]);
    var diaPlacar = Object.prototype.hasOwnProperty.call(missaoPlacar, "day") ? missaoPlacar.day : numeroDoDia(missaoPlacar.started_at);
    enviar(res, 200, topoComDia(corpoDoPlacar(missaoPlacar, progressoPlacar, email), diaPlacar));
    return true;
  }

  var progresso = caminho.match(/^\/api\/checkins\/(\d+)$/);
  if (progresso) {
    if (pacote && (pacote.erro || pacote.erroProgresso)) {
      enviar(res, 500, { error: "Erro ao obter progresso." });
      return true;
    }
    if (pacote && !pacote.vazio) {
      if (String(pacote.mission.id) !== progresso[1]) {
        enviar(res, 404, { error: "Missão não encontrada." });
        return true;
      }
      enviar(res, 200, topoComDia(pacote.progress, pacote.mission && pacote.mission.day));
      return true;
    }
    var missaoProg = acharMissao(email, progresso[1]);
    if (!missaoProg) {
      enviar(res, 404, { error: "Missão não encontrada." });
      return true;
    }
    enviar(res, 200, topoComDia(progressoGuardado(email, progresso[1]), numeroDoDia(missaoProg.started_at)));
    return true;
  }

  return false;
}

/* ---------- Comunidade, denúncia e área da equipe (PR 18 do servidor) ---------- */

var MSG_IDADE = "A comunidade é só para maiores de 18 anos. Confirme sua idade para entrar, ler, publicar ou denunciar.";
var MSG_SO_ADMIN = "Esta area esta disponivel apenas para o admin.";
var MOTIVOS_DENUNCIA = ["perigoso", "ofensa", "improprio", "spam", "outro"];
var EMAIL_ADMIN = "admin@exemplo.com";
var POST_DA_PESSOA = 50;
/* Comunidades do mock: as 8 prontas do servidor (migração 014) e duas criadas
   por pessoas de teste. Áreas fixas: mente, corpo, rotina. A Alimentação é só
   leitura (READ_ONLY_COMMUNITY_SLUGS no servidor). */
var COMUNIDADES = [
  { id: 1, slug: "ingles-diario", name: "Inglês todo dia", category: "aprendizagem", area: "mente", description: "Uma frase em inglês por dia, sem pressa.", member_count: 5, is_default: false, icon: "🗣️" },
  { id: 2, slug: "academia-cedo", name: "Academia cedo", category: "fitness", area: "corpo", description: "Treino antes das 8h.", member_count: 9, is_default: false, icon: "🏋️" },
  { id: 101, slug: "estudos", name: "Estudos", category: "estudos", area: "mente", description: "Para quem estuda todo dia: provas, cursos e concursos. Troque métodos e conte como foi a sessão.", member_count: 31, is_default: true, icon: null },
  { id: 102, slug: "idiomas", name: "Idiomas", category: "idiomas", area: "mente", description: "Inglês, espanhol ou outra língua. Compartilhe o que funciona para praticar um pouco por dia.", member_count: 18, is_default: true, icon: null },
  { id: 103, slug: "leitura", name: "Leitura", category: "leitura", area: "mente", description: "Livros, páginas por dia e o que você está lendo agora.", member_count: 42, is_default: true, icon: null },
  { id: 104, slug: "academia", name: "Academia", category: "academia", area: "corpo", description: "Treino de força e rotina na academia. Dúvidas de iniciante são bem-vindas.", member_count: 27, is_default: true, icon: null },
  { id: 105, slug: "corrida", name: "Corrida", category: "corrida", area: "corpo", description: "Do primeiro quilômetro à prova. Conte o treino do dia e o que ajudou a sair de casa.", member_count: 12, is_default: true, icon: null },
  { id: 106, slug: "alimentacao", name: "Alimentação", category: "alimentacao", area: "corpo", description: "Aqui a conversa é sobre hábito e comida do dia a dia. Sem metas de peso, sem calorias muito baixas, sem jejum longo e sem fotos de corpo. Se a comida está pesando para você, toque em Ajuda.", member_count: 7, is_default: true, icon: null },
  { id: 107, slug: "organizacao", name: "Organização", category: "organizacao", area: "rotina", description: "Casa, agenda, finanças e tarefas. O que você organizou hoje e como.", member_count: 15, is_default: true, icon: null },
  { id: 108, slug: "sono", name: "Sono", category: "sono", area: "rotina", description: "Horário de dormir, rotina da noite e o que ajuda a acordar melhor.", member_count: 5, is_default: true, icon: null }
];
/* Só leitura: a Alimentação abriu (PR 66 do servidor, 02/12). A lista fica
   vazia, como no servidor; ?cenario=so-leitura deixa qualquer comunidade só
   leitura, para testar o caminho do read_only. */
var SO_LEITURA = [];
function ehSoLeitura(slug, cenario) {
  return SO_LEITURA.indexOf(slug) !== -1 || temCenario(cenario, "so-leitura");
}
var TITULOS_MOCK = [
  { name: "Iniciante", min: 1, level: 1 }, { name: "Praticante", min: 3, level: 2 },
  { name: "Constante", min: 6, level: 3 }, { name: "Veterano", min: 12, level: 4 },
  { name: "Referência", min: 24, level: 5 }
];
/* Nomes de teste, não são pessoas reais. m = missões concluídas (título). */
var POSTS_DE_TESTE = [
  { id: 11, community_id: 1, user_id: 901, username: "caderno_azul", content: "Hoje li duas páginas sem traduzir. A segunda foi mais fácil que a primeira.", horas: 3, m: 3, apoios: 4 },
  { id: 12, community_id: 1, user_id: 902, username: "leitura_lenta", content: "Dica que me ajudou: deixar o livro aberto em cima da mesa antes de dormir.", horas: 20, m: 1, apoios: 2 },
  { id: 13, community_id: 2, user_id: 903, username: "treino_cedo", content: "Fui às 7h. Só o mínimo, mas fui.", horas: 5, m: 0, apoios: 1 },
  { id: 61, community_id: 103, user_id: 911, username: "marcador_verde", content: "Dez páginas de manhã, antes do celular, mudaram o resto do dia. Comece pelo livro que já está na mesa e deixe o celular em outro cômodo até terminar as páginas do dia.", horas: 50, m: 7, apoios: 24 },
  { id: 62, community_id: 103, user_id: 912, username: "pagina_10", content: "Qual livro curto vocês indicam para quem não lê há anos?", horas: 26, m: 3, apoios: 17 },
  { id: 63, community_id: 103, user_id: 913, username: "estante_baixa", content: "Marcar a página em que parei e reler o último parágrafo ajuda a retomar sem perder o fio. Funciona até com livro difícil, desde que a leitura seja todo dia, mesmo pouca.", horas: 74, m: 14, apoios: 12 },
  { id: 64, community_id: 103, user_id: 914, username: "leitora_nova", content: "Primeira semana. Li 8 páginas hoje, o mínimo era 1.", horas: 0.2, m: 1, apoios: 3 }
];
/* Mais posts de teste na Leitura, para a lista por cursor ter várias páginas. */
(function () {
  var frases = [
    "Li no ônibus hoje. Cinco páginas.",
    "Dia difícil, mas li uma página antes de dormir.",
    "Trocar o livro que não estava andando foi a melhor decisão da semana.",
    "Ler em voz baixa me ajuda a não pular linhas.",
    "Anoto uma frase por capítulo. Virou um caderno bom de reler.",
    "Hoje só deu o mínimo. Conta do mesmo jeito.",
    "Alguém lê dois livros ao mesmo tempo? Como fazem?",
    "Deixei a luz de leitura ligada no quarto. Lembra que é hora."
  ];
  for (var i = 0; i < 24; i++) {
    POSTS_DE_TESTE.push({
      id: 200 + i, community_id: 103, user_id: 920 + (i % 6), username: "leitor_teste_" + (i % 6 + 1),
      content: frases[i % frases.length], horas: 3 + i * 5, m: [0, 1, 3, 6, 12, 24][i % 6], apoios: i % 4
    });
  }
})();
var RANKING_TESTE = [
  { username: "estante_baixa", missions: 14, dias: 1100 },
  { username: "marcador_verde", missions: 7, dias: 400 },
  { username: "pagina_10", missions: 6, dias: 240 }
];
var membrosBase = {};
var membrosMock = {};
var apoiosMock = {};
var publicadosMock = [];
var proximoPostMock = 5000;
var criadasPorEmail = {};
var denunciasFeitas = {};
var escondidosDaEquipe = null;
/* Comentários (PR 50 do servidor): estado só desta sessão do mock. Nenhuma
   resposta leva user_id nem a lista de quem apoiou. */
var comentariosMock = {};
var denunciasComentarios = {};
var apoiosComentarios = {};
var proximoComentarioMock = 7000;

function escondidosIniciais() {
  var agora = Date.now();
  return [
    {
      id: 21, community_id: 1, community_slug: "ingles-diario", username: "conta_teste_a",
      content: "Para estudar mais, fique sem comer o dia inteiro. Comigo funcionou.",
      created_at: new Date(agora - 6 * 3600000).toISOString(),
      hidden_at: new Date(agora - 2 * 3600000).toISOString(), hidden_reason: "perigoso",
      reports: [
        { reason: "perigoso", details: "Isso pode fazer mal a quem ler.", created_at: new Date(agora - 2 * 3600000).toISOString() }
      ],
      priority: "alta", repeat_reporter_alert: true, hidden_reason_label: "Conselho perigoso para a saúde"
    },
    {
      id: 22, community_id: 2, community_slug: "academia-cedo", username: "conta_teste_b",
      content: "Compre o meu curso no link do perfil, desconto só hoje.",
      created_at: new Date(agora - 30 * 3600000).toISOString(),
      hidden_at: new Date(agora - 26 * 3600000).toISOString(), hidden_reason: "spam",
      reports: [
        { reason: "spam", details: null, created_at: new Date(agora - 28 * 3600000).toISOString() },
        { reason: "spam", details: "Propaganda.", created_at: new Date(agora - 27 * 3600000).toISOString() },
        { reason: "outro", details: null, created_at: new Date(agora - 26 * 3600000).toISOString() }
      ],
      priority: "normal", repeat_reporter_alert: false, hidden_reason_label: "Propaganda ou spam"
    }
  ];
}

function ehAdulto(email) {
  var usuario = usuarios[email];
  return !!usuario && usuario.adulto !== false && email !== "sem-idade@exemplo.com";
}

function corpoSemIdade() {
  return { error: MSG_IDADE, code: "adult_confirmation_required", adult_confirmation_required: true };
}

async function bloquearNaComunidadeMock(email, slug, postId, commentId, corpo, cenario, req) {
  pedidosDeBloqueio.total += 1;
  pedidosDeBloqueio.ultimos.push({ caminho: req.url.split("?")[0], corpo: corpo == null ? null : corpo });
  if (temCenario(cenario, "bloquear-lento")) await new Promise(function (r) { setTimeout(r, 700); });
  if (temCenario(cenario, "bloquear-sem-rota")) return { status: 404, dados: null };
  if (temCenario(cenario, "bloquear-503")) return { status: 503, dados: { error: "Ainda não dá para bloquear pessoas. Tente de novo mais tarde.", code: "unavailable" } };
  if (temCenario(cenario, "bloquear-vazio")) return { status: 200, dados: {} };
  if (temCenario(cenario, "bloquear-sumiu")) return { status: 404, dados: { error: "Não encontramos este conteúdo. Ele pode ter sido removido.", code: "not_found" } };
  if (temCenario(cenario, "bloquear-erro")) return { status: 500, dados: { error: "Não foi possível bloquear agora. Tente de novo daqui a pouco." } };
  var comunidade = comunidadePorSlug(slug);
  var post = comunidade ? acharPost(comunidade, postId, email) : null;
  var alvo = post;
  if (post && commentId) {
    alvo = listaComentariosMock(email, Number(postId), cenario).filter(function (c) { return String(c.id) === String(commentId); })[0] || null;
  }
  if (!alvo || alvo.hidden === true) return { status: 404, dados: { error: "Não encontramos este conteúdo. Ele pode ter sido removido.", code: "not_found" } };
  var meu = commentId ? alvo.email === email : alvo.user_id === usuarios[email].id;
  if (meu) return { status: 400, dados: { error: "Este conteúdo é seu. Não dá para bloquear a si mesmo.", code: "own_content" } };
  if (temCenario(cenario, "bloquear-par")) return { status: 409, dados: { error: "Vocês estão numa missão juntos. Para bloquear, use «Bloquear» no chat da missão: isso encerra a dupla e o outro lado fica sabendo que acabou.", code: "active_pair" } };
  if (!bloqueadosNaComunidade[email]) bloqueadosNaComunidade[email] = {};
  if (!bloqueadosNaComunidade[email][alvo.username]) {
    bloqueadosNaComunidade[email][alvo.username] = true;
    listaDeBloqueios(email).push(criarBloqueio(email, alvo.username, new Date().toISOString()));
  }
  return { status: 200, dados: { blocked: true, message: "Pronto. Você não vai mais ver o que essa pessoa publica, e ela não vai ver o que você publica. Para desfazer, vá em Ajustes, Pessoas bloqueadas." } };
}

function comunidadePorSlug(slug) {
  for (var i = 0; i < COMUNIDADES.length; i++) {
    if (COMUNIDADES[i].slug === slug) return COMUNIDADES[i];
  }
  return null;
}

function postsDaComunidade(comunidade, email) {
  var usuario = usuarios[email];
  var agora = Date.now();
  var lista = [];
  /* O post 50 é de quem está logado. */
  var meu = {
    id: POST_DA_PESSOA, community_id: comunidade.id, user_id: usuario.id, username: usuario.username,
    content: "Meu dia 4: fiz o mínimo e anotei duas palavras novas.",
    created_at: new Date(agora - 3600000).toISOString(), hidden: false, apoiosBase: 2, author_title: null
  };
  if (email === "autor@exemplo.com") {
    meu.hidden = true;
    meu.hidden_reason = "perigoso";
    meu.hidden_reason_label = "Conselho perigoso para a saúde";
    meu.hidden_message = "Seu post foi escondido por enquanto, até a equipe conferir.";
  }
  lista.push(meu);
  POSTS_DE_TESTE.forEach(function (post) {
    if (post.community_id !== comunidade.id) return;
    lista.push({
      id: post.id, community_id: post.community_id, user_id: post.user_id, username: post.username,
      content: post.content, created_at: new Date(agora - post.horas * 3600000).toISOString(), hidden: false,
      apoiosBase: post.apoios || 0, author_title: tituloMock(post.m || 0)
    });
  });
  /* Os publicados nesta sessão do mock (o autor vê o título dele também). */
  publicadosMock.forEach(function (p) {
    if (p.post.community_id !== comunidade.id) return;
    lista.push(Object.assign({}, p.post, { username: p.username, hidden: false, apoiosBase: 0, author_title: null }));
  });
  /* Bloqueio pela Comunidade: o que a pessoa bloqueada publica some. */
  return lista.filter(function (p) { return p.user_id === usuario.id || !bloqueadoEntre(email, p.username); });
}

function acharPost(comunidade, postId, email) {
  var lista = postsDaComunidade(comunidade, email);
  for (var i = 0; i < lista.length; i++) {
    if (String(lista[i].id) === String(postId)) return lista[i];
  }
  return null;
}

async function denunciarMock(email, slug, postId, corpo, cenario) {
  var motivo = corpo && corpo.reason;
  var crise = cenario === "denuncia-crise" || cenario === "denuncia-crise-nao-enviada";
  if (cenario === "denuncia-crise-nao-enviada") {
    return { status: 200, dados: { reported: false, crisis: true, crisis_level: "alto", message: "Sua denúncia não foi enviada. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo." } };
  }
  if (MOTIVOS_DENUNCIA.indexOf(motivo) === -1) return { status: 400, dados: { error: "Escolha um dos motivos da lista e envie de novo." } };
  if (!crise && corpo.details != null) {
    if (typeof corpo.details !== "string") return { status: 400, dados: { error: "O comentário precisa ser um texto. Escreva de novo e envie." } };
    if (Array.from(corpo.details.trim()).length > 280) return { status: 400, dados: { error: "O comentário passou de 280 caracteres. Encurte um pouco e envie de novo." } };
  }
  if (cenario === "denuncia-indisponivel" || cenario === "comunidade-indisponivel") {
    return { status: 503, dados: { error: "A denúncia ainda não está disponível. Tente de novo mais tarde." } };
  }
  if (cenario === "denuncia-erro") return { status: 500, dados: { error: "Não deu para enviar a denúncia agora. Tente de novo daqui a pouco." } };
  if (cenario === "denuncia-lenta") {
    await new Promise(function (resolver) { setTimeout(resolver, ESPERA_LENTA_MS); });
  }
  var comunidade = comunidadePorSlug(slug);
  if (!comunidade) return { status: 404, dados: { error: "Comunidade não encontrada." } };
  var post = acharPost(comunidade, postId, email);
  if (!post) return { status: 404, dados: { error: "Post não encontrado. Ele pode ter sido apagado." } };
  if (String(post.user_id) === String(usuarios[email].id)) return { status: 400, dados: { error: "Você não pode denunciar o seu próprio post." } };
  var chave = email + "|" + post.id;
  if (denunciasFeitas[chave]) return { status: 409, dados: { error: "Você já denunciou este post. Uma denúncia por pessoa já basta, obrigado.", already_reported: true } };
  /* O comentário não é guardado neste mock (nem com crise). */
  denunciasFeitas[chave] = { reason: motivo };
  if (crise) {
    return { status: 201, dados: { reported: true, crisis: true, crisis_level: "alto", message: "Sua denúncia foi registrada, sem o texto que você escreveu. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo." } };
  }
  return { status: 201, dados: { reported: true, message: "Obrigado. Sua denúncia foi registrada." } };
}

/* ---------- Comentários do post (PR 50 do servidor) ----------
   Só membro e missão da área escrevem, como no post. A resposta nunca traz
   user_id nem quem apoiou; o próprio comentário vem marcado por is_mine. */
function comentariosDoPostMock(postId) {
  if (!comentariosMock[postId]) {
    var agora = Date.now();
    comentariosMock[postId] = [
      {
        id: proximoComentarioMock++, post_id: postId,
        email: "caderno_azul@exemplo.com", username: "caderno_azul",
        content: "Comecei por um livro curto e foi mais fácil manter o hábito.",
        created_at: new Date(agora - 5 * 3600000).toISOString(), hidden: false, supportsBase: 2
      },
      {
        id: proximoComentarioMock++, post_id: postId,
        email: "estante_baixa@exemplo.com", username: "estante_baixa",
        content: "Eu relio o último parágrafo antes de continuar.",
        created_at: new Date(agora - 2 * 3600000).toISOString(), hidden: false, supportsBase: 1
      }
    ];
  }
  return comentariosMock[postId];
}

function acharComentarioMock(postId, commentId) {
  var lista = comentariosDoPostMock(postId);
  for (var i = 0; i < lista.length; i++) {
    if (String(lista[i].id) === String(commentId)) return lista[i];
  }
  return null;
}

function comentarioParaResposta(comentario, email) {
  var apoiado = apoiosComentarios[comentario.id + "|" + email] === true;
  var resposta = {
    id: comentario.id,
    post_id: comentario.post_id,
    content: comentario.content,
    created_at: comentario.created_at,
    username: comentario.username,
    hidden: comentario.hidden === true,
    supports: (Number(comentario.supportsBase) || 0) + (apoiado ? 1 : 0),
    supported_by_me: apoiado,
    is_mine: comentario.email === email
  };
  if (resposta.hidden) {
    resposta.hidden_reason = comentario.hidden_reason || "";
    resposta.hidden_message = comentario.hidden_message || "Seu comentário foi escondido por enquanto.";
  }
  return resposta;
}

function listaComentariosMock(email, postId, cenario) {
  var lista = comentariosDoPostMock(postId).filter(function (c) {
    return c.email === email || !bloqueadoEntre(email, c.username);
  }).map(function (c) { return Object.assign({}, c); });
  if (temCenario(cenario, "comentarios-vazios")) return [];
  if (temCenario(cenario, "comentarios-escondido")) {
    lista.unshift({
      id: 7999, post_id: postId, email: email,
      username: usuarios[email].username,
      content: "Comentário que foi escondido depois de algumas denúncias.",
      created_at: new Date(Date.now() - 3600000).toISOString(),
      hidden: true, hidden_reason: "ofensa",
      hidden_message: "Seu comentário foi escondido depois de algumas denúncias. A equipe do Nexus vai conferir.",
      supportsBase: 1
    });
  }
  return lista;
}

async function escreverComentarioMock(email, comunidade, postId, corpo, cenario) {
  var conteudo = corpo && corpo.content;
  if (temCenario(cenario, "comentarios-crise")) {
    return { status: 200, dados: { commented: false, crisis: true, crisis_level: "alto", message: "Seu comentário não foi enviado. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo." } };
  }
  var alimentarComentario = respostaAlimentar(corpo && corpo.content, "commented");
  if (alimentarComentario) return alimentarComentario;
  if (conteudo != null && typeof conteudo !== "string") {
    return { status: 400, dados: { error: "O comentário precisa ser um texto. Escreva de novo e envie." } };
  }
  var texto = (conteudo || "").trim();
  if (!texto) return { status: 400, dados: { error: "O comentário está vazio. Escreva alguma coisa e envie." } };
  if (Array.from(texto).length > 280) {
    return { status: 400, dados: { error: "O comentário passou de 280 caracteres. Encurte um pouco e envie de novo." } };
  }
  if (temCenario(cenario, "comentarios-indisponivel")) {
    return { status: 503, dados: { error: "Os comentários ainda não estão disponíveis. Tente de novo mais tarde.", code: "unavailable" } };
  }
  if (temCenario(cenario, "comentarios-erro")) {
    return { status: 500, dados: { error: "Não deu para concluir agora. Tente de novo daqui a pouco." } };
  }
  if (!acharPost(comunidade, postId, email)) {
    return { status: 404, dados: { error: "Post não encontrado. Ele pode ter sido apagado." } };
  }
  if (ehSoLeitura(comunidade.slug, cenario)) {
    return { status: 403, dados: { error: "Esta comunidade é só para leitura. Não dá para comentar.", code: "read_only" } };
  }
  if (!eMembro(email, comunidade.slug, cenario)) {
    return { status: 403, dados: { error: "Só membros desta comunidade podem comentar. Entre na comunidade e tente de novo.", code: "not_member" } };
  }
  var acesso = acessoParaPostar(email, comunidade, cenario);
  if (!acesso.ok) {
    return { status: 403, dados: { error: acesso.message, code: acesso.code, locked: true } };
  }
  if (temCenario(cenario, "comentarios-limite")) {
    return { status: 429, dados: { error: "Você já enviou 10 comentários nas últimas 24 horas. Tente de novo mais tarde.", limit: 10 } };
  }
  var criado = {
    id: proximoComentarioMock++, post_id: Number(postId),
    email: email, username: usuarios[email].username, content: texto,
    created_at: new Date().toISOString(), hidden: false, supportsBase: 0
  };
  comentariosDoPostMock(Number(postId)).push(criado);
  return { status: 201, dados: { comment: comentarioParaResposta(criado, email) } };
}

async function denunciarComentarioMock(email, slug, postId, commentId, corpo, cenario) {
  if (temCenario(cenario, "comentarios-denuncia-nao-enviada")) {
    return { status: 200, dados: { reported: false, crisis: true, message: "Sua denúncia não foi enviada. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo." } };
  }
  if (temCenario(cenario, "comentarios-denuncia-crise")) {
    return { status: 201, dados: { reported: true, crisis: true, message: "Sua denúncia foi registrada, sem o texto que você escreveu. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo." } };
  }
  var motivo = corpo && corpo.reason;
  if (MOTIVOS_DENUNCIA.indexOf(motivo) === -1) {
    return { status: 400, dados: { error: "Escolha um dos motivos da lista e envie de novo." } };
  }
  var comunidade = comunidadePorSlug(slug);
  if (!comunidade || !acharPost(comunidade, postId, email)) {
    return { status: 404, dados: { error: "Post não encontrado. Ele pode ter sido apagado." } };
  }
  var comentario = acharComentarioMock(postId, commentId);
  if (!comentario) return { status: 404, dados: { error: "Comentário não encontrado. Ele pode ter sido apagado." } };
  if (comentario.email === email) {
    return { status: 400, dados: { error: "Você não pode denunciar o seu próprio comentário." } };
  }
  var chave = email + "|" + commentId;
  if (denunciasComentarios[chave]) {
    return { status: 409, dados: { error: "Você já denunciou este comentário. Uma denúncia por pessoa já basta, obrigado.", already_reported: true } };
  }
  denunciasComentarios[chave] = { reason: motivo };
  var total = 0;
  Object.keys(denunciasComentarios).forEach(function (k) {
    if (k.indexOf("|" + commentId) !== -1) total += 1;
  });
  if (motivo === "perigoso" || total >= 3) {
    comentario.hidden = true;
    comentario.hidden_reason = motivo;
    comentario.hidden_message = "Seu comentário foi escondido depois de algumas denúncias. A equipe do Nexus vai conferir.";
  }
  return { status: 201, dados: { reported: true, message: "Obrigado. Sua denúncia foi registrada." } };
}

async function apoiarComentarioMock(email, slug, postId, commentId, ligar, cenario) {
  var comunidade = comunidadePorSlug(slug);
  if (!comunidade || !acharPost(comunidade, postId, email)) {
    return { status: 404, dados: { error: "Post não encontrado. Ele pode ter sido apagado." } };
  }
  var comentario = acharComentarioMock(postId, commentId);
  if (!comentario || comentario.hidden) {
    return { status: 404, dados: { error: "Comentário não encontrado. Ele pode ter sido apagado." } };
  }
  if (temCenario(cenario, "comentarios-apoio-proprio") || comentario.email === email) {
    return { status: 403, dados: { error: "Você não pode apoiar o seu próprio comentário.", code: "own_comment" } };
  }
  var chave = comentario.id + "|" + email;
  if (ligar) {
    if (apoiosComentarios[chave]) {
      return { status: 409, dados: { error: "Você já apoiou este comentário.", code: "already_supported", supported: true, supports: comentarioParaResposta(comentario, email).supports } };
    }
    apoiosComentarios[chave] = true;
    return { status: 201, dados: { supported: true, supports: comentarioParaResposta(comentario, email).supports } };
  }
  delete apoiosComentarios[chave];
  return { status: 200, dados: { supported: false, supports: comentarioParaResposta(comentario, email).supports } };
}

function equipeMock(email, metodo, caminho, cenario) {
  if (email !== EMAIL_ADMIN) return { status: 403, dados: { error: MSG_SO_ADMIN } };
  if (!escondidosDaEquipe) escondidosDaEquipe = escondidosIniciais();
  if (cenario === "equipe-indisponivel") {
    return { status: 503, dados: { error: "A moderação ainda não está disponível: falta aplicar a migração 005." } };
  }
  if (metodo === "GET" && caminho === "/api/communities/admin/hidden-posts") {
    return { status: 200, dados: { posts: cenario === "equipe-vazia" ? [] : escondidosDaEquipe.slice() } };
  }
  var restaurar = caminho.match(/^\/api\/communities\/admin\/posts\/(\d+)\/restore$/);
  var apagar = caminho.match(/^\/api\/communities\/admin\/posts\/(\d+)$/);
  var alvo = (metodo === "POST" && restaurar) ? restaurar[1] : ((metodo === "DELETE" && apagar) ? apagar[1] : "");
  if (!alvo) return { status: 404, dados: { error: "Não encontrado." } };
  if (cenario === "equipe-erro-acao") return { status: 500, dados: { error: "Não deu para concluir agora. Tente de novo daqui a pouco." } };
  var indice = -1;
  for (var i = 0; i < escondidosDaEquipe.length; i++) {
    if (String(escondidosDaEquipe[i].id) === alvo) indice = i;
  }
  if (indice === -1) {
    if (metodo === "POST" && alvo === "11") return { status: 409, dados: { error: "Este post não está escondido." } };
    return { status: 404, dados: { error: "Post não encontrado." } };
  }
  escondidosDaEquipe.splice(indice, 1);
  if (metodo === "DELETE") return { status: 200, dados: { deleted: true, post_id: Number(alvo) } };
  return { status: 200, dados: { restored: true, post_id: Number(alvo) } };
}

/* ---------- Telas da comunidade, 1.ª parte (PRs 40 a 44 do servidor) ----------
   Cenários (?cenario=, podem se juntar com hífen; vale «contém»):
   - sem-missao        sem missão ativa (não posta; lista lê)
   - outra-area        a missão ativa é de Corpo
   - (padrão)          as áreas das missões ativas da pessoa; com-missao@ é Mente
   - dia-cumprido      rolagem contínua (páginas de 20); sem ele, 10 + «Ver anteriores»
   - com-merito        3 missões de 30 dias concluídas (Praticante; pode criar)
   - nao-membro        não é membro de nenhuma comunidade
    - titulo-novo       6 missões (Constante): título para a troca; na primeira abertura só guarda
    - uma-comunidade    só uma comunidade na lista (para o atalho e o link)
   - post-limite       429 ao publicar; post-crise: 200 crisis: true, nada gravado
   - criar-crise       200 crisis: true ao criar; criar-limite: 429
   - lista-antiga      a lista por cursor e os destaques dão 503 (como sem a 015)
   - apoio-erro        500 ao apoiar; ranking-vazio: ninguém com missão concluída
   Nunca diz quem apoiou: só o total e supported_by_me. */

function temCenario(cenario, nome) {
  return typeof cenario === "string" && cenario.indexOf(nome) !== -1;
}

/* A chave inclui o cenário para os prints não herdarem a comunidade uns dos
   outros. O estado comum (entradas feitas pela pessoa) fica na base e é
   copiado para cada cenário novo; «uma-comunidade» e «nao-membro» são
   exceções explícitas, usadas só nos prints. */
function chaveMembro(email, cenario) {
  return String(email) + "|" + String(cenario || "");
}

function baseMembros(email) {
  if (!membrosBase[email]) membrosBase[email] = { "leitura": true, "ingles-diario": true };
  return membrosBase[email];
}

function eMembro(email, slug, cenario) {
  var chave = chaveMembro(email, cenario);
  if (!membrosMock[chave]) {
    if (temCenario(cenario, "nao-membro")) membrosMock[chave] = {};
    else if (temCenario(cenario, "uma-comunidade")) membrosMock[chave] = { "leitura": true };
    else membrosMock[chave] = Object.assign({}, baseMembros(email));
  }
  return membrosMock[chave][slug] === true;
}

function marcarMembro(email, slug, cenario) {
  eMembro(email, slug, cenario);
  membrosMock[chaveMembro(email, cenario)][slug] = true;
  baseMembros(email)[slug] = true;
}

function desmarcarMembro(email, slug, cenario) {
  eMembro(email, slug, cenario);
  delete membrosMock[chaveMembro(email, cenario)][slug];
}

function areasAtivas(email, cenario) {
  if (temCenario(cenario, "sem-missao")) return [];
  if (temCenario(cenario, "outra-area")) return ["corpo"];
  var usuario = usuarios[email];
  return (usuario && usuario.missoes ? usuario.missoes : []).filter(function (m) {
    return m.status === "active";
  }).map(function (m) { return m.area || null; });
}

function meritoDe(email, cenario) {
  if (temCenario(cenario, "titulo-novo")) return 6;
  if (temCenario(cenario, "com-merito")) return 3;
  return 0;
}

function tituloMock(n) {
  var achado = null;
  TITULOS_MOCK.forEach(function (t) { if (n >= t.min) achado = t; });
  return achado ? { name: achado.name, level: achado.level, marks: 5 } : null;
}

function proximoTituloMock(n) {
  for (var i = 0; i < TITULOS_MOCK.length; i++) {
    if (TITULOS_MOCK[i].min > n) return { name: TITULOS_MOCK[i].name, missions: TITULOS_MOCK[i].min, missing: TITULOS_MOCK[i].min - n };
  }
  return null;
}

var NOMES_AREA = { mente: "Mente", corpo: "Corpo", rotina: "Rotina" };

/* A mesma regra de lib/community-access.js (postAccess). */
function acessoParaPostar(email, comunidade, cenario) {
  if (ehSoLeitura(comunidade.slug, cenario)) return { ok: false, code: "read_only", message: "Os posts aqui abrem em breve. Por enquanto, dá para ler." };
  var areas = areasAtivas(email, cenario);
  var area = comunidade.area;
  if (areas.indexOf(area) !== -1) return { ok: true, code: "ok" };
  if (!areas.length) return { ok: false, code: "no_active_mission", message: "Para postar aqui você precisa de uma missão ativa em " + NOMES_AREA[area] + "." };
  var outra = areas.filter(function (a) { return !!NOMES_AREA[a]; })[0];
  if (!outra) return { ok: false, code: "mission_without_area", message: "Sua missão ativa ainda não tem área. Para postar aqui, ela precisa ser de " + NOMES_AREA[area] + "." };
  return { ok: false, code: "other_area", message: "Sua missão ativa é de " + NOMES_AREA[outra] + ". Esta comunidade é de " + NOMES_AREA[area] + "." };
}

/* Participar por mérito (decisão de 30/11; PR 65 do servidor): 7 dias
   cumpridos numa missão da área. Contas de exemplo:
   - merito-3@exemplo.com: 4 dias (faltam 3); merito-1@exemplo.com: 6 dias (falta 1);
   - merito-sem@exemplo.com: nenhuma missão da área;
   - merito-ok@exemplo.com: 7 dias (participa).
   As outras contas participam (como antes desta regra), para não mudar as
   checagens antigas. */
var DIAS_MERITO_MOCK = { "merito-3@exemplo.com": 4, "merito-1@exemplo.com": 6, "merito-sem@exemplo.com": 0, "merito-ok@exemplo.com": 7 };
function participacaoMock(email, comunidade) {
  var area = comunidade && NOMES_AREA[comunidade.area] ? comunidade.area : null;
  if (!area) return { allowed: false, days_done: 0, days_needed: 7, days_left: 7, area: null };
  var feitos = Object.prototype.hasOwnProperty.call(DIAS_MERITO_MOCK, email) ? DIAS_MERITO_MOCK[email] : 7;
  var faltam = Math.max(0, 7 - feitos);
  /* has_mission: a pessoa tem (ou teve) missão desta área, de qualquer status. */
  var temMissao = ((usuarios[email] && usuarios[email].missoes) || []).some(function (m) { return m.area === area; });
  return { allowed: faltam === 0, days_done: feitos, days_needed: 7, days_left: faltam, area: area, has_mission: temMissao };
}
function corpoTrancado(part) {
  var msg = "Para participar, cumpra 7 dias numa missão de " + NOMES_AREA[part.area] + ". Faltam " + part.days_left + ".";
  return { error: msg, message: msg, code: "participation_locked", locked: true, area: part.area, days_done: part.days_done, days_needed: part.days_needed, days_left: part.days_left };
}
/* Recusa para participar (join, postar, comentar, apoiar, Maratona). Denúncia fica aberta. */
function recusaDeParticipar(email, comunidade) {
  if (!comunidade || SO_LEITURA.indexOf(comunidade.slug) !== -1) return null;
  var part = participacaoMock(email, comunidade);
  if (part.allowed || !part.area) return null;
  return { status: 403, dados: corpoTrancado(part) };
}

function acessoDaComunidade(email, comunidade, cenario) {
  var membro = eMembro(email, comunidade.slug, cenario);
  var post = acessoParaPostar(email, comunidade, cenario);
  var part = participacaoMock(email, comunidade);
  if (post.code !== "read_only" && !part.allowed && part.area) {
    var trancado = corpoTrancado(part);
    post = { ok: false, code: "participation_locked", message: trancado.message };
    return { is_member: membro, can_read_forum: true, can_post_forum: false, post_code: post.code, post_requirement: post.message, participation: part };
  }
  return {
    participation: part,
    is_member: membro,
    can_read_forum: true,
    can_post_forum: membro && post.ok,
    post_code: !membro && post.ok ? "not_member" : post.code,
    post_requirement: !membro && post.ok ? "Só membros desta comunidade podem publicar. Entre na comunidade e tente de novo." : (post.ok ? "" : post.message)
  };
}

function comunidadeParaLista(c, email, cenario) {
  return {
    id: c.id, slug: c.slug, name: c.name, category: c.category, area: c.area, description: c.description,
    icon: c.icon, is_default: c.is_default, member_count: c.member_count, is_member: eMembro(email, c.slug, cenario)
  };
}

function totalDeApoios(post) {
  var dados = apoiosMock[post.id];
  return (post.apoiosBase || 0) + (dados ? Object.keys(dados).length : 0);
}

/* A resposta da API não traz user_id: o servidor manda só is_mine. */
function postParaResposta(post, email) {
  var copia = Object.assign({}, post);
  copia.is_mine = !!(post.user_id != null && usuarios[email] && String(post.user_id) === String(usuarios[email].id));
  delete copia.user_id;
  return copia;
}

function comApoios(post, email) {
  return Object.assign(postParaResposta(post, email), {
    supports: totalDeApoios(post),
    supported_by_me: !!(apoiosMock[post.id] && apoiosMock[post.id][email])
  });
}

/* Todos os posts de uma comunidade, do mais novo ao mais antigo. */
function todosOsPosts(comunidade, email) {
  return postsDaComunidade(comunidade, email).sort(function (a, b) {
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime() || b.id - a.id;
  });
}

function cursorDe(n) {
  return Buffer.from("pos|" + n, "utf8").toString("base64url");
}

function lerCursor(valor) {
  if (typeof valor !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(valor)) return -1;
  var m = /^pos\|(\d{1,6})$/.exec(Buffer.from(valor, "base64url").toString("utf8"));
  return m ? Number(m[1]) : -1;
}

function respostaDaLista(req, comunidade, email, cenario) {
  var continua = temCenario(cenario, "dia-cumprido");
  var tamanho = continua ? 20 : 10;
  var cursor = queryDe(req).get("cursor");
  var inicio = 0;
  if (cursor !== null) {
    inicio = lerCursor(cursor);
    if (inicio < 0) return { status: 400, dados: { error: "Não deu para carregar mais posts. Abra a comunidade de novo.", code: "invalid_cursor" } };
  }
  var lista = (cenario === "comunidade-vazia" || cenario === "maratona-convite") ? [] : todosOsPosts(comunidade, email);
  var pagina = lista.slice(inicio, inicio + tamanho).map(function (p) { return comApoios(p, email); });
  var fim = inicio + pagina.length;
  return {
    status: 200,
    dados: {
      posts: pagina,
      next_cursor: fim < lista.length ? cursorDe(fim) : null,
      page_size: tamanho,
      continuous_scroll: continua,
      scroll_hint: continua ? null : "Registre o dia para a lista rolar sozinha."
    }
  };
}

function destaquesDe(comunidade, email, cenario) {
  if (cenario === "comunidade-vazia" || cenario === "maratona-convite") return [];
  return todosOsPosts(comunidade, email).filter(function (p) {
    return !p.hidden && totalDeApoios(p) > 0 && (Date.now() - new Date(p.created_at).getTime()) < 7 * MS_DIA;
  }).sort(function (a, b) {
    return totalDeApoios(b) - totalDeApoios(a) || new Date(b.created_at) - new Date(a.created_at);
  }).slice(0, 3).map(function (p) { return comApoios(p, email); });
}

function apoiarMock(email, comunidade, postId, metodo, cenario) {
  if (ehSoLeitura(comunidade.slug, cenario)) return { status: 403, dados: { error: "Os posts aqui abrem em breve. Por enquanto, dá para ler.", code: "read_only" } };
  var post = acharPost(comunidade, postId, email);
  if (!post || post.hidden) return { status: 404, dados: { error: "Post não encontrado. Ele pode ter sido apagado." } };
  if (temCenario(cenario, "apoio-erro")) return { status: 500, dados: { error: "Não deu para concluir agora. Tente de novo daqui a pouco." } };
  if (metodo === "POST" && String(post.user_id) === String(usuarios[email].id)) {
    return { status: 403, dados: { error: "Você não pode apoiar o seu próprio post.", code: "own_post" } };
  }
  if (!apoiosMock[post.id]) apoiosMock[post.id] = {};
  if (metodo === "DELETE") {
    var tinha = !!apoiosMock[post.id][email];
    delete apoiosMock[post.id][email];
    return { status: 200, dados: { supported: false, removed: tinha, supports: totalDeApoios(post) } };
  }
  if (apoiosMock[post.id][email]) return { status: 409, dados: { error: "Você já apoiou este post.", code: "already_supported", supported: true, supports: totalDeApoios(post) } };
  apoiosMock[post.id][email] = true;
  return { status: 201, dados: { supported: true, supports: totalDeApoios(post) } };
}

/* Lista de transtorno alimentar (PR 66 do servidor). O mock não lê o texto
   de verdade: o sinal é um marcador de teste no texto.
   - «alimentar-teste» → ALTO, crisis_kind alimentar (tela de ajuda completa);
   - «alimentar-suave-teste» → MÉDIO, crisis_kind alimentar_suave;
   - «alimentar-outra-teste» → MÉDIO, crisis_kind alimentar_outra;
   - «alimentar-aviso-teste» → aviso calmo (só posts e comentários), crisis: false.
   Nada é gravado em nenhum caso. */
function alimentarMock(texto) {
  var t = typeof texto === "string" ? texto.toLowerCase() : "";
  if (t.indexOf("alimentar-aviso-teste") !== -1) return { aviso: true };
  if (t.indexOf("alimentar-suave-teste") !== -1) return { crisis: true, crisis_level: "medio", crisis_kind: "alimentar_suave" };
  if (t.indexOf("alimentar-outra-teste") !== -1) return { crisis: true, crisis_level: "medio", crisis_kind: "alimentar_outra" };
  if (t.indexOf("alimentar-teste") !== -1) return { crisis: true, crisis_level: "alto", crisis_kind: "alimentar" };
  return null;
}
var MSG_AVISO_ALIMENTAR = "Esta comunidade é sobre hábito e comida do dia a dia. Sem metas de peso, sem jejum longo, sem fotos de corpo. Se a comida está pesando, toque em Ajuda.";
function respostaAlimentar(texto, campo) {
  var a = alimentarMock(texto);
  if (!a) return null;
  var dados = {};
  dados[campo] = false;
  if (a.aviso) return { status: 200, dados: Object.assign(dados, { crisis: false, crisis_kind: "alimentar_aviso", message: MSG_AVISO_ALIMENTAR }) };
  return { status: 200, dados: Object.assign(dados, a, { message: "Nada foi publicado. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo." }) };
}

function publicarMock(email, comunidade, corpo, cenario) {
  var conteudo = corpo && corpo.content;
  if (temCenario(cenario, "post-crise")) {
    return { status: 200, dados: { posted: false, crisis: true, crisis_level: "alto", message: "Seu post não foi publicado. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo." } };
  }
  var alimentarPost = respostaAlimentar(conteudo, "posted");
  if (alimentarPost) return alimentarPost;
  if (conteudo != null && typeof conteudo !== "string") return { status: 400, dados: { error: "O post precisa ser um texto. Escreva de novo e envie." } };
  var texto = (conteudo || "").trim();
  if (!texto) return { status: 400, dados: { error: "O post está vazio. Escreva alguma coisa e envie." } };
  if (Array.from(texto).length > 280) return { status: 400, dados: { error: "O post passou de 280 caracteres. Encurte um pouco e envie de novo." } };
  if (!eMembro(email, comunidade.slug, cenario)) return { status: 403, dados: { error: "Só membros desta comunidade podem publicar. Entre na comunidade e tente de novo." } };
  var acesso = acessoParaPostar(email, comunidade, cenario);
  if (!acesso.ok) return { status: 403, dados: { error: acesso.message, code: acesso.code, locked: true, community_area: comunidade.area } };
  var usuario = usuarios[email];
  var hoje = publicadosMock.filter(function (p) { return p.email === email && Date.now() - p.quando < MS_DIA; }).length;
  if (temCenario(cenario, "post-limite") || hoje >= 3) return { status: 429, dados: { error: "Você já publicou 3 posts nas últimas 24 horas. Tente de novo amanhã.", limit: 3 } };
  var post = { id: proximoPostMock++, community_id: comunidade.id, user_id: usuario.id, content: texto, created_at: new Date().toISOString() };
  publicadosMock.push({ email: email, quando: Date.now(), post: post, username: usuario.username });
  return { status: 201, dados: { post: postParaResposta(post, email) } };
}

var EMOJI_MOCK = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|‍|️|[\u{1F3FB}-\u{1F3FF}])+$/u;

function slugMock(nome) {
  return nome.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}

function criarComunidadeMock(email, corpo, cenario) {
  corpo = corpo || {};
  if (temCenario(cenario, "criar-crise")) {
    return { status: 200, dados: { saved: false, crisis: true, crisis_level: "alto", message: "A comunidade não foi criada. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo." } };
  }
  var nome = typeof corpo.name === "string" ? corpo.name.replace(/\s+/g, " ").trim() : "";
  if (!nome || Array.from(nome).length > 40) return { status: 400, dados: { error: "Dê um nome à comunidade, com até 40 caracteres.", code: "invalid_name" } };
  var slug = slugMock(nome);
  if (slug.length < 2) return { status: 400, dados: { error: "Use letras ou números no nome da comunidade.", code: "invalid_name" } };
  if (!NOMES_AREA[corpo.area]) return { status: 400, dados: { error: "Escolha uma área: Mente, Corpo ou Rotina.", code: "invalid_area" } };
  if (typeof corpo.category === "string" && Array.from(corpo.category.trim()).length > 30) return { status: 400, dados: { error: "O assunto passou de 30 caracteres. Encurte um pouco e envie de novo.", code: "invalid_topic" } };
  if (typeof corpo.description === "string" && Array.from(corpo.description.trim()).length > 200) return { status: 400, dados: { error: "As regras passaram de 200 caracteres. Encurte um pouco e envie de novo.", code: "invalid_description" } };
  var icone = corpo.icon;
  if (icone != null && icone !== "" && !(typeof icone === "string" && icone.length <= 8 && EMOJI_MOCK.test(icone) && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(icone))) {
    return { status: 400, dados: { error: "O ícone precisa ser um emoji. Escolha outro e envie de novo.", code: "invalid_icon" } };
  }
  if (meritoDe(email, cenario) < 1) {
    return { status: 403, dados: { error: "Criar uma comunidade abre depois que você concluir uma missão de 30 dias.", code: "needs_completed_mission", locked: true, missions_done: 0, needed: 1 } };
  }
  if (temCenario(cenario, "criar-limite") || criadasPorEmail[email]) return { status: 429, dados: { error: "Você já criou uma comunidade nesta semana. Tente de novo daqui a alguns dias.", code: "create_limit", limit: 1 } };
  if (comunidadePorSlug(slug) || ["admin", "suggest", "smart-suggest", "recommended", "merit"].indexOf(slug) !== -1) {
    return { status: 409, dados: { error: "Já existe uma comunidade com esse nome.", code: "name_taken" } };
  }
  var nova = {
    id: 300 + COMUNIDADES.length, slug: slug, name: nome, category: (corpo.category || corpo.area), area: corpo.area,
    description: corpo.description || null, member_count: 1, is_default: false, icon: icone || "⚡"
  };
  COMUNIDADES.push(nova);
  criadasPorEmail[email] = true;
  marcarMembro(email, slug, cenario);
  return { status: 201, dados: { community: nova, message: "Comunidade criada." } };
}

function recomendadasMock(email, missaoId, cenario) {
  var usuario = usuarios[email];
  var missao = (usuario.missoes || []).filter(function (m) { return String(m.id) === String(missaoId); })[0];
  if (!missao) return { status: 404, dados: { error: "Missão não encontrada." } };
  var area = temCenario(cenario, "outra-area") ? "corpo" : missao.area;
  if (!area) return { status: 200, dados: { area: null, subject: missao.subject || null, communities: [], message: "Esta missão não tem área. As recomendações aparecem para missões com área." } };
  var assunto = String(missao.subject || "").toLowerCase();
  var lista = COMUNIDADES.filter(function (c) { return c.area === area; }).map(function (c) {
    var bate = !!assunto && (c.name + " " + c.description).toLowerCase().indexOf(assunto) !== -1;
    return Object.assign(comunidadeParaLista(c, email, cenario), { subject_match: bate });
  }).sort(function (a, b) {
    return Number(b.subject_match) - Number(a.subject_match) || Number(b.is_default) - Number(a.is_default) || b.member_count - a.member_count;
  });
  return { status: 200, dados: { area: area, area_label: NOMES_AREA[area], subject: missao.subject || null, communities: lista } };
}

function rankingMock(email, cenario) {
  var minhas = meritoDe(email, cenario);
  if (temCenario(cenario, "ranking-vazio")) {
    return { status: 200, dados: { top: [], me: null, rule: "Vale o número de missões. No empate, o tempo na comunidade." } };
  }
  var top = RANKING_TESTE.map(function (r, i) {
    return { position: i + 1, username: r.username, title: tituloMock(r.missions), missions: r.missions, days_in_community: r.dias, is_me: false };
  });
  var eu = minhas > 0 ? { position: 4, username: usuarios[email].username, title: tituloMock(minhas), missions: minhas, days_in_community: 150, is_me: true } : null;
  return { status: 200, dados: { top: top, me: eu, rule: "Vale o número de missões. No empate, o tempo na comunidade." } };
}

/* Rotas da comunidade, /api/users/me e a confirmação de idade do perfil.
   Devolve null se o caminho não é daqui. */
async function responderComunidade(req, caminho, corpo) {
  if (caminho !== "/api/users/me" && caminho !== "/api/users/profile" && caminho.indexOf("/api/communities") !== 0) return null;
  var acesso = autorizar(req);
  if (acesso.status !== 200) return negar(acesso);
  var email = acesso.email;
  var cenario = nomeDoCenario(req);
  var metodo = req.method;

  if (caminho === "/api/users/me" && metodo === "GET") {
    var usuario = usuarios[email];
    var eu = { id: usuario.id, username: usuario.username, email: usuario.email, adult_confirmed: ehAdulto(email), legal: legalDe(usuario) };
    /* PR 95: email_verified (booleano). O cenário email-antigo imita o servidor de hoje. */
    if (cenario !== "email-antigo") eu.email_verified = !!emailsVerificados[String(usuario.email || email).toLowerCase()];
    return { status: 200, dados: { user: eu } };
  }
  /* Conta antiga confirma 18+ na rota de perfil. A data não é guardada. */
  if (caminho === "/api/users/profile" && metodo === "PUT") {
    var perfil = usuarios[email];
    if (!perfil) return { status: 401, dados: { error: "Sessão encerrada. Entre de novo." } };
    var conferido = conferirIdade(corpo && corpo.birth_date);
    if (!conferido.ok) return conferido;
    perfil.adulto = true;
    return {
      status: 200,
      dados: {
        user: { id: perfil.id, username: perfil.username, email: perfil.email, adult_confirmed: true, legal: legalDe(perfil) },
        message: "Idade confirmada."
      }
    };
  }
  /* As rotas de admin ficam antes do portão 18+, como no servidor. */
  if (caminho.indexOf("/api/communities/admin/") === 0) return equipeMock(email, metodo, caminho, cenario);

  if (!ehAdulto(email)) {
    if (cenario === "idade-crise" && metodo === "POST") {
      return { status: 200, dados: { saved: false, crisis: true, crisis_level: "alto", message: "Nada foi enviado. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo.", code: "adult_confirmation_required" } };
    }
    return { status: 403, dados: corpoSemIdade() };
  }

  if (caminho === "/api/communities" && metodo === "GET") {
    if (cenario === "comunidade-erro") return { status: 500, dados: { error: "Erro ao listar comunidades." } };
    if (cenario === "comunidade-indisponivel") return { status: 503, dados: { error: "A comunidade ainda não está disponível." } };
    /* A ordem do servidor: prontas primeiro, depois as com mais gente. */
    var ordem = COMUNIDADES.slice().sort(function (a, b) {
      return Number(b.is_default) - Number(a.is_default) || b.member_count - a.member_count;
    });
    if (temCenario(cenario, "uma-comunidade")) ordem = ordem.slice(0, 1);
    return { status: 200, dados: ordem.map(function (c) { return comunidadeParaLista(c, email, cenario); }) };
  }
  if (caminho === "/api/communities" && metodo === "POST") return criarComunidadeMock(email, corpo, cenario);
  if (caminho === "/api/communities/merit/me" && metodo === "GET") {
    var n = meritoDe(email, cenario);
    return { status: 200, dados: { missions: n, title: tituloMock(n), next: proximoTituloMock(n), rule: "Vale o número de missões. No empate, o tempo na comunidade." } };
  }
  var recomendada = caminho.match(/^\/api\/communities\/recommended\/(\d+)$/);
  if (recomendada && metodo === "GET") return recomendadasMock(email, recomendada[1], cenario);
  var saida = caminho.match(/^\/api\/communities\/([a-z0-9-]+)\/members\/me$/);
  if (saida && metodo === "DELETE") {
    var alvoSaida = comunidadePorSlug(saida[1]);
    if (!alvoSaida) return { status: 404, dados: { error: "Comunidade não encontrada." } };
    if (temCenario(cenario, "sair-erro")) return { status: 500, dados: { error: "Não deu para sair agora. Tente de novo daqui a pouco." } };
    if (temCenario(cenario, "sair-dono")) return { status: 409, dados: { error: "Você cuida desta comunidade. Não dá para sair enquanto for a pessoa responsável por ela.", code: "owner" } };
    if (!eMembro(email, alvoSaida.slug, cenario)) return { status: 403, dados: { error: "Você já não participa desta comunidade.", code: "not_member" } };
    desmarcarMembro(email, alvoSaida.slug, cenario);
    alvoSaida.member_count = Math.max(0, alvoSaida.member_count - 1);
    return { status: 200, dados: { success: true, left: true, removed: true } };
  }
  /* Participar pede 7 dias na área (PR 65 do servidor). Quem já era membro
     continua membro (join responde already_member), mas postar, comentar e
     apoiar travam. Denunciar fica aberto. */
  var participar = metodo !== "GET" && caminho.match(/^\/api\/communities\/([a-z0-9-]+)\/(join|posts|posts\/\d+\/comments|posts\/\d+\/support|posts\/\d+\/comments\/\d+\/support)$/);
  if (participar) {
    var daParticipacao = comunidadePorSlug(participar[1]);
    var recusa = recusaDeParticipar(email, daParticipacao);
    if (recusa && !(participar[2] === "join" && eMembro(email, daParticipacao.slug, cenario))) return recusa;
  }
  var sub = caminho.match(/^\/api\/communities\/([a-z0-9-]+)\/(posts|highlights|ranking|join)$/);
  if (sub) {
    var alvo = comunidadePorSlug(sub[1]);
    if (!alvo) return { status: 404, dados: { error: "Comunidade não encontrada." } };
    if (sub[2] === "join" && metodo === "POST") {
      var ja = eMembro(email, alvo.slug, cenario);
      if (!ja) {
        marcarMembro(email, alvo.slug, cenario);
        alvo.member_count += 1;
      }
      return { status: 200, dados: { success: true, already_member: ja, title: tituloMock(meritoDe(email, cenario)) } };
    }
    if (sub[2] === "posts" && metodo === "POST") return publicarMock(email, alvo, corpo, cenario);
    if (sub[2] === "ranking" && metodo === "GET") return rankingMock(email, cenario);
    if (metodo === "GET" && temCenario(cenario, "lista-antiga")) return { status: 503, dados: { error: "A lista de posts ainda não está disponível. Tente de novo mais tarde.", code: "unavailable" } };
    if (sub[2] === "posts" && metodo === "GET") return respostaDaLista(req, alvo, email, cenario);
    if (sub[2] === "highlights" && metodo === "GET") return { status: 200, dados: { highlights: destaquesDe(alvo, email, cenario), days: 7, max: 3 } };
  }
  var comentarios = caminho.match(/^\/api\/communities\/([a-z0-9-]+)\/posts\/(\d+)\/comments$/);
  if (comentarios) {
    var alvoComentarios = comunidadePorSlug(comentarios[1]);
    if (!alvoComentarios) return { status: 404, dados: { error: "Comunidade não encontrada." } };
    if (!acharPost(alvoComentarios, comentarios[2], email)) {
      return { status: 404, dados: { error: "Post não encontrado. Ele pode ter sido apagado." } };
    }
    if (temCenario(cenario, "comentarios-indisponivel")) {
      return { status: 503, dados: { error: "Os comentários ainda não estão disponíveis. Tente de novo mais tarde.", code: "unavailable" } };
    }
    if (metodo === "GET") {
      return { status: 200, dados: { comments: listaComentariosMock(email, Number(comentarios[2]), cenario).map(function (c) {
        return comentarioParaResposta(c, email);
      }), max: 100 } };
    }
    if (metodo === "POST") return escreverComentarioMock(email, alvoComentarios, comentarios[2], corpo || {}, cenario);
  }
  /* POST .../posts/:id/block e .../comments/:cid/block (PR 91 do servidor).
     Sem corpo; o autor sai do id. Cenários: bloquear-par (409), bloquear-503,
     bloquear-erro (500), bloquear-sem-rota (404 sem code, como antes do
     servidor publicar), bloquear-sumiu (404 not_found), bloquear-vazio (200
     sem blocked), bloquear-lento (demora, para o toque duplo). */
  var bloqueio = caminho.match(/^\/api\/communities\/([a-z0-9-]+)\/posts\/(\d+)(?:\/comments\/(\d+))?\/block$/);
  if (bloqueio && metodo === "POST") return bloquearNaComunidadeMock(email, bloqueio[1], bloqueio[2], bloqueio[3], corpo, cenario, req);
  var acaoComentario = caminho.match(/^\/api\/communities\/([a-z0-9-]+)\/posts\/(\d+)\/comments\/(\d+)\/(report|support)$/);
  if (acaoComentario) {
    if (acaoComentario[4] === "report" && metodo === "POST") {
      return denunciarComentarioMock(email, acaoComentario[1], acaoComentario[2], acaoComentario[3], corpo || {}, cenario);
    }
    if (acaoComentario[4] === "support" && (metodo === "POST" || metodo === "DELETE")) {
      return apoiarComentarioMock(email, acaoComentario[1], acaoComentario[2], acaoComentario[3], metodo === "POST", cenario);
    }
  }
  var apoio = caminho.match(/^\/api\/communities\/([a-z0-9-]+)\/posts\/(\d+)\/support$/);
  if (apoio && (metodo === "POST" || metodo === "DELETE")) {
    var daVez = comunidadePorSlug(apoio[1]);
    if (!daVez) return { status: 404, dados: { error: "Comunidade não encontrada." } };
    return apoiarMock(email, daVez, apoio[2], metodo, cenario);
  }
  var denuncia = caminho.match(/^\/api\/communities\/([a-z0-9-]+)\/posts\/(\d+)\/report$/);
  if (denuncia && metodo === "POST") return denunciarMock(email, denuncia[1], denuncia[2], corpo || {}, cenario);
  var aberta = caminho.match(/^\/api\/communities\/([a-z0-9-]+)$/);
  if (aberta && metodo === "GET") {
    if (cenario === "comunidade-indisponivel") return { status: 503, dados: { error: "A comunidade ainda não está disponível." } };
    if (cenario === "comunidade-erro") return { status: 500, dados: { error: "Erro ao obter comunidade." } };
    var comunidade = comunidadePorSlug(aberta[1]);
    if (!comunidade) return { status: 404, dados: { error: "Comunidade não encontrada." } };
    var fechada = cenario === "comunidade-fechada";
    var posts = (fechada || cenario === "comunidade-vazia" || cenario === "maratona-convite") ? [] : postsDaComunidade(comunidade, email);
    var acessoCom = acessoDaComunidade(email, comunidade, cenario);
    if (fechada) acessoCom.can_read_forum = false;
    return {
      status: 200,
      dados: {
        community: comunidadeParaLista(comunidade, email, cenario),
        ranking: rankingMock(email, cenario).dados,
        /* Como o servidor: a lista antiga vem sem o total de apoios. */
        posts: posts.slice(0, 20).map(function (p) {
          var copia = postParaResposta(p, email);
          delete copia.apoiosBase;
          return copia;
        }),
        access: acessoCom,
        participation: acessoCom.participation
      }
    };
  }
  return { status: 404, dados: { error: "Não encontrado." } };
}

/* ---------- Maratona (PR 46 do servidor, migração 017) ----------
   Só contagens do grupo: nenhum nome de pessoa entra na resposta. Os
   cenários abaixo servem para os prints e para as checagens, e não valem
   fora de localhost. Sem a migração o servidor responde 503 calmo. */
var MT = {
  unavailable: "A maratona ainda não está disponível. Tente de novo mais tarde.",
  server: "Não deu para concluir agora. Tente de novo daqui a pouco.",
  notFound: "Maratona não encontrada.",
  created: "Maratona criada.",
  joined: "Você entrou na maratona.",
  done: "Dia registrado na maratona.",
  crisis: "A maratona não foi criada. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo."
};
var maratonasMock = {};
var participantesMaratona = {};
var checkinsMaratona = {};
var proximoIdMaratona = 1;

function diaISODeslocado(dias) {
  var d = new Date();
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/* Uma maratona ativa, com o dia 3 do grupo. Quem entra já participa. */
function maratonaPadrao(slug, email) {
  var id = proximoIdMaratona++;
  var m = {
    id: id, title: "7 dias de leitura", description: "Ler uma página por dia",
    duration_days: 7, max_participants: 100, start_day: diaISODeslocado(-2),
    phase: "active", day: 3, starts_in_days: null, participants: 14,
    days: [{ day: 1, done: 12 }, { day: 2, done: 11 }, { day: 3, done: 9 }]
  };
  if (!maratonasMock[slug]) maratonasMock[slug] = [];
  maratonasMock[slug].push(m);
  participantesMaratona[id + "|" + email] = true;
  return m;
}

function maratonaDoCenario(m, cenario) {
  var copia = Object.assign({}, m, { days: (m.days || []).slice() });
  if (cenario === "maratona-antes" || cenario === "maratona-convite") {
    copia.phase = "upcoming";
    copia.day = null;
    copia.starts_in_days = 2;
  }
  if (cenario === "maratona-encerrada") {
    copia.phase = "ended";
    copia.day = null;
    copia.starts_in_days = null;
  }
  if (cenario === "maratona-cheia") {
    copia.max_participants = 14;
    copia.participants = 14;
    copia.is_participant = false;
  }
  /* Quem saiu deixa a lista de participantes, mas os check-ins ficam:
     o servidor pode devolver 9 dias cumpridos para 8 participantes. */
  if (cenario === "maratona-excedente") {
    copia.participants = 8;
    copia.days = (copia.days || []).map(function (dia) {
      return Object.assign({}, dia, { done: 9 });
    });
  }
  return copia;
}

/* Os prints do detalhe precisam de um participante de verdade: um com o dia
   por fazer e outro com o dia registrado. Sem isso a tela mostra «Entrar na
   maratona», mesmo quando o DOM da trilha está certo. */
function participanteDoPrint(cenario) {
  return cenario === "maratona-por-fazer" || cenario === "maratona-dia-feito";
}

function podeCriarMaratona(email, slug, cenario) {
  if (cenario === "maratona-sem-missao") return false;
  return eMembro(email, slug, cenario) && !ehSoLeitura(slug, cenario) &&
    acessoParaPostar(email, comunidadePorSlug(slug) || { slug: slug, area: "mente" }, cenario).ok;
}

/* GET e POST /api/community-missions/:slug, e as quatro rotas da maratona. */
async function responderMaratona(req, caminho, corpo) {
  if (caminho !== "/api/community-missions" && caminho.indexOf("/api/community-missions/") !== 0) return null;
  var acesso = autorizar(req);
  if (acesso.status !== 200) return negar(acesso);
  var email = acesso.email;
  var cenario = nomeDoCenario(req);
  var metodo = req.method;
  if (!ehAdulto(email)) return { status: 403, dados: corpoSemIdade() };
  if (cenario === "maratona-503") return { status: 503, dados: { error: MT.unavailable, code: "unavailable" } };
  if (cenario === "maratona-erro") return { status: 500, dados: { error: MT.server } };

  var partes = caminho.split("/").slice(3);
  var slug = partes[0] || "";
  if (!comunidadePorSlug(slug)) return { status: 404, dados: { error: "Comunidade não encontrada." } };
  /* A comunidade de leitura já aberta serve de cenário padrão. As outras
     começam vazias, para a crise não parecer gravada. */
  if (!maratonasMock[slug] && slug === "leitura" && cenario !== "maratona-vazia") maratonaPadrao(slug, email);

  /* Lista. A encerrada não aparece; a 503 acima já resolveu a migração. */
  if (partes.length === 1 && metodo === "GET") {
    var itens = cenario === "maratona-vazia" ? [] : maratonasMock[slug].map(function (m) {
      var copia = maratonaDoCenario(m, cenario);
      if (copia.phase === "ended") return null;
      copia.is_participant = participanteDoPrint(cenario) ||
        (participantesMaratona[m.id + "|" + email] === true && cenario !== "maratona-convite");
      return copia;
    }).filter(Boolean);
    var partLista = participacaoMock(email, comunidadePorSlug(slug));
    return { status: 200, dados: { marathons: itens, can_create: podeCriarMaratona(email, slug, cenario) && partLista.allowed, participation: partLista } };
  }

  /* Criar: crise primeiro, depois os limites do contrato. */
  if (metodo === "POST" && (partes.length === 1 || partes[2] === "join" || partes[2] === "checkin")) {
    var recusaMaratona = recusaDeParticipar(email, comunidadePorSlug(slug));
    if (recusaMaratona) return recusaMaratona;
  }
  if (partes.length === 1 && metodo === "POST") {
    var dados = corpo || {};
    if (cenario === "maratona-crise") {
      return { status: 200, dados: { saved: false, crisis: true, crisis_level: "alto", message: MT.crisis } };
    }
    if (cenario === "maratona-ja-criou") {
      return { status: 409, dados: { error: "Você já tem uma maratona aberta nesta comunidade.", code: "open_marathon" } };
    }
    var titulo = typeof dados.title === "string" ? dados.title.trim() : "";
    var minimo = typeof dados.description === "string" ? dados.description.trim() : "";
    var dias = Number(dados.duration_days);
    var pessoas = Number(dados.max_participants);
    if (!titulo || titulo.length > 60) return { status: 400, dados: { error: "Dê um nome à maratona.", code: "invalid_title" } };
    if (!minimo || minimo.length > 140) return { status: 400, dados: { error: "Escreva o mínimo de cada dia.", code: "invalid_minimum" } };
    if (!Number.isInteger(dias) || dias < 3 || dias > 30) return { status: 400, dados: { error: "A maratona dura de 3 a 30 dias.", code: "invalid_days" } };
    if (!Number.isInteger(pessoas) || pessoas < 2 || pessoas > 100) return { status: 400, dados: { error: "A maratona aceita de 2 a 100 pessoas.", code: "invalid_people" } };
    if (dados.start_day && !/^\d{4}-\d{2}-\d{2}$/.test(dados.start_day)) {
      return { status: 400, dados: { error: "Escolha um dia de início entre hoje e daqui a 14 dias.", code: "invalid_start" } };
    }
    if (!podeCriarMaratona(email, slug, cenario)) {
      return { status: 403, dados: { error: "Entre na comunidade para criar uma maratona.", code: "not_member" } };
    }
    var criada = {
      id: proximoIdMaratona++, title: titulo, description: minimo, duration_days: dias,
      max_participants: pessoas, start_day: dados.start_day || diaISODeslocado(0),
      phase: "active", day: 1, starts_in_days: null, participants: 1, days: []
    };
    if (!maratonasMock[slug]) maratonasMock[slug] = [];
    maratonasMock[slug].push(criada);
    participantesMaratona[criada.id + "|" + email] = true;
    return { status: 201, dados: { marathon: criada, message: MT.created } };
  }

  if (!/^\d+$/.test(partes[1] || "")) return { status: 404, dados: { error: MT.notFound } };
  var id = Number(partes[1]);
  var encontrada = (maratonasMock[slug] || []).filter(function (m) { return m.id === id; })[0];
  if (!encontrada) return { status: 404, dados: { error: MT.notFound } };
  var vista = maratonaDoCenario(encontrada, cenario);
  var participa = participanteDoPrint(cenario) ||
    (participantesMaratona[id + "|" + email] === true && cenario !== "maratona-convite");
  var diaDeHoje = (vista.days || []).filter(function (d) { return Number(d.day) === Number(vista.day); })[0];
  var feitos = diaDeHoje ? (Number(diaDeHoje.done) || 0) : 0;

  /* Detalhe: só o total do grupo e o estado do próprio dia. */
  if (partes.length === 2 && metodo === "GET") {
    return {
      status: 200,
      dados: {
        marathon: {
          id: vista.id, title: vista.title, description: vista.description,
          duration_days: vista.duration_days, max_participants: vista.max_participants,
          phase: vista.phase, day: vista.day, starts_in_days: vista.starts_in_days
        },
        group: { participants: vista.participants, today_done: feitos, days: vista.days },
        participation: participacaoMock(email, comunidadePorSlug(slug)),
        can_join: participacaoMock(email, comunidadePorSlug(slug)).allowed,
        me: {
          is_participant: participa,
          day_done: cenario === "maratona-dia-feito" ? true
            : cenario === "maratona-por-fazer" ? false
            : checkinsMaratona[id + "|" + email] === true
        }
      }
    };
  }

  if (partes[2] === "join" && metodo === "POST") {
    if (vista.phase === "ended") return { status: 409, dados: { error: "Esta maratona já terminou.", code: "ended" } };
    if (!eMembro(email, slug, cenario)) return { status: 403, dados: { error: "Entre na comunidade para participar da maratona.", code: "not_member" } };
    if (cenario === "maratona-cheia") return { status: 409, dados: { error: "Esta maratona já está cheia.", code: "full" } };
    participantesMaratona[id + "|" + email] = true;
    return { status: 201, dados: { joined: true, already: participa, message: MT.joined } };
  }

  if (partes[2] === "checkin" && metodo === "POST") {
    if (!participa) return { status: 403, dados: { error: "Entre na maratona para registrar o dia.", code: "not_participant" } };
    if (vista.phase === "upcoming") return { status: 409, dados: { error: "A maratona ainda não começou.", code: "not_started" } };
    if (vista.phase === "ended") return { status: 409, dados: { error: "Esta maratona já terminou.", code: "ended" } };
    if (cenario === "maratona-registro-erro") return { status: 500, dados: { error: MT.server } };
    if (checkinsMaratona[id + "|" + email]) {
      return { status: 409, dados: { error: "Você já registrou o dia de hoje na maratona.", code: "already_done", day: vista.day } };
    }
    checkinsMaratona[id + "|" + email] = true;
    return { status: 201, dados: { done: true, day: vista.day, message: MT.done } };
  }
  return { status: 404, dados: { error: MT.notFound } };
}

garantirUsuario("com-missao@exemplo.com", "pessoa");
usuarios["com-missao@exemplo.com"].missoes.push(novaMissao(usuarios["com-missao@exemplo.com"], {
  id: 1,
  title: "Ler uma página por dia",
  category: "aprendizagem",
  daily_minimum: "Uma página",
  why_it_matters: "Quero ler sem traduzir",
  proof_mode: "study_note",
  mode: "solo",
  status: "active"
}));
/* Telas da comunidade: a missão de exemplo é de Mente, sobre leitura (como a
   área e o assunto do PR 40). Fica aqui para não depender do formulário. */
usuarios["com-missao@exemplo.com"].missoes[0].area = "mente";
usuarios["com-missao@exemplo.com"].missoes[0].subject = "leitura";
/* Segunda missão ativa só para a porta «Minhas missões» (?cenario=missoes-varias).
   É uma missão de verdade no mock: o detalhe abre pelo id tocado. */
var missoesVarias = novaMissao(usuarios["com-missao@exemplo.com"], {
  id: 2,
  title: "Missao de teste",
  category: "rotina",
  daily_minimum: "Arrumar a mesa",
  why_it_matters: "Ter calma antes de dormir",
  proof_mode: "self_report",
  mode: "rival",
  status: "active"
});
missoesVarias.started_at = new Date(Date.now() - 5 * MS_DIA).toISOString();
usuarios["com-missao@exemplo.com"].missoes.push(missoesVarias);

/* Várias missões (decisão de 30/11 e 01/12): contas com 2 e 3 missões
   ativas de verdade no mock, na ordem em que o Hoje as mostra.
   - duas@exemplo.com: 2 missões Solo, nenhuma registrada hoje.
   - tres@exemplo.com: 3 missões (a 3.ª com dia livre hoje), nenhuma registrada; no limite.
   - tres-uma@exemplo.com: igual, com a 1.ª já registrada hoje.
   - tres-todas@exemplo.com: a 1.ª registrada, a 2.ª com dia difícil, a 3.ª livre.
   - tres-foco@exemplo.com: igual a tres@, para registrar pela tela (foco depois).
   - duas-duo@exemplo.com: 1 Solo e 1 Duo (o Grande Irmão fala só da Solo).
   - duo-solo@ (Duo aberta, 2 Solo) e rival-solo@ (Rival aberta, 1 Solo).
   - merito-3@, merito-1@ e merito-ok@: uma missão de Mente ativa. */
function semanasSemHoje() {
  var hoje = semanaDe(new Date());
  return [1, 2, 3, 4, 5, 6, 7].filter(function (d) { return d !== hoje; });
}
function semearVarias(email, nome, specs) {
  var usuario = garantirUsuario(email, nome);
  specs.forEach(function (spec) {
    var m = novaMissao(usuario, {
      title: spec.title, category: spec.category, daily_minimum: spec.minimo,
      why_it_matters: "Quero cumprir o que combinei", proof_mode: "self_report",
      mode: spec.mode || "solo", partner_name: spec.par || null, partner_id: spec.par ? usuario.id + 1000 : null,
      pair_started_at: spec.par ? new Date(Date.now() - (spec.dia - 1) * MS_DIA).toISOString() : null,
      status: "active", area: spec.area, mission_weekdays: spec.livreHoje ? semanasSemHoje() : null
    });
    m.started_at = new Date(Date.now() - (spec.dia - 1) * MS_DIA).toISOString();
    usuario.missoes.push(m);
    /* Os dias antes de hoje cumpridos (só os dias da missão), para o Hoje
       abrir normal, sem a tela de recuperação. */
    var ehDia = verificadorDe(m);
    var feitos = [];
    for (var d = 1; d < spec.dia; d++) if (ehDia(d)) feitos.push({ day: d, completed: true, note: null, difficult: false });
    if (spec.feito) feitos.push({ day: spec.dia, completed: true, note: null, difficult: spec.feito === "dificil" });
    usuario.checkins[String(m.id)] = feitos;
  });
}
var VARIAS_BASE = [
  { title: "Ler dez páginas", category: "aprendizagem", area: "mente", minimo: "Ler uma página", dia: 12 },
  { title: "Caminhar depois do almoço", category: "fitness", area: "corpo", minimo: "Dez minutos a pé", dia: 5 },
  { title: "Arrumar a mesa", category: "outro", area: "rotina", minimo: "Guardar três coisas", dia: 3, livreHoje: true }
];
function variasCom(mudar) {
  return VARIAS_BASE.map(function (b, i) { return Object.assign({}, b, mudar[i] || {}); });
}
semearVarias("duas@exemplo.com", "duas", VARIAS_BASE.slice(0, 2));
semearVarias("tres@exemplo.com", "tres", variasCom([]));
semearVarias("tres-uma@exemplo.com", "tresuma", variasCom([{ feito: true }]));
semearVarias("tres-todas@exemplo.com", "trestodas", variasCom([{ feito: true }, { feito: "dificil" }]));
semearVarias("tres-foco@exemplo.com", "tresfoco", variasCom([]));
/* Uma conta por print do foco (390 e 200%, claro e escuro): cada uma registra uma vez. */
["a", "b", "c", "d"].forEach(function (l) { semearVarias("tres-foco-" + l + "@exemplo.com", "tresfoco" + l, variasCom([])); });
semearVarias("duas-duo@exemplo.com", "duasduo", [VARIAS_BASE[0], Object.assign({}, VARIAS_BASE[1], { mode: "parceiro", par: "Par Teste" })]);
/* Duo ou Rival aberta com Solo do lado (o Grande Irmão só fala das Solo). */
var SOLO_SEM_LIVRE = Object.assign({}, VARIAS_BASE[2], { livreHoje: false });
semearVarias("duo-solo@exemplo.com", "duosolo", [Object.assign({}, VARIAS_BASE[1], { mode: "parceiro", par: "Par Teste" }), VARIAS_BASE[0], SOLO_SEM_LIVRE]);
semearVarias("rival-solo@exemplo.com", "rivalsolo", [Object.assign({}, VARIAS_BASE[1], { mode: "rival", par: "Par Teste" }), VARIAS_BASE[0]]);
/* Bug B7 (06/12): o Grande Irmão só fala de Solo e nunca escolhe sozinho uma
   Solo em dia livre quando outra Solo tem dia hoje.
   - b7-livre-duo@ e b7-duo-livre@: 1 Solo em dia livre + 1 Duo já registrada
     hoje (a Solo vem primeiro numa e o Duo na outra).
   - b7-duas-solo@: 2 Solo, a 1.ª em dia livre e a 2.ª já registrada hoje.
   - b7-so-duo@: só uma Duo. b7-solo@: uma Solo normal. */
var B7_SOLO_LIVRE = { title: "Escrever o projeto", category: "outro", area: "rotina", minimo: "Uma frase no caderno", dia: 9, livreHoje: true };
var B7_DUO_FEITA = { title: "Ler vinte páginas", category: "aprendizagem", area: "mente", minimo: "Ler uma página", dia: 6, mode: "parceiro", par: "Par Teste", feito: true };
semearVarias("b7-livre-duo@exemplo.com", "b7livreduo", [B7_SOLO_LIVRE, B7_DUO_FEITA]);
semearVarias("b7-duo-livre@exemplo.com", "b7duolivre", [B7_DUO_FEITA, B7_SOLO_LIVRE]);
semearVarias("b7-duas-solo@exemplo.com", "b7duassolo", [B7_SOLO_LIVRE, Object.assign({}, VARIAS_BASE[0], { feito: true })]);
semearVarias("b7-so-duo@exemplo.com", "b7soduo", [Object.assign({}, B7_DUO_FEITA, { feito: false })]);
semearVarias("b7-solo@exemplo.com", "b7solo", [VARIAS_BASE[0]]);
/* Hoje com 2+ missões (Clara, 06/12, depois do PR 82): abre primeiro a que
   tem dia hoje e ainda não foi registrada; a de dia livre nunca fica aberta
   no lugar de uma que tem dia hoje.
   - hoje-livre-pendente@: Solo em dia livre (1.ª) + Solo pendente.
   - hoje-todas-registradas@: Solo em dia livre (1.ª) + 2 Solo já registradas.
   - hoje-todas-livres@: 2 Solo em dia livre (fica a 1.ª).
   - 2 Solo pendentes: a conta duas@ (fica a 1.ª). */
semearVarias("hoje-livre-pendente@exemplo.com", "hojelivrependente", [B7_SOLO_LIVRE, VARIAS_BASE[0]]);
semearVarias("hoje-todas-registradas@exemplo.com", "hojetodasregistradas", [B7_SOLO_LIVRE, Object.assign({}, VARIAS_BASE[0], { feito: true }), Object.assign({}, VARIAS_BASE[1], { feito: true })]);
semearVarias("hoje-todas-livres@exemplo.com", "hojetodaslivres", [B7_SOLO_LIVRE, VARIAS_BASE[2]]);
semearVarias("merito-3@exemplo.com", "merito3", [VARIAS_BASE[0]]);
semearVarias("merito-1@exemplo.com", "merito1", [VARIAS_BASE[0]]);
semearVarias("merito-ok@exemplo.com", "meritook", [VARIAS_BASE[0]]);
/* Grande Irmão do Duo: uma missão Duo (ou Rival, ou Solo depois do par sair)
   por conta gi-*@; -2 a -8 para os testes e os prints que mudam o estado. */
Object.keys(GI_DUO_CONTAS).forEach(function (nome) {
  var conta = GI_DUO_CONTAS[nome];
  ["", "-2", "-3", "-4", "-5", "-6", "-7", "-8"].forEach(function (fim) {
    var modo = conta.semPar ? "solo" : (conta.rival ? "rival" : "parceiro");
    semearVarias(nome + fim + "@exemplo.com", nome.replace(/-/g, "") + fim.replace("-", ""), [{
      title: "Ler uma página por dia", category: "aprendizagem", area: "mente", minimo: "Uma página", dia: 5,
      mode: modo, par: conta.semPar ? null : (conta.par || "Ana")
    }]);
    if (conta.terminada) {
      var mt = usuarios[nome + fim + "@exemplo.com"].missoes[0];
      mt.ends_at = new Date(Date.now() - 60 * 1000).toISOString();
    }
  });
});

/* ---------- Denúncia de resposta da IA (E2, PR 90 do servidor; só teste local) ----------
   POST /api/feedback/ai-report { answer, reason }, com login. Como o servidor:
   motivo fora da lista → 400 invalid_reason; resposta vazia, não-texto ou acima
   de 12000 → 400 invalid_answer; 201 { saved, id, message }. Não guarda nada
   (nem o trecho): só conta quantas chegaram, para a checagem.
   ?cenario= que termina em: denuncia-crise → 201 com crisis (o servidor grava
   só o motivo); denuncia-limite → 429; denuncia-503 → 503; denuncia-erro → 500;
   denuncia-lenta → espera 3 segundos e grava. */
var denunciasIa = { total: 0, ultimas: [] };
var DENUNCIA_IA_MOTIVOS = ["ofensiva", "perigosa", "errada", "outra"];
function responderDenunciaIa(req, corpo) {
  var acesso = autorizar(req);
  if (acesso.status !== 200) return Promise.resolve(negar(acesso));
  var cenario = nomeDoCenario(req) || "";
  var reason = corpo && typeof corpo.reason === "string" ? corpo.reason : "";
  var answer = corpo && typeof corpo.answer === "string" ? corpo.answer : null;
  if (DENUNCIA_IA_MOTIVOS.indexOf(reason) === -1) return Promise.resolve({ status: 400, dados: { error: "Escolha um motivo: ofensiva, perigosa, errada ou outra.", code: "invalid_reason" } });
  if (answer === null || !answer.trim() || answer.length > 12000) return Promise.resolve({ status: 400, dados: { error: "Não encontramos a resposta para denunciar. Feche e tente de novo.", code: "invalid_answer" } });
  if (/denuncia-limite$/.test(cenario)) return Promise.resolve({ status: 429, dados: { error: "Você já mandou 10 denúncias hoje. Amanhã pode mandar mais.", code: "ai_report_limit" } });
  if (/denuncia-503$/.test(cenario)) return Promise.resolve({ status: 503, dados: { error: "Ainda não dá para enviar opiniões. Tente de novo mais tarde.", code: "feedback_unavailable" } });
  if (/denuncia-erro$/.test(cenario)) return Promise.resolve({ status: 500, dados: { error: "Não foi possível enviar a denúncia agora. Tente de novo daqui a pouco." } });
  var espera = /denuncia-lenta$/.test(cenario) ? 3000 : 0;
  return new Promise(function (ok) { setTimeout(ok, espera); }).then(function () {
    denunciasIa.total += 1;
    /* Só o motivo e as chaves que chegaram (para provar que nada além vai). */
    denunciasIa.ultimas.push({ reason: reason, chaves: Object.keys(corpo || {}).sort() });
    if (/denuncia-crise$/.test(cenario)) {
      return { status: 201, dados: { saved: true, id: String(denunciasIa.total), crisis: true, crisis_level: "alto", message: "Denúncia recebida. Se você está passando por um momento difícil, veja os contatos de ajuda abaixo." } };
    }
    return { status: 201, dados: { saved: true, id: String(denunciasIa.total), message: "Denúncia recebida. Obrigado por avisar." } };
  });
}

var servidor = http.createServer(function (req, res) {
  if (req.method === "OPTIONS") {
    enviar(res, 204, {});
    return;
  }

  var url = req.url.split("?")[0];
  if (url === "/api/users/me/avatar") return responderDesenho(req, res);
  /* Só do mock: conta de teste com saldo e itens já em uso (checar-cantinho.js). */
  if (url === "/api/dev/cantinho" && req.method === "POST") return lerCorpo(req).then(function (corpo) {
    var c = contaDeMoedas(corpo.email);
    c.saldo = Number(corpo.saldo) || 0;
    c.itens = corpo.itens.slice();
    c.cantinho = corpo.itens.slice();
    enviar(res, 200, { ok: true });
  });
  if (url === "/api/coins" || url.indexOf("/api/coins/") === 0) return responderMoedas(req, res, url);
  if (req.method === "POST" && (url === "/api/users/email/verify-request" || url === "/api/users/email/verify" || url === "/api/users/forgot-password" || url === "/api/users/reset-password")) return responderSenhaPorEmail(req, res, url);
  if (url === "/api/checkins" && req.method === "POST") {
    var acessoMoeda = autorizar(req);
    if (acessoMoeda.status === 200) res.__moeda = acessoMoeda.email;
  }
  if (req.method === "GET" && nomeDoCenario(req) !== "perfil-sem-rota" &&
      (url === "/api/users/me" || url.indexOf("/api/communities") === 0 || url === "/api/missions" || url.indexOf("/api/missions/") === 0)) {
    var acessoPerfil = autorizar(req);
    if (acessoPerfil.status === 200) res.__perfil = { email: acessoPerfil.email, url: url };
  }
  if (url === "/api/invites" || url.indexOf("/api/invites/") === 0) {
    var leituraConvite = req.method === "POST" ? lerCorpo(req) : Promise.resolve({});
    leituraConvite.then(function (corpo) {
      return responderConvite(req, url, corpo);
    }).then(function (resultado) {
      enviar(res, resultado.status, resultado.dados);
    }).catch(function () {
      enviar(res, 400, { error: "Convite não encontrado. Confira o link." });
    });
    return;
  }
  if (url.indexOf("/api/assistant/duo/") === 0) {
    var leituraGiDuo = (req.method === "POST") ? lerCorpo(req) : Promise.resolve({});
    leituraGiDuo.then(function (corpo) {
      return responderGiDuo(req, url, corpo);
    }).then(function (resultado) {
      enviar(res, resultado.status, resultado.dados);
    }).catch(function () {
      enviar(res, 400, { error: GI_DUO_TEXTOS.vazia, code: "question_invalid" });
    });
    return;
  }
  if (url === "/api/feedback/ai-report" && req.method === "POST") {
    lerCorpo(req).then(function (corpo) {
      return responderDenunciaIa(req, corpo);
    }).then(function (resultado) {
      enviar(res, resultado.status, resultado.dados);
    }).catch(function () {
      enviar(res, 400, { error: "Não encontramos a resposta para denunciar. Feche e tente de novo.", code: "invalid_answer" });
    });
    return;
  }
  if (url === "/api/dev/bloqueios-comunidade" && req.method === "GET") {
    enviar(res, 200, pedidosDeBloqueio);
    return;
  }
  if (url === "/api/dev/denuncias-ia" && req.method === "GET") {
    enviar(res, 200, denunciasIa);
    return;
  }
  if (url === "/api/messages" || url.indexOf("/api/messages/") === 0) {
    var leituraChat = req.method === "POST" ? lerCorpo(req) : Promise.resolve({});
    leituraChat.then(function (corpo) {
      return responderChat(req, url, corpo);
    }).then(function (resultado) {
      enviar(res, resultado.status, resultado.dados);
    }).catch(function () {
      enviar(res, 400, { error: "A mensagem precisa ser um texto. Escreva de novo e envie." });
    });
    return;
  }
  if (url === "/api/users/me/blocks" || url.indexOf("/api/users/me/blocks/") === 0) {
    Promise.resolve().then(function () {
      return responderBloqueios(req, url);
    }).then(function (resultado) {
      if (!resultado) resultado = { status: 404, dados: { error: "Não encontrado." } };
      enviar(res, resultado.status, resultado.dados);
    }).catch(function () {
      enviar(res, 500, { error: "Não foi possível abrir a lista." });
    });
    return;
  }
  if (url === "/api/users/me/note-consent" || url === "/api/users/me/notification-preferences" || (url === "/api/users/me" && req.method === "DELETE")) {
    var leituraDados = (req.method === "GET") ? Promise.resolve({}) : lerCorpo(req);
    leituraDados.then(function (corpo) {
      return responderDados(req, url, corpo);
    }).then(function (resultado) {
      enviar(res, resultado.status, resultado.dados);
    }).catch(function () {
      enviar(res, 400, { error: "Escolha não reconhecida. Toque de novo no interruptor.", code: "preferences_invalid" });
    });
    return;
  }
  if (url === "/api/community-missions" || url.indexOf("/api/community-missions/") === 0) {
    var leituraMaratona = (req.method === "POST") ? lerCorpo(req) : Promise.resolve({});
    leituraMaratona.then(function (corpo) {
      return responderMaratona(req, url, corpo);
    }).then(function (resultado) {
      if (!resultado) resultado = { status: 404, dados: { error: "Não encontrado." } };
      enviar(res, resultado.status, resultado.dados);
    }).catch(function () {
      enviar(res, 400, { error: "Não deu para concluir agora. Tente de novo daqui a pouco." });
    });
    return;
  }
  if (url === "/api/users/me" || url === "/api/users/profile" || url.indexOf("/api/communities") === 0) {
    var leitura = (req.method === "POST" || req.method === "PUT") ? lerCorpo(req) : Promise.resolve({});
    leitura.then(function (corpo) {
      return responderComunidade(req, url, corpo);
    }).then(function (resultado) {
      if (!resultado) resultado = { status: 404, dados: { error: "Não encontrado." } };
      enviar(res, resultado.status, resultado.dados);
    }).catch(function () {
      enviar(res, 400, { error: "Escolha um dos motivos da lista e envie de novo." });
    });
    return;
  }
  if (req.method === "GET" && url === "/api/notifications/vapid-key") {
    enviar(res, 200, { publicKey: CHAVE_PUBLICA });
    return;
  }
  if (req.method === "GET" && url === "/api/users/me/reminder") {
    if (!pedidoDeDesenvolvimento(req)) {
      enviar(res, 404, { error: "Não encontrado." });
      return;
    }
    var acessoLembrete = autorizar(req);
    if (acessoLembrete.status !== 200) {
      enviar(res, acessoLembrete.status, acessoLembrete.dados);
      return;
    }
    var salvoLembrete = usuarios[acessoLembrete.email].lembrete || null;
    enviar(res, 200, {
      reminder_time: salvoLembrete && salvoLembrete.reminder_time ? salvoLembrete.reminder_time : null,
      timezone: salvoLembrete && salvoLembrete.timezone ? salvoLembrete.timezone : null
    });
    return;
  }
  if (req.method === "GET" && (url === "/api/missions" || url.indexOf("/api/missions/") === 0 || url.indexOf("/api/checkins/") === 0)) {
    var acessoLista = autorizar(req);
    if (acessoLista.status !== 200) {
      enviar(res, acessoLista.status, acessoLista.dados);
      return;
    }
    if (responderHoje(req, res, acessoLista.email)) return;
    enviar(res, 404, { error: "Não encontrado." });
    return;
  }
  if (req.method !== "POST" && req.method !== "PUT" && req.method !== "PATCH") {
    enviar(res, 404, { error: "Não encontrado." });
    return;
  }

  lerCorpo(req).then(function (corpo) {
    if (url === "/api/users/login" && req.method === "POST") return login(corpo);
    if (url === "/api/users/register" && req.method === "POST") return cadastro(corpo);
    if (url === "/api/users/recover" && req.method === "POST") return recuperarMock(corpo);
    if (url === "/api/users/recovery-key" && req.method === "POST") {
      var acessoChave = autorizar(req);
      if (acessoChave.status !== 200) return negar(acessoChave);
      return chaveRecuperacaoMock(acessoChave);
    }

    var acesso = autorizar(req);
    if (url === "/api/users/me/legal-acceptance" && req.method === "POST") {
      if (acesso.status !== 200) return negar(acesso);
      return aceitarTermosMock(acesso.email, corpo);
    }
    var contextoUrl = url.match(/^\/api\/missions\/(\d+)\/context$/);
    if (contextoUrl && req.method === "PATCH") {
      if (acesso.status !== 200) return negar(acesso);
      return contextoMock(acesso.email, contextoUrl[1], corpo, nomeDoCenario(req));
    }
    if (url === "/api/missions" && req.method === "POST") {
      if (acesso.status !== 200) return negar(acesso);
      return criseNoContratoMock(corpo) || criarMissaoComContexto(acesso.email, corpo, req);
    }
    var abandono = url.match(/^\/api\/missions\/(\d+)\/abandon$/);
    if (abandono && req.method === "POST") {
      if (acesso.status !== 200) return negar(acesso);
      return abandonarMissaoMock(acesso.email, abandono[1], cenarioDe(req, acesso.email));
    }
    if (url === "/api/checkins" && req.method === "POST") {
      if (acesso.status !== 200) return negar(acesso);
      return registrarCheckin(acesso.email, corpo, cenarioDe(req, acesso.email));
    }
    if (url === "/api/notifications/subscribe" && req.method === "POST") {
      if (acesso.status !== 200) return negar(acesso);
      return inscrever(acesso.email, corpo);
    }
    if (url === "/api/users/me/reminder" && req.method === "PUT") {
      if (!pedidoDeDesenvolvimento(req)) {
        return { status: 404, dados: { error: "Não encontrado." } };
      }
      if (acesso.status !== 200) return negar(acesso);
      return salvarLembrete(acesso.email, corpo, nomeDoCenario(req));
    }
    var estender = url.match(/^\/api\/missions\/(\d+)\/extend$/);
    if (estender && req.method === "POST") {
      if (!pedidoDeDesenvolvimento(req)) {
        return { status: 404, dados: { error: "Não encontrado." } };
      }
      if (acesso.status !== 200) return negar(acesso);
      return estenderMissao(acesso.email, estender[1], corpo, cenarioDe(req, acesso.email));
    }
    return { status: 404, dados: { error: "Não encontrado." } };
  }).then(function (resultado) {
    enviar(res, resultado.status, resultado.dados);
  }).catch(function () {
    enviar(res, 400, { error: "Todos os campos são obrigatórios." });
  });
});

servidor.listen(PORTA, "127.0.0.1", function () {
  console.log("Mock do Nexus em http://127.0.0.1:" + PORTA);
  console.log("Só para teste local. Feche com Ctrl+C.");
});
