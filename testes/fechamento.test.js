const {test}=require("node:test"),assert=require("node:assert/strict");
const {abrirApp}=require("./app.js");
// Mês antigo quitado hoje (28/12/2026). Valores inventados.
function janeiro(){
  const app=abrirApp();
  app.run(`S.accounts[0].opening=10000;S.cards[0].dueDay=25;
  criar({kind:"income",incomeAccount:"wallet",amount:"500,00",date:"2026-01-05",description:"Salário"});
  criar({amount:"400,00",date:"2026-01-20",due:"2026-01-20",description:"Aluguel"});
  criar({amount:"250,00",date:"2026-01-10",mode:"credit",card:"c1",description:"Mercado"});
  // Troca as janelas por uma resposta pronta e guarda o que foi mostrado.
  var html="",resposta={};modal=(t,h,enviar)=>{html=h;enviar(resposta)};
  var pagar=w=>{resposta={account:"wallet",person:"p1",date:"2026-12-28",method:"Pix",note:"",when:w,amount:"250,00"};
    payExpense(S.transactions[1].id);payInvoice("c1","2026-01")}`);
  app.fecho=my=>{const c=JSON.parse(app.run(`JSON.stringify(monthClosing("${my}"))`));return [c.result,c.start,c.cashIn,c.cashOut,c.end]};
  return app;
}

test("mês negativo aparece no fechamento, com o caminho do dinheiro nas contas",()=>{
  const app=janeiro();
  assert.deepEqual(app.fecho("2026-01"),[-15000,10000,50000,0,60000]);
  app.run(`pagar("due")`);
  assert.deepEqual(app.fecho("2026-01"),[-15000,10000,50000,65000,-5000]);
  assert.match(app.run(`closingBox("2026-01")`),/Mês negativo: faltam R\$\s50,00 nas contas\.[\s\S]*gastos passaram as receitas em R\$\s150,00\. Do mês anterior, sobraram R\$\s100,00/);
  assert.equal(app.run(`paidLater("2026-01").length`),0);
  // O saldo passa para o mês seguinte.
  assert.equal(app.fecho("2026-02")[1],-5000);
});

test("conta de mês anterior exige escolher quando foi paga; vencimento futuro não oferece a opção",()=>{
  const app=janeiro();
  app.run(`pagar("due")`);
  assert.match(app.run(`html`),/Escolha…/);
  assert.equal(app.run(`whenField(["2027-01-10"])`),"");
  assert.doesNotMatch(app.run(`whenField(["2026-12-10"])`),/Escolha…/);
});

test("quitação lançada com a data de hoje pode ser levada ao mês certo, sem mudar o saldo de hoje",()=>{
  const app=janeiro();app.run(`pagar("date")`);
  const saldo=app.run(`balance("wallet",today())`);
  assert.deepEqual(app.fecho("2026-01"),[-15000,10000,50000,0,60000]);
  assert.match(app.run(`closingBox("2026-01")`),/650,00 deste mês constam como pagos em outro mês/);
  // Só o aluguel, depois a fatura em uma data informada.
  app.run(`resposta={when:"due",date:"2026-01-31",pay0:"on"};fixPaymentDates("2026-01")`);
  assert.equal(app.run(`S.transactions[1].payment.date`),"2026-01-20");
  assert.equal(app.run(`S.invoicePayments[0].date`),"2026-12-28");
  app.run(`resposta={when:"date",date:"2026-01-30",pay0:"on"};fixPaymentDates("2026-01")`);
  assert.equal(app.run(`S.invoicePayments[0].date`),"2026-01-30");
  assert.deepEqual(app.fecho("2026-01"),[-15000,10000,50000,65000,-5000]);
  assert.equal(app.run(`balance("wallet",today())`),saldo);
  assert.equal(app.run(`validateState(S);paidLater("2026-01").length`),0);
});

test("a sobra anunciada já desconta o saldo negativo do mês anterior e o que falta pagar",()=>{
  const app=janeiro();app.run(`pagar("due");criar({kind:"income",incomeAccount:"wallet",amount:"300,00",date:"2026-02-05"})`);
  // −50 de janeiro + 300 = 250.
  assert.match(app.run(`closingBox("2026-02")`),/Mês positivo: sobram R\$\s250,00 nas contas\.[\s\S]*receitas passaram os gastos em R\$\s300,00\. Do mês anterior, faltavam R\$\s50,00/);
  app.run(`criar({amount:"270,00",date:"2026-02-10",due:"2026-02-10",paid:undefined})`);
  assert.match(app.run(`closingBox("2026-02")`),/Mês negativo: faltam R\$\s20,00 nas contas depois de pagar o que falta/);
});
