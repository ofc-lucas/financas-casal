# Plano: Firebase com login só para o casal

Situação: **aprovado em 29/12/2026.** Etapas 1 a 4 prontas; login e sincronização foram testados no emulador, com dados inventados. Falta o casal levar o app para a `main`, fazer a etapa 0 (backup) e a etapa 5 (dados reais).

## Objetivo

- Só duas contas conseguem ler e gravar os dados.
- As duas pessoas veem os mesmos dados no computador e no celular.
- Sem custo e sem cartão cadastrado (plano Spark).
- No fim, código em repositório privado e site fora do GitHub Pages.
- Nenhuma função atual se perde, inclusive exportar e importar JSON.

## Como vai funcionar

| Parte | Serviço | Para quê |
|---|---|---|
| Entrar | Firebase Authentication | E-mail e senha, só para as duas contas |
| Dados | Cloud Firestore, em São Paulo | Guardar e sincronizar |
| Site | Firebase Hosting | Publicar no lugar do GitHub Pages |

Exemplo: uma pessoa lança uma compra no celular. O app grava no aparelho e envia só essa compra. No outro aparelho, a tela se atualiza sozinha.

### Segurança

1. As duas contas são criadas à mão no painel do Firebase, e o cadastro de contas novas fica desligado.
2. As regras do banco, que rodam no servidor, só liberam quem está na lista de membros. A lista só muda pelo painel.
3. Mesmo que alguém crie uma conta ou copie o código, o banco recusa o acesso.

As regras estão em `firestore.rules`. O teste `testes/regras-firebase.js` confere 20 situações no emulador oficial, só com dados inventados.

A configuração do Firebase que fica no código, inclusive a `apiKey`, só identifica o projeto e não dá acesso aos dados. Quem protege são o login e as regras. Senhas e a chave de publicação nunca entram no código.

**O que não fica escondido:** a tela de login e o código do site publicado podem ser abertos por quem souber o endereço. Os dados ficam nos servidores do Google, e quem administra o projeto do Firebase consegue vê-los.

### Como os dados ficam guardados

Um documento por registro (cada compra, conta ou cartão), e não um arquivo único:

- cada documento do Firestore aceita até 1 MiB, e um arquivo único cresceria até passar disso;
- se as duas pessoas mexerem em coisas diferentes ao mesmo tempo, as duas mudanças ficam.

Se as duas mudarem **o mesmo registro**, vale a última gravação que chegar.

Tema escuro, configuração do assistente e progresso da trilha continuam em cada aparelho. Formas de pagamento e chave Pix são compartilhadas.

### Sem internet

Com o app já aberto, os lançamentos continuam funcionando e são enviados quando a conexão voltar. Abrir a página do zero sem internet ainda não é garantido. Um aviso mostra "Salvo na nuvem", "Enviando" ou "Sem internet". Importar uma base inteira ou apagar tudo exige internet.

Os dados ficam copiados no aparelho. Por isso, no login o app pergunta se o aparelho é de confiança; se não for, nada fica guardado nele. "Sair" limpa a cópia, depois de conferir se tudo foi enviado.

### Limites do plano grátis

| Item | Limite |
|---|---|
| Leituras | 50 mil por dia |
| Gravações | 20 mil por dia |
| Dados guardados | 1 GiB |
| Site | 10 GB guardados e 360 MB transferidos por dia |

Cada registro baixado conta como uma leitura. Com 3 mil registros, uma abertura sem nada guardado no aparelho usa cerca de 3 mil leituras, ou 6% do dia. Nas seguintes, a cópia do aparelho reduz esse número. Se o limite acabar, o app continua com a cópia do aparelho e envia depois.

## O que muda no código

| Arquivo | Mudança |
|---|---|
| `js/nuvem.js` (novo) | Login, envio e recebimento. Único arquivo que conhece o Firebase |
| `js/dados.js` | `applyChanges` também entrega as mudanças à nuvem; receber mudanças do outro aparelho |
| `js/armazenamento.js` | Modo da nuvem e preferências do aparelho. A cópia e a fila ficam com a biblioteca do Firebase |
| `bibliotecas/firebase/` (novo) | Biblioteca oficial, carregada só por quem usa a nuvem |
| `js/backup.js` | Importar e apagar passam a valer para os dois: aviso claro e backup antes |
| `index.html`, `js/app.js`, `js/configuracoes.js` | Tela de login, aviso de sincronização e botão Sair |
| `js/ajuda-textos.js` | Textos e uma etapa na trilha |
| `firestore.rules`, `firebase.json` (novos) | Regras do banco e publicação |

As telas quase não mudam, porque toda alteração já passa por `applyChanges`. Abrir o `index.html` direto do computador continua funcionando sem login, com dados só daquele aparelho.

**Exceção às regras do projeto:** entram a biblioteca oficial do Firebase e um serviço externo. Escrever login e sincronização à mão seria menos seguro. A exceção está no `CLAUDE.md`.

## Etapas

| Etapa | O que é feito | Quem faz | Pronto quando |
|---|---|---|---|
| 0. Proteger | Exportar o JSON de cada aparelho que tem dados e guardar fora do navegador | Casal | O arquivo foi importado em uma janela anônima e os totais bateram |
| 1. Criar o projeto | Projeto no plano Spark, banco em São Paulo, duas contas, cadastro desligado | Casal, com passo a passo | O painel mostra as duas contas |
| 2. Regras | Escrever e testar as regras | Claude | Sem login e com uma terceira conta, o acesso é negado |
| 3. Login | Tela de entrar e sair, ainda sem enviar dados | Claude | As duas contas entram |
| 4. Sincronizar | Enviar, receber e trabalhar sem internet, com dados inventados | Claude | Dois aparelhos ficam iguais, inclusive depois de ficar sem internet |
| 5. Levar os dados reais | Um aparelho envia a base; o outro só recebe | Casal | Quantidade de registros e totais iguais ao backup |
| 6. Trocar o endereço | Publicar no Firebase Hosting | Os dois | O casal usa o endereço novo por alguns dias sem problema |
| 7. Fechar | Desligar o GitHub Pages e deixar o repositório privado | Casal | O endereço antigo não abre mais |

A ordem importa: **o repositório só fica privado no fim**, porque isso tira do ar o site atual, e os dados guardados naquele endereço ficam difíceis de recuperar.

Nas etapas 2 a 4 só se usam dados inventados. Até a etapa 5, dá para voltar atrás sem perda: o app atual e o JSON continuam valendo.

## Passo a passo da etapa 1

O painel pode mostrar nomes um pouco diferentes. Em caso de dúvida, pare e pergunte antes de confirmar.

1. **Projeto:** em console.firebase.google.com, crie um projeto com um nome neutro, sem o nome de vocês. Desligue o Google Analytics. Fique no plano Spark e não cadastre cartão.
2. **Banco:** em Firestore, crie o banco com edição Standard, ID `(default)`, local `southamerica-east1 (São Paulo)` e modo de produção. Não use o modo de teste, que deixa os dados abertos.
3. **Regras:** na aba Regras do Firestore, apague o que houver, cole o conteúdo de `firestore.rules` e publique.
4. **Contas:** em Authentication, ative só "E-mail/senha". Em Usuários, adicione as duas contas, com senhas longas e usadas só aqui.
5. **Fechar o cadastro:** nas configurações do Authentication, em "Ações do usuário", desmarque a permissão para criar conta e a para excluir conta.
6. **Membros:** copie o UID de cada conta. No Firestore, crie a coleção `casas`, o documento `casal` e, dentro dele, a coleção `membros`. Nela, crie um documento para cada pessoa: o ID do documento é o UID. Se o painel pedir um campo, use `ativo` = `true`.
7. **App da Web:** nas configurações do projeto, registre um app da Web, sem Hosting por enquanto, e copie o bloco `firebaseConfig`.

## Riscos e cuidados

| Risco | Cuidado |
|---|---|
| Os dois aparelhos já têm dados diferentes | Escolher um como base. O app não junta duas bases sozinho |
| Alguém apaga algo e some para os dois | Confirmação clara. O Firebase grátis não inclui a exportação automática do banco, então o app lembra de exportar o JSON todo mês |
| Senha descoberta | Senha longa e só deste app, e verificação em duas etapas na conta Google que administra o projeto |
| Uma pessoa exclui uma conta enquanto a outra lança nela | O lançamento sai das contas, mas continua na nuvem, e um aviso mostra qual é, para baixar ou remover |
| Mudança de preço ou de limite do Firebase | Sem cartão, não há cobrança. O JSON permite sair quando quiser |

## Decisões do casal

As duas primeiras sugestões foram aprovadas junto com o plano.

| Pergunta | Resposta |
|---|---|
| Entrar com e-mail e senha ou com a conta Google? | E-mail e senha: mais simples de limitar a duas contas |
| As duas pessoas podem ver e alterar tudo? | Sim, como hoje |
| Qual aparelho tem a base certa para começar? | Só o casal sabe |

A localização do banco (São Paulo) não pode ser trocada depois de criada.

## Fontes

Consultadas em 29/12/2026. Limites e preços podem mudar; conferir de novo na etapa 1.

- [Planos do Firebase](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) e [preços](https://firebase.google.com/pricing)
- [Limites do Firestore](https://firebase.google.com/docs/firestore/quotas) e [localizações](https://firebase.google.com/docs/firestore/locations)
- [Uso sem internet](https://firebase.google.com/docs/firestore/manage-data/enable-offline)
- [Desligar o cadastro de contas](https://firebase.google.com/docs/auth/users)
- [Chaves de API do Firebase](https://firebase.google.com/docs/projects/api-keys)
- [Exportação do banco](https://firebase.google.com/docs/firestore/solutions/schedule-export)
