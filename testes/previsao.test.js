const {test}=require("node:test"),assert=require("node:assert/strict");
const {abrirApp}=require("./app.js");
// Hoje é 28/12/2026. Carteira começa com R$ 1.000,00.
const abrir=()=>{const app=abrirApp();app.run(`S.accounts[0].opening=100000`);app.ver=(my="2026-12")=>JSON.parse(app.run(`JSON.stringify(cashForecast("${my}"))`));return app};

test("sobra = saldo de hoje menos tudo o que falta pagar, com atrasadas e fatura",()=>{
  const app=abrir();
  app.run(`criar({amount:"200,00",paid:"on"});criar({amount:"50,00",paid:undefined,date:"2026-11-05",due:"2026-11-05"});criar({amount:"100,00",mode:"credit",card:"c1"});
  applyChanges([put("bills",{id:"b",name:"Luz",amount:3000,dueDay:30,start:"2026-12",recurrence:"monthly",active:true})])`);
  const f=app.ver();
  assert.deepEqual([f.balanceNow,f.toPay,f.left,f.end],[80000,18000,62000,"2026-12-31"]);
  // Avançar o mês inclui o que vence até lá; voltar não muda a conta de hoje.
  assert.equal(app.ver("2027-01").toPay,21000);
  assert.deepEqual(app.ver("2026-10"),f);
  // Pagar não muda a sobra: sai do saldo e do que falta pagar.
  app.run(`pagarFatura("2026-12",10000);S.invoicePayments[0].date="2026-12-28"`);
  assert.deepEqual([app.ver().balanceNow,app.ver().toPay,app.ver().left],[70000,8000,62000]);
});

test("dinheiro de meta fica separado, inclusive aporte agendado",()=>{
  const app=abrir();
  app.run(`applyChanges([put("goals",{id:"g",name:"M",target:1,deadline:"",account:"a2"}),
  ...[["t1","2026-12-20",30000],["t2","2026-12-30",10000]].map(([i,date,amount])=>put("transactions",{id:i,kind:"transfer",amount,date,person:"p1",from:"wallet",to:"a2"}))])`);
  const f=app.ver();
  assert.deepEqual([f.balanceNow,f.reserved,f.transfers,f.left],[70000,30000,-10000,60000]);
});

test("transferência agendada entre contas comuns não muda a sobra",()=>{
  const app=abrir();
  app.run(`applyChanges([put("transactions",{id:"t",kind:"transfer",amount:5000,date:"2026-12-30",person:"p1",from:"wallet",to:"a2"})])`);
  assert.deepEqual([app.ver().transfers,app.ver().left],[0,100000]);
});

test("o que ainda vai entrar aparece à parte, e pagamento com data futura é descontado",()=>{
  const app=abrir();
  app.run(`applyChanges([put("debtors",{id:"ana",name:"Ana"}),put("transactions",{id:"r",kind:"income",amount:50000,date:"2026-12-30",person:"p1",account:"wallet"})]);
  criar({amount:"80,00",mode:"credit",card:"c1",shared:"on",share_ana:"30,00"});criar({amount:"20,00",date:"2026-12-31",due:"2026-12-31",paid:"on"})`);
  const f=app.ver();
  assert.deepEqual([f.balanceNow,f.toPay,f.left,f.income,f.owed,f.expected],[100000,10000,90000,50000,3000,143000]);
});
