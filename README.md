# financas-casal

App de controle financeiro para casal. Site estático: HTML, CSS e JavaScript puros, sem instalação.

**Para usar:** abra o `index.html` (a pasta inteira é necessária) ou o endereço do GitHub Pages.

## Onde fica cada coisa

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Estrutura da página e ordem de carregamento dos scripts |
| `css/estilo.css` | Aparência, celular, tema escuro e impressão |
| `js/formato.js` | Dinheiro em centavos, datas, meses e textos seguros |
| `js/dados.js` | Formato da base, gravação, validação, backup e migração |
| `js/calculos.js` | Faturas, saldos, pendências, parcelas e projeção |
| `js/interface.js` | Avisos, janelas, campos, tabelas e gráficos |
| `js/movimentacoes.js` | Tela e cadastro de movimentações |
| `js/contas.js` | Cartões, faturas e contas recorrentes |
| `js/planejamento.js` | Orçamento, projeção, metas, patrimônio e projetos |
| `js/resumos.js` | Dashboard, calendário, relatório e CSV |
| `js/configuracoes.js` | Configurações e cadastros |
| `js/assistente.js` | Assistente de IA |
| `js/app.js` | Menu, mês exibido e início do app |

## Testes

Com o [Node](https://nodejs.org) instalado, na pasta do projeto:

```bash
node --test testes/*.test.js
```

Nunca coloque dados reais, senhas ou chaves no código: o repositório é público.
