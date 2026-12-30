# Instruções para o Claude

Antes de qualquer mudança, leia `DIARIO.txt` (situação, decisões e próximos passos) e `README.md` (onde fica cada coisa).
Depois de cada mudança, atualize o `DIARIO.txt` no mesmo commit, seguindo as regras do topo dele.

## Regras do projeto

- Trabalhe no branch `melhorias`. Nunca altere a `main` diretamente.
- Commits pequenos, com mensagens claras em português.
- O push para `melhorias` está autorizado: envie a cada mudança pronta e testada, sem perguntar. Unir à `main` e apagar arquivos exigem confirmação.
- Site estático: HTML, CSS e JS puros, sem backend e sem dependências desnecessárias. Única exceção aprovada: Firebase, conforme `PLANO-FIREBASE.md`.
- Mudou `firestore.rules`? Rode `testes/regras-firebase.js` no emulador (comando no topo do arquivo).
- O repositório é público: nunca inclua dados reais, nomes, senhas ou chaves. Testes e exemplos só com dados inventados.
- Não perca nenhuma funcionalidade existente. Se faltar informação, pergunte em vez de supor.
- Explique as decisões de forma simples, em português. Quem pede é estudante.

## Antes de terminar

- Rode `node --test testes/*.test.js`.
- Formate com o Prettier, com `--print-width 120`.
- Confira a tela no navegador, no computador e no celular.
- Caixa, janela ou tela nova precisa de texto em `js/ajuda-textos.js`.
