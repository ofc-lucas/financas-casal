"use strict";
/* Textos da ajuda. Para mudar uma explicação, edite só este arquivo.
   LESSONS: etapas da trilha, na ordem recomendada; "page" liga a etapa à tela do menu.
   Em "example", a primeira linha é a situação, a última é o resultado e as do meio são o que fazer.
   BOX_HELP, FORM_HELP e FIELD_HELP: textos dos botões "?" de caixas, janelas e campos, pelo título de cada um. */

const LESSONS = [
  {
    id: "start",
    title: "🌱 Ideias básicas",
    goal: "Entender as quatro ideias que explicam todos os números do programa.",
    steps: [
      "Gasto e pagamento são coisas diferentes. O gasto conta no mês da compra; o dinheiro só sai da conta quando você registra o pagamento.",
      "Conta financeira é onde existe dinheiro: banco, carteira ou poupança. Só ela tem saldo.",
      "Cartão de crédito não tem dinheiro, tem limite. Comprar no cartão não muda o saldo; pagar a fatura muda.",
      "Transferência entre contas de vocês não é gasto nem receita: o dinheiro só mudou de lugar.",
    ],
    tips: [
      "O mês escolhido no topo da página vale para quase todas as telas. Se um número parecer errado, confira primeiro o mês.",
      "O botão “?” ao lado do nome da tela explica aquela tela. Os “?” menores explicam uma caixa ou um campo.",
      "Tudo fica salvo só neste navegador. Para os dois verem os mesmos dados, use a etapa “Nuvem do casal”.",
    ],
    practice: "Use as setas ‹ e › no topo para ir ao mês anterior e voltar.",
    example: [
      "Você faz uma compra de R$ 200,00 no cartão no dia 10 e paga a fatura no dia 25.",
      "No dia 10, o gasto de R$ 200,00 já aparece no mês, mas o saldo da conta não muda.",
      "No dia 25, você registra o pagamento da fatura e o saldo diminui R$ 200,00.",
      "O gasto foi contado uma vez só: pagar a fatura não cria outro gasto.",
    ],
  },
  {
    id: "settings",
    page: "settings",
    title: "⚙️ Configurações",
    goal: "Deixar o programa pronto: pessoas, contas, cartões e categorias. Faça isto antes de lançar qualquer coisa.",
    steps: [
      "Em “Pessoas”, clique em “Editar”, troque “Pessoa 1” e “Pessoa 2” pelos nomes de vocês e escolha um avatar para cada um.",
      "Em “Contas financeiras”, cadastre cada banco ou carteira com o saldo inicial: quanto havia antes do primeiro lançamento que você vai registrar.",
      "Em “Cartões”, cadastre cada cartão com o dia de fechamento, o dia de vencimento e o limite. Esses dias estão no aplicativo do banco.",
      "Em “Categorias e orçamento”, ajuste as categorias e quanto pretendem gastar por mês em cada uma.",
    ],
    tips: [
      "Meio de pagamento (Pix, débito, dinheiro) é só uma etiqueta; não tem saldo.",
      "O programa não deixa excluir contas, cartões e categorias que já têm lançamentos. Assim, o histórico não se perde.",
    ],
    practice: "Cadastre uma conta com o saldo inicial e um cartão com os dias de fechamento e vencimento.",
    example: [
      "Sua conta tinha R$ 1.000,00 antes de cair o salário de R$ 3.000,00.",
      "Cadastre a conta com saldo inicial de R$ 1.000,00.",
      "Lance o salário como receita de R$ 3.000,00.",
      "O saldo fica em R$ 4.000,00. Se você colocasse R$ 4.000,00 no saldo inicial, o salário seria contado duas vezes.",
    ],
  },
  {
    id: "movements",
    page: "movements",
    title: "📋 Movimentações",
    goal: "Registrar tudo o que entra, sai ou muda de conta. É a tela mais usada no dia a dia.",
    steps: [
      "Clique em “＋ Movimentação”, no topo da página (no celular aparece só “＋”).",
      "Escolha o tipo: despesa (gasto), receita (dinheiro que entrou) ou transferência (entre contas de vocês).",
      "Preencha valor, data, pessoa e categoria. Em “Pagamento”, escolha conta financeira ou cartão de crédito.",
      "Se a despesa ainda não foi paga, desmarque “Já paga”. Ela ficará como “A vencer” até você clicar em “Pagar”.",
      "Em compra parcelada, informe o valor total e o número de parcelas. O programa divide e lança uma por mês.",
      "Para achar algo, use a busca e os filtros. Clique em “Data”, “Pessoa”, “Descrição” ou “Valor” na tabela para ordenar.",
    ],
    tips: [
      "Ao editar uma compra parcelada, você escolhe se a mudança vale para uma parcela, para as próximas ou para todas.",
      "Marque as caixinhas para pagar ou excluir vários itens de uma vez.",
      "Se um lançamento sumiu, veja se há filtros em uso ou se ele está em outro mês.",
      "“CSV” gera uma planilha que abre no Excel.",
    ],
    practice: "Registre a sua última compra e encontre-a pela busca.",
    example: [
      "Você comprou um tênis de R$ 300,00 em 3 vezes no cartão.",
      "Clique em “＋ Movimentação”, escolha despesa e digite 300,00, o valor total.",
      "Em “Pagamento”, escolha “Cartão de crédito” e informe 3 parcelas.",
      "O programa cria três lançamentos de R$ 100,00, um em cada mês.",
    ],
  },
  {
    id: "home",
    page: "home",
    title: "🏠 Página inicial",
    goal: "Ver quanto dinheiro vocês têm hoje, em que lugar está e como vão os investimentos.",
    steps: [
      "Clique em “＋ Lugar onde há dinheiro” e cadastre cada banco, o dinheiro guardado em espécie, os dólares e os investimentos, com o valor de hoje.",
      "Escolha o tipo certo. Conta do dia a dia recebe e paga. Os outros tipos guardam dinheiro e ficam fora da previsão e do fechamento do mês.",
      "Para guardar ou investir, use “Colocar”. Para usar esse dinheiro, use “Retirar”: ele volta para uma conta do dia a dia.",
      "Uma vez por mês, em “Acompanhar investimentos”, clique em “Rendeu ou perdeu” e informe o resultado de cada um.",
      "Para ver só o dinheiro de uma pessoa, clique no nome dela no alto da tela. “Juntos” volta a somar tudo.",
      "Tem dólares? Clique em “Atualizar cotação” para o valor em reais acompanhar o câmbio.",
    ],
    tips: [
      "Não sabe quanto rendeu? Escolha “Digitar o valor total que o banco mostra” e o programa calcula.",
      "Registre primeiro o que colocou ou retirou e só depois o rendimento. Assim o dinheiro novo não parece lucro.",
      "Rendimento aumenta o patrimônio, mas não conta como receita do mês.",
    ],
    practice: "Cadastre um lugar onde vocês guardam dinheiro e veja o total mudar.",
    example: [
      "Você tem R$ 1.000,00 em um investimento, coloca mais R$ 200,00 e, no fim do mês, o banco mostra R$ 1.210,00.",
      "Clique em “Colocar”, informe R$ 200,00 e a conta de onde o dinheiro saiu.",
      "Depois, clique em “Rendeu ou perdeu”, escolha “Digitar o valor total que o banco mostra” e informe 1.210,00.",
      "O programa registra R$ 10,00 de rendimento. Os R$ 200,00 aparecem como aplicados, não como lucro.",
    ],
  },
  {
    id: "dashboard",
    page: "dashboard",
    title: "📊 Dashboard",
    goal: "Ver em poucos segundos como está o mês.",
    steps: [
      "Confira o mês no topo da página.",
      "Escolha “Juntos” ou o nome de uma pessoa para ver os números do casal ou só os dela.",
      "Em “Fechamento do mês”, veja se o mês ficou positivo ou negativo.",
      "Olhe o aviso de contas vencidas, se aparecer, e resolva pelo botão “Pagar” ao lado de cada uma.",
      "Nos quatro números seguintes, compare quanto vocês gastaram, receberam e efetivamente pagaram, e quanto ainda falta pagar.",
      "Em “Contas financeiras”, veja quanto terá cada conta no fim do mês escolhido.",
      "Nos gráficos, compare os últimos seis meses e veja que categorias passaram do orçamento.",
    ],
    tips: [
      "O número de “Gastos” pode ser diferente do de “Saídas”: um conta as compras do mês e o outro, o dinheiro que saiu da conta.",
      "Uma conta que você já pagou aparece como vencida? Falta registrar o pagamento no programa.",
    ],
    practice: "Descubra quanto ainda falta pagar neste mês.",
    example: [
      "Em março, vocês começaram com R$ 500,00, receberam R$ 4.000,00, pagaram R$ 3.800,00 e ainda falta uma conta de R$ 300,00.",
      "Escolha março no topo e abra o Dashboard.",
      "Veja o caminho: saldo anterior 500,00, entrou 4.000,00, saiu 3.800,00 e falta pagar 300,00.",
      "O fechamento mostra “Mês positivo”, com R$ 400,00. Clique no nome de uma pessoa para ver só a parte dela.",
    ],
  },
  {
    id: "cards",
    page: "cards",
    title: "💳 Cartões e faturas",
    goal: "Acompanhar as compras no cartão e pagar as faturas.",
    steps: [
      "Lance cada compra em “＋ Movimentação”, escolhendo “Cartão de crédito”. Ela entra sozinha na fatura certa.",
      "Nesta tela, escolha o mês em que a fatura vence para ver o total, o que já foi pago e o que falta.",
      "Quando pagar o banco, clique em “Pagar fatura” e informe a conta usada. Só então o saldo da conta diminui.",
      "Se pagar só uma parte, troque o valor. O restante continua pendente.",
      "Em “Detalhar”, veja os pagamentos já feitos e desfaça algum, se tiver errado.",
    ],
    tips: [
      "Compra feita no dia do fechamento entra na próxima fatura.",
      "O limite disponível já desconta todas as parcelas futuras.",
      "Não lance o pagamento da fatura como uma nova despesa: as compras seriam contadas duas vezes.",
      "O programa não calcula juros nem multa. Se houver, lance como uma despesa separada.",
    ],
    practice: "Abra a fatura deste mês e confira se o total bate com o aplicativo do banco.",
    example: [
      "Seu cartão fecha no dia 15 e vence no dia 25.",
      "Uma compra em 14 de março entra na fatura que vence em 25 de março.",
      "Uma compra em 15 de março, dia do fechamento, entra na fatura que vence em 25 de abril.",
      "O mesmo cartão, com um dia de diferença, dá um mês a mais para pagar.",
    ],
  },
  {
    id: "receivables",
    page: "receivables",
    title: "🤝 Compras de outras pessoas",
    goal: "Controlar o que outras pessoas devem a vocês quando usam o cartão ou quando vocês pagam algo por elas.",
    steps: [
      "Clique em “＋ Compra para outra pessoa” e preencha a compra com o valor inteiro, o cartão usado e as parcelas.",
      "Escolha como dividir: igualmente, tudo para as outras pessoas ou digitando cada valor.",
      "Marque quem vai pagar. Se a pessoa não estiver na lista, escreva o nome e clique em “＋ Adicionar pessoa”.",
      "Para cobrar, clique em “Enviar cobrança”. A mensagem traz cada compra, a parcela, quantas faltam e o total. Envie pelo WhatsApp, copie ou gere um PDF com quadradinhos para a pessoa conferir.",
      "Quando ela pagar, clique em “Registrar recebimento”, marque os itens pagos e informe a data e a conta em que o dinheiro entrou.",
      "Para ver uma pessoa só, escolha o nome no alto da tela. Aparecem todas as parcelas e o que ela já pagou.",
    ],
    tips: [
      "A fatura mostra o valor inteiro, porque são vocês que pagam o banco. Nos gastos e no orçamento entra só a parte de vocês.",
      "Não lance o recebimento como receita: ele já aumenta o saldo da conta por aqui.",
      "A pessoa pode pagar só uma parte ou adiantar parcelas: marque os itens e ajuste o valor.",
      "A cobrança mostra só o que é daquela pessoa. A parte de vocês e a dos outros não aparece.",
      "Para dividir uma compra que já foi lançada, abra “Editar” e marque “Parte desta compra é de outra pessoa”.",
      "Cada parte vence junto com a fatura. Em compras fora do cartão, vence na data de vencimento da despesa.",
    ],
    practice:
      "Pense em alguém que usou o cartão de vocês e registre essa compra. Se não houver ninguém, só conheça a tela.",
    example: [
      "Um presente de R$ 400,00 foi comprado no seu cartão e dividido igualmente entre você e 3 irmãos.",
      "Lance a compra com o valor inteiro, escolha dividir igualmente e marque os 3 irmãos.",
      "Quando um deles pagar R$ 100,00, clique em “Registrar recebimento”.",
      "A fatura mostra R$ 400,00, seu gasto é de R$ 100,00 e ainda faltam R$ 200,00 dos outros dois.",
    ],
  },
  {
    id: "vouchers",
    page: "vouchers",
    title: "🍽️ Vales e benefícios",
    goal: "Acompanhar o saldo de VR, VA, Ticket, Flash e outros benefícios, sem misturar com o dinheiro das contas.",
    steps: [
      "Clique em “＋ Vale” e cadastre cada cartão com o dono e o saldo de hoje.",
      "Quando a empresa depositar, clique em “＋ Depósito”. Se você informou o depósito mensal no cadastro, o valor já vem preenchido.",
      "Quando usar, clique em “− Gasto”, informe o valor e quem usou.",
      "Para ver só um cartão, escolha-o no alto da tela. O mês do topo define o extrato exibido.",
    ],
    tips: [
      "O mesmo cartão tem saldos separados para refeição e alimentação? Cadastre um vale para cada saldo.",
      "Compra paga com vale não deve ser lançada em Movimentações: esse dinheiro não sai da conta de vocês.",
      "O saldo não bate com o aplicativo do cartão? Procure no extrato um gasto ou depósito que faltou.",
    ],
    practice: "Cadastre um vale e registre o último gasto feito com ele.",
    example: [
      "Seu VR recebe R$ 600,00 e você paga um almoço de R$ 30,00 com ele.",
      "Clique em “＋ Depósito” e registre 600,00.",
      "Clique em “− Gasto”, informe 30,00 e quem usou.",
      "O saldo do vale aumenta R$ 570,00 no total. O saldo do banco não muda.",
    ],
  },
  {
    id: "bills",
    page: "bills",
    title: "📅 Contas recorrentes",
    goal: "Cadastrar uma só vez o que se repete, como aluguel, internet e mensalidades.",
    steps: [
      "Clique em “＋ Conta recorrente” e informe nome, valor previsto, dia de vencimento e com que frequência ela se repete.",
      "Todo mês em que ela vence, a conta aparece em “Contas do período”.",
      "Quando pagar, clique em “Registrar” e informe o valor real, que pode ser diferente do previsto.",
      "Se a cobrança for no cartão, escolha “Cobrar no cartão”. Ela entrará na fatura.",
      "Quando a conta acabar, edite o cadastro e preencha o término.",
      "Em “Receitas do período”, cadastre salários e outras entradas que se repetem. Registre cada uma quando o dinheiro cair.",
    ],
    tips: [
      "Cadastrar a conta não é pagar. Sem “Registrar”, ela fica como vencida depois do dia.",
      "“Pausar” esconde todos os meses ainda não registrados, inclusive os vencidos. Para encerrar uma conta de vez, prefira o término.",
      "Excluir o cadastro não apaga os pagamentos já registrados.",
    ],
    practice: "Cadastre a conta de internet ou de celular.",
    example: [
      "A conta de luz está prevista em R$ 150,00, mas veio R$ 172,00.",
      "Em “Contas do período”, clique em “Registrar” ao lado da luz.",
      "Troque o valor para 172,00, informe a data do pagamento e salve.",
      "Este mês fica com R$ 172,00, e os próximos continuam previstos em R$ 150,00.",
    ],
  },
  {
    id: "calendar",
    page: "calendar",
    title: "📆 Calendário",
    goal: "Ver em que dias as contas vencem e quando o dinheiro entra ou sai.",
    steps: [
      "Escolha o mês no topo da página.",
      "Os botões dentro de um dia são contas a pagar. Os vermelhos estão vencidos. Clique para registrar o pagamento.",
      "Os valores coloridos são dinheiro que entrou (verde) ou saiu (vermelho) naquele dia.",
      "Abaixo do calendário, a agenda mostra as mesmas pendências em lista.",
    ],
    tips: ["Depois de paga, a conta sai da lista de pendências e o valor aparece no dia do pagamento."],
    practice: "Descubra qual é a próxima conta a vencer.",
    example: [
      "No dia 10 aparece um botão vermelho “Internet”, mas você já pagou.",
      "Clique no botão “Internet”.",
      "Informe a data em que pagou e salve.",
      "O botão some e o valor pago aparece em vermelho no dia do pagamento.",
    ],
  },
  {
    id: "budget",
    page: "budget",
    title: "🎯 Orçamento",
    goal: "Comparar o que vocês planejaram gastar com o que gastaram, por categoria.",
    steps: [
      "Clique em “Editar” em uma categoria e defina quanto pretendem gastar por mês.",
      "Acompanhe as barras durante o mês: verde até 80%, amarela perto do limite e vermelha quando passou.",
      "Em “Previsto × realizado”, veja quanto cada pessoa passou do que esperava gastar e em quê.",
      "Se uma categoria passar todo mês, combinem um valor mais realista ou onde economizar.",
    ],
    tips: [
      "O valor do orçamento vale para todos os meses. Ao mudá-lo, os meses anteriores também passam a ser comparados com o novo valor.",
      "Compras no cartão entram no mês da compra, mesmo com a fatura em aberto. Compras parceladas entram uma parcela por mês.",
    ],
    practice: "Defina o orçamento de Supermercado e veja quanto resta neste mês.",
    example: [
      "O orçamento de Lazer é R$ 600,00 e vocês já gastaram R$ 300,00.",
      "Abra esta tela e procure “Lazer”: a barra está em 50%, verde.",
      "Se gastarem mais R$ 200,00, ela passa de 80% e fica amarela.",
      "Restam R$ 100,00. Acima de R$ 600,00, a barra fica vermelha.",
    ],
  },
  {
    id: "goals",
    page: "goals",
    title: "🏆 Metas",
    goal: "Guardar dinheiro para um objetivo, como uma viagem ou uma reserva de emergência.",
    steps: [
      "Clique em “＋ Meta” e informe nome, valor-alvo e, se quiser, o prazo.",
      "Deixe a conta de reserva como está para o programa criar uma só para essa meta.",
      "Quando guardar dinheiro, clique em “Aportar”. Se precisar usar, clique em “Retirar”.",
      "Acompanhe a barra e o histórico da meta.",
    ],
    tips: [
      "Aporte é transferência, não gasto. O dinheiro continua sendo de vocês.",
      "O programa não movimenta o banco: faça a transferência de verdade também.",
      "Excluir a meta não apaga a conta de reserva nem o histórico.",
    ],
    practice: "Crie uma meta pequena e registre um aporte quando guardar o dinheiro.",
    example: [
      "Vocês querem juntar R$ 2.400,00 para uma viagem em 12 meses.",
      "Crie a meta “Viagem” com valor-alvo de R$ 2.400,00.",
      "Todo mês, clique em “Aportar” e informe R$ 200,00.",
      "Depois de 3 meses, a barra mostra 25%, com R$ 600,00 guardados. Nada disso conta como gasto.",
    ],
  },
  {
    id: "report",
    page: "report",
    title: "📄 Relatórios",
    goal: "Fechar o mês: conferir, imprimir ou salvar em PDF.",
    steps: [
      "Escolha o mês no topo da página.",
      "Confira os gastos por categoria e a lista do que entrou e saiu das contas.",
      "Clique em “Imprimir / PDF” e, na janela que abrir, escolha a impressora ou “Salvar como PDF”.",
      "Use “CSV” para abrir todos os lançamentos em uma planilha.",
    ],
    tips: [
      "Uma boa rotina é olhar o relatório juntos no começo do mês seguinte.",
      "O PDF e o CSV são para ler. Para guardar uma cópia que possa ser recuperada, use “Exportar JSON”, em Configurações.",
    ],
    practice: "Abra o relatório do mês passado e veja qual categoria teve o maior gasto.",
    example: [
      "Vocês querem conversar sobre os gastos do mês passado.",
      "Volte um mês no topo da página e abra Relatórios.",
      "Clique em “Imprimir / PDF” e escolha “Salvar como PDF”.",
      "Vocês ficam com um arquivo do mês. Se entraram R$ 4.000,00 e saíram R$ 4.500,00, o fluxo líquido é negativo em R$ 500,00.",
    ],
  },
  {
    id: "imports",
    page: "imports",
    title: "📥 Importar planilhas",
    goal: "Trazer gastos antigos ou muitos lançamentos de uma vez, sem mexer no que já existe.",
    steps: [
      "Em Configurações, exporte um backup antes de começar.",
      "Baixe o modelo e preencha a aba “Lançamentos”, ou use uma das duas planilhas que vocês já têm.",
      "Escolha o arquivo. O programa mostra os meses, os cartões, as pessoas e os totais encontrados.",
      "Confira até que mês tudo já está pago.",
      "Escolha se o que já foi pago deve mudar o saldo e veja como cada conta vai ficar.",
      "Diga quem é cada nome da planilha: gasto de vocês ou de outra pessoa.",
      "Filtre por “Para conferir” e decida linha por linha. Depois, clique em “Importar”.",
    ],
    tips: [
      "Para o saldo acompanhar a planilha, escolha lançar nas contas e informe o saldo de antes do primeiro mês.",
      "Para guardar só anos antigos, escolha histórico: aparece nos relatórios e não muda o saldo.",
      "O que já existe no programa vem desmarcado, para não duplicar.",
      "Comece por um ou dois meses. Se gostar do resultado, importe o resto.",
      "Errou? Clique em “Desfazer” na mesma tela.",
    ],
    practice: "Baixe o modelo, preencha duas linhas inventadas, importe e depois desfaça.",
    example: [
      "Vocês têm uma planilha com os gastos de 2024 e querem ver os relatórios daquele ano.",
      "Escolha o arquivo e o período de janeiro a dezembro de 2024.",
      "Em “O que já foi pago deve mudar o saldo?”, escolha “Não, guardar só como histórico”.",
      "Os gastos aparecem nos meses de 2024 e o saldo de hoje não muda.",
    ],
  },
  {
    id: "projection",
    page: "projection",
    title: "📈 Projeção anual",
    goal: "Ter uma ideia de como o ano deve terminar.",
    steps: [
      "Escolha qualquer mês do ano que quer ver.",
      "Os meses passados mostram o que foi registrado. Do mês atual em diante, são estimativas.",
      "Veja os meses com saldo negativo e planejem antes que eles cheguem.",
    ],
    tips: [
      "Gastos variáveis usam a média dos três meses anteriores ao atual. Com pouco histórico, a estimativa fica imprecisa.",
      "Cadastre os salários em Contas recorrentes: sem eles, as receitas também usam essa média.",
      "Ela soma parcelas, contas recorrentes e os projetos marcados para entrar na projeção.",
    ],
    practice: "Encontre o mês com o menor saldo projetado.",
    example: [
      "Você quer saber se janeiro vai apertar por causa do IPVA.",
      "Cadastre o IPVA em Contas recorrentes, com recorrência anual e início em janeiro.",
      "Cadastre o salário em “Receitas do período”, na mesma tela.",
      "Abra a Projeção anual em janeiro. Se o saldo aparecer negativo, comecem a guardar antes.",
    ],
  },
  {
    id: "assets",
    page: "assets",
    title: "🏦 Patrimônio",
    goal: "Listar o que vocês têm e o que devem, fora do dia a dia.",
    steps: [
      "Clique em “＋ Item”.",
      "Escolha “Ativo” para o que vocês têm (carro ou imóvel) ou “Passivo” para o que devem (financiamento, empréstimo).",
      "Informe o valor de hoje e a data em que consultou esse valor.",
      "De tempos em tempos, edite cada item para atualizar o valor.",
    ],
    tips: [
      "Dinheiro, dólares e investimentos ficam na Página inicial. Não repita aqui.",
      "Esta lista é separada dos saldos das contas. Mudar algo aqui não altera nenhum saldo.",
      "O programa não atualiza os valores sozinho.",
    ],
    practice: "Cadastre um bem e, se houver, uma dívida.",
    example: [
      "Vocês têm um carro de R$ 40.000,00 e ainda devem R$ 15.000,00 do financiamento.",
      "Cadastre o carro como ativo, com valor de R$ 40.000,00.",
      "Cadastre o financiamento como passivo, com valor de R$ 15.000,00.",
      "O patrimônio líquido é R$ 25.000,00: o que vocês têm menos o que devem.",
    ],
  },
  {
    id: "projects",
    page: "projects",
    title: "🚀 Projetos",
    goal: "Planejar algo grande, como uma reforma, com custo e etapas.",
    steps: [
      "Clique em “＋ Projeto” e informe nome, valor total, número de parcelas e início.",
      "Escreva as etapas, uma por linha. Depois, marque cada uma quando terminar.",
      "Marque “Incluir como estimativa” se quiser ver o custo na projeção anual.",
      "Quando gastar de verdade, lance a despesa em Movimentações.",
    ],
    tips: [
      "Projeto é só um plano: não gera despesa nem muda o saldo.",
      "Ao lançar os gastos reais, desmarque a estimativa para não contar o valor duas vezes na projeção.",
    ],
    practice: "Crie um projeto com três etapas.",
    example: [
      "Vocês vão reformar o quarto por R$ 5.000,00, em 5 parcelas.",
      "Crie o projeto com o valor total, 5 parcelas e as etapas “orçamento”, “compra” e “pintura”.",
      "Marque “Incluir como estimativa” para ver R$ 1.000,00 por mês na projeção anual.",
      "O saldo não muda. Ele só diminui quando você lançar e pagar as despesas de verdade.",
    ],
  },
  {
    id: "chat",
    page: "chat",
    title: "🤖 Assistente IA",
    goal: "Fazer perguntas sobre as finanças de vocês. É opcional: o resto do programa funciona sem ele.",
    steps: [
      "Você precisa de uma chave de acesso do Claude (Anthropic), do Google Gemini ou da OpenAI. O uso pode ser cobrado por eles.",
      "Para usar o Claude, crie uma conta em platform.claude.com, adicione créditos e crie uma chave. A assinatura do aplicativo Claude não serve como chave.",
      "Em Configurações, na caixa “Assistente IA”, escolha o provedor e cole a chave no campo “Chave da sessão”.",
      "Com o Claude, clique em “Ver modelos do Claude” e escolha um. Nos outros, digite o nome do modelo. Depois, salve.",
      "Volte a esta tela, escreva a pergunta e autorize o envio.",
    ],
    tips: [
      "Ao autorizar, resumos dos seus gastos, receitas, contas a pagar e metas são enviados a essa empresa. Se não quiser isso, não use esta tela.",
      "Defina um limite de gasto no site do provedor e nunca compartilhe a chave: quem tem a chave gasta os seus créditos.",
      "A chave some quando a página é fechada ou recarregada. Será preciso digitá-la de novo.",
      "A resposta pode estar errada. Confira os números nas outras telas.",
    ],
    practice: "Decidam juntos se querem usar o assistente. Se não quiserem, conclua esta etapa.",
    example: [
      "Você quer saber onde dá para economizar.",
      "Escreva: “Em que categorias gastamos mais este mês?”",
      "Leia o aviso e autorize o envio.",
      "A resposta usa os resumos do mês enviados. Confira os números no Dashboard antes de decidir algo.",
    ],
  },
  {
    id: "cloud",
    page: "settings",
    title: "☁️ Nuvem do casal",
    goal: "Ver os mesmos dados no computador e no celular, com acesso só para vocês dois.",
    steps: [
      "Exporte um JSON do aparelho que tem os dados certos.",
      "Nesse aparelho, em Configurações, na caixa “Nuvem do casal”, clique em “Entrar” e use o seu e-mail e senha.",
      "Na tela “A nuvem está vazia”, clique em “Enviar os dados deste navegador” ou importe o JSON.",
      "No outro aparelho, só entre com a outra conta. Os dados aparecem sozinhos.",
    ],
    tips: [
      "O botão no alto da tela mostra se está salvo na nuvem, enviando ou sem internet.",
      "Se a internet cair com o programa aberto, continue lançando: tudo é enviado quando ela voltar.",
      "Se os dois mudarem o mesmo lançamento, vale a última mudança que chegar.",
      "Só marque “aparelho de confiança” no seu celular ou computador. Ao sair, a cópia é apagada.",
    ],
    practice: "Lance uma despesa verdadeira em um aparelho e veja se ela aparece no outro.",
    example: [
      "Uma pessoa está no mercado, e a outra, em casa.",
      "A primeira lança a compra no celular.",
      "Em segundos, a compra aparece no computador da outra.",
      "Os dois veem o mesmo saldo, sem trocar arquivos.",
    ],
  },
  {
    id: "backup",
    page: "settings",
    title: "💾 Backup",
    goal: "Não perder nada se o navegador for limpo ou o computador der problema.",
    steps: [
      "Em Configurações, vá até “Backup e recuperação” e clique em “Exportar JSON”.",
      "Guarde uma cópia do arquivo fora deste computador, em um pendrive ou na sua nuvem pessoal.",
      "Para recuperar, clique em “Importar JSON” e escolha o arquivo.",
      "Se importou o arquivo errado, use “Recuperar pré-importação” logo em seguida.",
    ],
    tips: [
      "Importar um JSON substitui tudo o que está no programa. Para acrescentar lançamentos, use “Importar planilhas”.",
      "O arquivo não tem senha. Não o envie para outras pessoas nem o publique.",
      "Limpar os dados do navegador apaga tudo. Façam um backup por semana.",
    ],
    practice: "Exporte um JSON agora e guarde uma cópia em outro lugar.",
    example: [
      "O computador vai para o conserto.",
      "Clique em “Exportar JSON” e copie o arquivo para um pendrive.",
      "No outro computador, abra o programa e use “Importar JSON”.",
      "Tudo volta como estava. Atenção: importar substitui o que já existia nesse outro computador.",
    ],
  },
];

const BOX_HELP = {
  "Previsto × realizado":
    "Compara o que cada pessoa previa gastar no mês com o que gastou. O previsto pode vir da planilha, ser definido por vocês ou ser calculado pelas contas recorrentes e parcelas de compras anteriores.",
  "Receitas do período":
    "Salários e outras entradas que se repetem. Clique em “Registrar” quando o dinheiro cair: só então ele entra no saldo. Uma receita já lançada com o mesmo nome no mês também conta como registrada.",
  "Todas as receitas recorrentes": "Tudo o que está cadastrado, inclusive o que está pausado ou já terminou.",
  // Importar planilhas
  "Escolher planilha":
    "O modelo serve para qualquer lançamento novo e traz uma aba que explica o preenchimento. As planilhas que vocês já usam podem ser lidas direto, sem copiar nada.",
  "Conferir antes de importar":
    "Escolha os meses e até quando tudo já está pago. O programa compara os totais escritos na planilha com o que conseguiu ler e avisa se houver diferença.",
  "Cartões e pessoas da planilha":
    "Ligue cada nome da planilha a um cadastro daqui. Se ainda não existe, ele pode ser criado. O número entre parênteses é a quantidade de linhas.",
  "O que acontece com o saldo":
    "Compare o saldo de hoje com o de depois da importação. Se o valor final não for o esperado, ajuste antes de importar.",
  "Lançamentos marcados": "Quantas linhas serão acrescentadas se você importar agora.",
  "Despesas a importar": "Soma das despesas marcadas, incluindo o que é de outras pessoas.",
  "Receitas a importar": "Soma das entradas marcadas. Desmarque transferências entre vocês: elas não são receita.",
  "Linhas para conferir":
    "Linhas que podem duplicar ou distorcer os números: já existem, parecem reembolso ou são empréstimo. Vêm desmarcadas; marque só as que quiser.",
  "Linhas da planilha":
    "Marque o que deve entrar. Compare por mês e use “Para conferir” para ver só os casos com aviso. Nada é gravado até clicar em “Importar”.",
  "Importações feitas":
    "Cada importação pode ser desfeita inteira. Os lançamentos dela são excluídos; cartões e pessoas criados continuam cadastrados.",
  // Dashboard, calendário e relatórios
  "Todo o dinheiro de vocês hoje":
    "Soma das contas do dia a dia, do dinheiro guardado, dos investimentos e das moedas estrangeiras em reais. Não desconta o que falta pagar nem inclui bens da tela Patrimônio.",
  "Onde está o dinheiro":
    "Cada lugar com o valor de hoje. “Colocar” e “Retirar” movem dinheiro entre ele e uma conta do dia a dia, sem contar como gasto ou receita.",
  "Acompanhar investimentos":
    "“Você aplicou” é o valor inicial, mais o que colocou, menos o que retirou. O resultado é o valor atual menos o aplicado. A porcentagem do mês é aproximada: compara o resultado com o valor no começo do mês mais o que entrou nele.",
  "Saldo em conta hoje":
    "Dinheiro que há hoje nas contas do dia a dia, somando todas. Dinheiro guardado, metas, investimentos e moedas ficam de fora. O número só bate com o banco se tudo estiver lançado aqui.",
  "Falta pagar até":
    "Tudo o que ainda não foi pago e vence até esta data: contas, despesas e faturas, incluindo as atrasadas. Para ver mais adiante, avance o mês no topo da página.",
  "Previsto sobrar após pagar tudo":
    "Saldo de hoje menos o que falta pagar. Conta só com o dinheiro que já existe. Compras e receitas ainda não lançadas não entram. Negativo quer dizer que o saldo de hoje não basta.",
  "Vencidas de meses anteriores":
    "Contas e faturas de meses passados sem pagamento registrado. Se você já pagou, clique em “Pagar” e informe a data em que pagou.",
  "Gastos por competência":
    "Soma das despesas com data neste mês, pagas ou não. Compras no cartão contam no mês da compra; as parceladas, uma parcela por mês. Em compras divididas, entra só a parte de vocês.",
  "Receitas do mês": "Soma das receitas com data neste mês. Transferências entre contas de vocês não entram.",
  "Fechamento do mês":
    "O valor grande é o que fica nas contas no fim do mês: saldo anterior, mais o que entrou, menos o que saiu e o que ainda falta pagar deste mês. O que foi guardado ou investido também é descontado. Na visão de uma pessoa, “Transferido” inclui o que foi para a conta da outra. Cada pagamento conta no mês em que foi feito. A frase abaixo compara só as receitas e os gastos do mês, sem o saldo anterior.",
  "Saídas efetivas do mês":
    "Dinheiro que saiu das contas neste mês, pela data em que cada pagamento foi feito. Inclui faturas pagas. Se você quitou uma conta antiga com a data de hoje, ela aparece no mês de hoje.",
  "Ainda a pagar no período": "Contas, despesas e faturas que vencem neste mês e ainda não foram pagas.",
  "Contas financeiras — saldo no fim do período":
    "Saldo de cada conta do dia a dia, ou reserva de meta, no último dia do mês escolhido: saldo inicial, mais o que entrou, menos o que saiu, contando os lançamentos já registrados até lá. Contas ainda não pagas não são descontadas.",
  "Obrigações do período": "O que vence neste mês e ainda falta pagar. Use o botão ao lado para registrar o pagamento.",
  "Gastos e receitas — últimos seis meses":
    "Compara, mês a mês, o que vocês gastaram com o que receberam. O número embaixo é o mês.",
  "Gastos por categoria e orçamento":
    "Para cada categoria, compara o gasto do mês com o limite planejado. Categorias sem gasto e sem orçamento não aparecem.",
  "Gastos por categoria, comparados aos do casal":
    "Para cada categoria, o gasto desta pessoa ao lado do gasto dos dois juntos no mês. O orçamento não aparece aqui porque é do casal.",
  "Fluxo de caixa por pessoa": "Quanto entrou e saiu das contas em nome de cada pessoa neste mês.",
  "Calendário do mês":
    "Cada quadro é um dia. Os botões são contas a pagar (vermelho: vencida). Os valores são dinheiro que entrou (verde) ou saiu (vermelho).",
  "Agenda de vencimentos": "As pendências do mês em lista, por ordem de vencimento.",
  "Entradas de caixa":
    "Dinheiro que entrou nas contas neste mês, incluindo o que outras pessoas pagaram a vocês. Transferências não entram.",
  "Saídas de caixa": "Dinheiro que saiu das contas neste mês, incluindo pagamentos de fatura.",
  "Fluxo líquido": "Entradas menos saídas. Negativo quer dizer que saiu mais do que entrou.",
  "Competência por categoria":
    "Gasto e orçamento de cada categoria neste mês. Utilização acima de 100% passou do limite.",
  "Fluxo efetivo — inclui pagamentos de fatura sem duplicar compras":
    "Lista de tudo o que entrou e saiu das contas no mês. Compras no cartão aparecem só como pagamento da fatura.",
  "Pendências do período": "O que vence neste mês e ainda não foi pago.",
  // Movimentações
  Resultados: "Quantos lançamentos atendem aos filtros escolhidos.",
  "Despesas filtradas":
    "Soma das despesas que aparecem com os filtros atuais, pagas ou não. Usa o valor inteiro, mesmo nas compras divididas com outras pessoas.",
  "Despesas liquidadas":
    "Parte das despesas filtradas que já foi paga. As do cartão contam quando a fatura está toda paga.",
  "Receitas filtradas": "Soma das receitas que aparecem com os filtros atuais.",
  // Cartões e contas recorrentes
  "Fatura do cartão":
    "Fatura que vence no mês escolhido. “Saldo da fatura” é o que falta pagar. “Disponível” é o limite menos tudo o que falta pagar, incluindo parcelas futuras.",
  "Próximas seis faturas — a partir do período selecionado":
    "Quanto falta pagar em cada fatura dos próximos meses, com o que já foi lançado.",
  "Compras do cartão": "Compras que fazem parte da fatura do mês escolhido.",
  "Contas do período":
    "Contas que vencem neste mês. Clique em “Registrar” quando pagar. “Desfazer ocorrência” remove o registro deste mês, sem apagar o cadastro.",
  "Todas as contas cadastradas":
    "Todos os cadastros. “Pausar” esconde a conta sem apagá-la. “Excluir” remove o cadastro, mas mantém os pagamentos já registrados.",
  // Vales
  "Vales e benefícios": "Cartões que a empresa carrega para refeição, alimentação ou outros usos.",
  "Saldo nos vales hoje":
    "Soma dos vales exibidos, com o que foi registrado até hoje. Não entra no total da página inicial, porque só pode ser usado em lugares que aceitam o vale.",
  "Depositado no mês": "Depósitos registrados no mês escolhido no topo, nos vales exibidos.",
  "Gasto no mês com vales": "O que foi gasto com os vales exibidos no mês escolhido. Não entra no orçamento.",
  "Cartão de vale":
    "O valor grande é o saldo de hoje. Use “− Gasto” a cada compra e “＋ Depósito” quando o benefício cair. “Excluir” apaga o vale e tudo o que foi registrado nele.",
  "Extrato dos vales": "Depósitos e gastos do mês escolhido, do mais novo para o mais antigo.",
  // A receber
  "Total a receber": "Tudo o que outras pessoas ainda devem a vocês, incluindo parcelas futuras.",
  "A receber no mês": "O que vence no mês escolhido e ainda não foi pago a vocês.",
  "Recebimentos atrasados": "O que já venceu, em qualquer mês, e ainda não foi pago a vocês.",
  "Recebido no mês":
    "O que outras pessoas pagaram a vocês no mês escolhido. Entra no saldo da conta, mas não conta como receita.",
  "Pessoa que deve":
    "O valor grande é tudo o que falta receber desta pessoa. A lista mostra cada compra, quantas parcelas já foram pagas e quantas faltam. “Ver detalhes” abre todas as parcelas, os pagamentos e a edição do cadastro.",
  "A receber de outras pessoas": "Resumo do que devem a vocês por compras feitas no seu cartão ou pagas por vocês.",
  // Orçamento e projeção
  Orçamento: "Soma do limite mensal de todas as categorias.",
  Disponível: "Orçamento total menos os gastos do mês. Negativo quer dizer que o total planejado foi ultrapassado.",
  "Orçamento por categoria":
    "Barra verde: até 80% do limite. Amarela: acima de 80%, ou gasto sem orçamento definido. Vermelha: passou do limite.",
  Comparativo: "Os mesmos valores em gráfico: gasto do mês ao lado do orçamento de cada categoria.",
  "Gastos registrados no ano": "Soma das despesas já lançadas com data neste ano, incluindo parcelas futuras.",
  "Gastos projetados": "O que já foi registrado nos meses passados mais a estimativa do mês atual em diante.",
  "Receitas projetadas":
    "Receitas dos meses passados mais a estimativa, que usa as receitas recorrentes. Sem nenhuma cadastrada, usa a média dos três meses anteriores.",
  "Saldo projetado": "Receitas projetadas menos gastos projetados no ano. É uma estimativa, não o saldo das contas.",
  "Projeção anual": "Gastos e receitas de cada mês do ano. Do mês atual em diante, são estimativas.",
  "Detalhamento — mesma fonte do gráfico":
    "De onde vem cada estimativa. Projetado é a soma de fixos e parcelas, contas recorrentes ainda não registradas, gastos variáveis estimados e projetos.",
  // Metas, patrimônio e projetos
  Meta: "Quanto já foi guardado e quanto falta. “Aportar” e “Retirar” movem dinheiro entre a conta de reserva e outra conta. “Desfazer” apaga aquela transferência.",
  "Ativos cadastrados": "Soma do que vocês têm e cadastraram nesta tela.",
  "Passivos cadastrados": "Soma das dívidas cadastradas nesta tela.",
  "Patrimônio líquido cadastrado": "O que vocês têm menos o que devem, só com os itens desta tela.",
  Inventário: "Lista dos bens e dívidas. “Referência” é a data em que o valor foi consultado.",
  Projeto: "Plano com custo e etapas. Marque cada etapa quando terminar. O projeto não altera o saldo das contas.",
  // Configurações e assistente
  Pessoas: "Quem usa o programa ou aparece nos lançamentos. Mudar o nome atualiza também os lançamentos antigos.",
  "Contas financeiras": "Lugares onde existe dinheiro: banco, carteira, poupança. Cartão de crédito não entra aqui.",
  Cartões: "Cartões de crédito. Os dias de fechamento e vencimento definem em qual fatura cada compra entra.",
  "Meios de pagamento": "Etiquetas para lembrar como foi pago, como Pix ou boleto. Não têm saldo.",
  "Categorias e orçamento": "Grupos de gastos e o limite mensal de cada um.",
  "Assistente IA": "Só é necessário para usar o Assistente IA. Quem não vai usar pode deixar esta caixa em branco.",
  "Nuvem do casal":
    "Guarda os dados na internet, com login, para vocês dois verem a mesma coisa. Só as contas liberadas no Firebase têm acesso. Os dados antigos deste navegador não são apagados.",
  "Entre para ver os dados":
    "Este aparelho já usou a nuvem. Entre de novo ou volte aos dados que estavam só neste navegador.",
  "A nuvem está vazia":
    "Aparece só na primeira vez. O que você enviar aqui será a base dos dois. O que está neste navegador continua guardado nele.",
  "Os dados estão sendo trocados": "Alguém importou um backup ou apagou a base. Espere terminar para continuar.",
  "Conta sem permissão": "Só as contas incluídas na lista “membros”, no painel do Firebase, veem os dados.",
  "Atualize o programa": "Os aparelhos precisam usar a mesma versão. Recarregar a página costuma resolver.",
  "Não foi possível abrir a nuvem": "Quase sempre é falta de internet. Nada foi apagado.",
  "Abrindo a nuvem": "A primeira vez baixa tudo e demora mais. Depois, só as novidades.",
  "Enviando para a nuvem": "Os dados são enviados e depois relidos para conferir se chegou tudo.",
  "Backup e recuperação":
    "Exportar JSON guarda uma cópia de tudo. Importar JSON substitui tudo pelo arquivo. CSV é só para abrir em planilha. “Apagar dados” zera esta base: exporte antes.",
  "Assistente financeiro":
    "Escreva a pergunta e clique em “Enviar”. O programa pede autorização antes de mandar resumos dos seus dados à empresa escolhida.",
};

/* Pelo título da janela. Também vale quando o título continua com um nome: "Pagar fatura Nubank". */
const FORM_HELP = {
  "Novo vale": "Cadastre um cartão de benefício com o saldo de hoje. Ele fica separado das contas de vocês.",
  "Editar vale": "Mudar o saldo antes dos lançamentos muda também o saldo de hoje.",
  "Depósito no vale": "Registre o valor que a empresa carregou. Não conta como receita.",
  "Gasto com vale": "Registre o valor da compra e quem usou. Não conta como gasto do orçamento.",
  "Nova receita recorrente":
    "Cadastre uma vez e ela entra na previsão de todos os meses. Para um valor a receber em parcelas, preencha o término. Isto não coloca dinheiro na conta.",
  "Editar receita recorrente": "As mudanças valem para os meses ainda não registrados. O que já foi recebido não muda.",
  "Registrar receita": "Confirme o valor e a data em que o dinheiro caiu. O saldo da conta aumenta nessa data.",
  "Definir previsto":
    "Digite quanto cada pessoa pretende gastar neste mês. Vazio, o programa soma as contas recorrentes e as parcelas já assumidas.",
  "Nova movimentação":
    "Comece pelo tipo: os campos mudam conforme a escolha. Despesa é um gasto, receita é dinheiro que entrou e transferência é dinheiro que mudou de conta. Deixe “Já paga” marcada só se o dinheiro já saiu da conta.",
  "Editar movimentação":
    "Corrija o que precisar e salve. O tipo não pode ser trocado: se estiver errado, exclua e lance de novo. Desmarcar “Já paga” remove o pagamento.",
  "Editar parcelamento":
    "Escolha até onde vai a mudança. Na próxima janela, só o que você alterar será levado às outras parcelas. O pagamento vale sempre só para a parcela aberta.",
  "Excluir parcelamento":
    "Escolha quais parcelas apagar. Pagamentos dessas parcelas também somem, e o saldo da conta muda.",
  "Registrar pagamento":
    "Confirme de qual conta saiu o dinheiro e em que data. O saldo dessa conta diminui a partir dessa data.",
  "Pagamento em lote":
    "Paga de uma vez todas as despesas selecionadas, com a mesma conta, data e pessoa. Cada uma mantém o seu valor.",
  "Corrigir datas de pagamento":
    "Use quando a conta foi paga no mês certo, mas registrada aqui com outra data. Muda só a data: valor, conta e pessoa continuam iguais.",
  "Pagar fatura":
    "O valor já vem com o total que falta. Para pagar só uma parte, digite um valor menor; o restante continua pendente.",
  Fatura: "Resumo da fatura e pagamentos já feitos. “Desfazer” remove um pagamento registrado por engano.",
  "Nova conta recorrente":
    "Cadastre uma vez e a conta aparecerá em cada mês em que vencer. Isto não registra pagamento: ao pagar, use o botão “Registrar”.",
  "Editar conta recorrente":
    "As mudanças valem para os meses ainda não registrados, inclusive os vencidos. O que já foi registrado não muda.",
  "Registrar ocorrência":
    "Registra a conta deste mês. Informe o valor que veio de verdade e se foi pago com uma conta ou cobrado no cartão.",
  "Nova meta": "Dê um nome e um valor-alvo. Se não escolher uma conta, o programa cria uma reserva só para esta meta.",
  "Editar meta": "Altere nome, valor-alvo, prazo ou conta. O dinheiro já guardado não muda.",
  "Aportar na meta": "Move dinheiro de uma conta para a reserva da meta. Não conta como gasto.",
  "Retirar da meta": "Move dinheiro da reserva da meta para outra conta. Não conta como receita.",
  "Novo item":
    "Ativo é o que vocês têm, como carro ou imóvel. Passivo é o que devem, como um financiamento. Isto não altera o saldo das contas.",
  "Editar patrimônio": "Atualize o valor e a data em que você o consultou.",
  "Novo projeto": "Descreva o plano, o custo total e as etapas. Isto não cria despesas nem muda saldos.",
  "Editar projeto": "Ajuste o plano. Etapas mantidas com o mesmo nome continuam marcadas como concluídas.",
  "Nova pessoa":
    "Cadastre alguém da casa que gasta, recebe ou é responsável por contas. Quem só deve dinheiro a vocês é cadastrado em “Compras de outras pessoas”.",
  "Entrar na nuvem": "Use uma das contas criadas no Firebase. A senha é a deste programa, não a do seu e-mail.",
  "Editar pessoa": "O novo nome e o avatar aparecerão também nos lançamentos antigos.",
  "Cadastrar quem deve":
    "Cadastre quem usa o cartão de vocês ou deve dinheiro a vocês. O avatar ajuda a achar a pessoa na lista.",
  "Editar quem deve": "O novo nome e o avatar aparecerão também nas compras e nos recebimentos antigos.",
  "Registrar recebimento":
    "Marque os itens que a pessoa está pagando: o valor é somado para você. Se ela pagou menos ou mais, corrija o valor. Não lance também como receita.",
  "Enviar cobrança":
    "Escolha até que mês cobrar e confira a mensagem. Ela lista só as compras desta pessoa. A pessoa pode responder com os números dos itens que está pagando.",
  "Nova conta":
    "Cadastre um banco, dinheiro guardado, investimento ou moeda estrangeira. Para cartão de crédito, use a caixa “Cartões”, em Configurações.",
  "Colocar dinheiro":
    "Move dinheiro de uma conta do dia a dia para este lugar. Não conta como gasto. Em moeda estrangeira, informe quanto pagou em reais e quanto comprou.",
  "Retirar dinheiro": "Move dinheiro deste lugar para uma conta do dia a dia. Não conta como receita.",
  "Rendimento do mês":
    "Quanto o investimento rendeu ou perdeu no mês. Se preferir, digite o valor total que o banco mostra e o programa calcula a diferença.",
  "Atualizar cotação": "Informe a cotação de hoje para corrigir o valor em reais. O saldo das contas não muda.",
  "Editar conta": "Mudar o saldo inicial altera o saldo da conta em todos os meses.",
  "Novo cartão":
    "Procure no aplicativo do banco o dia em que a fatura fecha e o dia em que vence. São eles que definem a fatura de cada compra.",
  "Editar cartão": "Novos dias valem para as próximas compras. As já lançadas continuam na fatura em que estão.",
  "Nova categoria": "Crie um grupo de gastos e o limite mensal. Use zero se não quiser definir um limite.",
  "Editar categoria": "O limite vale para todos os meses, inclusive os anteriores.",
  "Meios de pagamento": "Escreva um por linha. Apagar um meio não altera os lançamentos antigos.",
};

/* Só para campos que costumam gerar dúvida. */
const FIELD_HELP = {
  "Depósito mensal — opcional":
    "Quanto a empresa costuma depositar. Só preenche o valor para você: cada depósito ainda precisa ser registrado.",
  Tipo: "Conta do dia a dia recebe salário e paga contas. Os outros tipos guardam dinheiro: entram no total da página inicial, mas não no saldo para pagar contas.",
  "Data / competência":
    "Data da compra ou do recebimento. O gasto conta no mês desta data, mesmo que seja pago depois. Em receitas e transferências, é o dia em que o dinheiro se move.",
  Pagamento: "Conta financeira: Pix, débito, dinheiro ou boleto. Cartão de crédito: a compra vai para a fatura.",
  "Conta financeira": "De qual conta saiu, ou vai sair, o dinheiro.",
  "Vencimento — despesas sem cartão":
    "Último dia para pagar. Se passar dele sem pagamento, a despesa aparece como vencida.",
  "Número de parcelas": "Use 1 para compra à vista. Acima disso, o valor informado é o total da compra.",
  "Primeira parcela — mês opcional":
    "Deixe em branco para o programa calcular. No cartão, é o mês da fatura da primeira parcela; sem cartão, o mês da primeira cobrança.",
  "Como dividir":
    "Igualmente: numa compra para 3 pessoas marcadas, o valor é dividido por 4, contando vocês como uma parte. “Tudo é das pessoas marcadas”: nada fica como gasto de vocês.",
  "Ou use outro emoji":
    "Cole ou digite um emoji. No Windows, aperte a tecla Windows e o ponto (.) para abrir a lista. No celular, use o teclado de emojis.",
  "Sua chave Pix — opcional":
    "Aparece na mensagem para a pessoa saber para onde mandar o dinheiro. Fica guardada neste programa e no backup para a próxima vez.",
  "Já está tudo pago até":
    "Até este mês, tudo entra como já pago ou recebido. Do mês seguinte em diante, as despesas entram como contas a pagar.",
  "O que já foi pago deve mudar o saldo?":
    "Sim: o saldo passa a contar as entradas e saídas dos meses importados. Não: só os gastos e relatórios mudam.",
  "Saldo da conta antes do primeiro mês":
    "Quanto havia na conta antes do primeiro mês importado. Soma no saldo inicial da conta e não conta como receita. Se a conta já tem movimento no programa, vem zerado para não contar duas vezes.",
  "Não importar linhas com estas palavras":
    "Separe com ponto e vírgula. Útil para transferências entre vocês, que apareceriam como receita e despesa.",
  "Quando foi pago":
    "O dinheiro sai do saldo nesta data. Ao registrar contas antigas, escolha o vencimento para a saída ficar no mês certo.",
  "Data efetiva": "Dia em que o dinheiro saiu da conta, mesmo que seja diferente do vencimento.",
  "Valor previsto (R$)": "Quanto a conta costuma custar. Ao registrar cada mês, você informa o valor real.",
  Recorrência: "De quanto em quanto tempo a conta se repete, a partir do mês de início.",
  "Quantidade de ocorrências — opcional":
    "Quantas vezes a conta vai se repetir. O término é calculado para você. Deixe em branco se não tem fim.",
  "Término inclusivo — opcional": "Último mês em que a conta existe. Deixe em branco se não tem fim.",
  Forma:
    "Conta financeira: o dinheiro sai agora. Cartão: a cobrança entra na fatura e o dinheiro sai quando ela for paga.",
  "Conta exclusiva da reserva":
    "Conta que guarda só o dinheiro desta meta. Todo o saldo dela conta para a meta, por isso não use a conta do dia a dia.",
  "Valor-alvo (R$)": "Quanto vocês querem juntar no total.",
  Referência: "Data em que você consultou este valor.",
  "Saldo inicial (R$)":
    "Quanto havia na conta antes do primeiro lançamento registrado. Não some receitas que você também vai lançar.",
  "Sinal do saldo inicial": "Escolha “Negativo” se a conta começou no cheque especial.",
  "Fecha dia": "Dia em que a fatura fecha. Compras feitas nesse dia já vão para a próxima fatura.",
  "Vence dia": "Dia de pagar a fatura.",
  "Limite (R$)": "Limite total do cartão, não o que está disponível hoje.",
  "Orçamento mensal (R$)": "Quanto pretendem gastar por mês nesta categoria. Use 0,00 para não definir limite.",
  "Modelo — informe um disponível na sua conta":
    "Nome do modelo de IA, como aparece no site do provedor. No Claude, use o botão “Ver modelos do Claude” para escolher em uma lista.",
  "Backend próprio opcional — URL HTTPS": "Para quem tem um servidor próprio. Se não sabe o que é, deixe em branco.",
  "Chave da sessão — não persistida":
    "Chave de acesso criada no site do provedor. Não é guardada: some ao fechar ou recarregar a página.",
};
