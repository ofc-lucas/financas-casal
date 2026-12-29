# financas-casal

App de controle financeiro para casal. Site estático: HTML, CSS e JavaScript puros, sem instalação.

**Para usar:** abra o `index.html` (a pasta inteira é necessária) ou o endereço do GitHub Pages.

## Onde fica cada coisa

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Estrutura da página e ordem de carregamento dos scripts |
| `css/estilo.css` | Aparência, celular, tema escuro e impressão |
| `js/formato.js` | Dinheiro em centavos, datas, meses e textos seguros |
| `js/armazenamento.js` | Único arquivo que usa o localStorage |
| `js/validacao.js` | Formato da base, validação e migração das versões 3 e 4 |
| `js/dados.js` | Dados cadastrados e única porta para alterá-los |
| `js/calculos.js` | Faturas, saldos, pendências, parcelas e projeção |
| `js/ajuda-textos.js` | Todos os textos da ajuda e da trilha de aprendizagem |
| `js/ajuda.js` | Botões “?” e aba “Aprender a usar” |
| `js/interface.js` | Avisos, janelas, campos, tabelas e gráficos |
| `js/movimentacoes.js` | Tela e cadastro de movimentações |
| `js/avatares.js` | Avatares com emoji e cor |
| `js/receber.js` | Compras divididas com outras pessoas e tela “Compras de outras pessoas” |
| `js/contas.js` | Cartões, faturas e contas recorrentes |
| `js/planejamento.js` | Orçamento, projeção, metas, patrimônio e projetos |
| `js/resumos.js` | Dashboard, calendário, relatório e CSV |
| `js/configuracoes.js` | Configurações e cadastros |
| `js/backup.js` | Exportar, importar, recuperar e apagar a base |
| `js/assistente.js` | Assistente de IA |
| `js/app.js` | Menu, mês exibido e início do app |

## Como os dados mudam

As telas leem os dados, mas não os alteram. Elas montam uma lista de mudanças e a entregam para gravar:

```js
save([put("bills", conta)], "Conta salva."); // inclui ou substitui um registro
save([del("bills", conta.id)]);              // exclui
```

Ao trocar o localStorage por outro serviço, a mudança começa em `armazenamento.js` e na função `applyChanges`, em `dados.js`.

## Ajuda

Para mudar uma explicação, edite só `ajuda-textos.js`. Ao criar uma caixa, um indicador ou uma janela, inclua o texto do “?” com o mesmo título: os testes avisam se faltar.

## Testes

Com o [Node](https://nodejs.org) instalado, na pasta do projeto:

```bash
node --test testes/*.test.js
```

Nunca coloque dados reais, senhas ou chaves no código: o repositório é público.
