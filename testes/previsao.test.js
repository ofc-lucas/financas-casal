const {test}=require("node:test"),assert=require("node:assert/strict");
const {abrirApp}=require("./app.js");
// Valores inventados. Hoje é 28/12/2026.
const salario=o=>`put("incomes",${JSON.stringify({id:"r",name:"Salário",amount:300000,day:5,start:"2026-11",end:"",recurrence:"monthly",person:"p1",account:"wallet",active:true,...o})})`;
const json=(app,c)=>JSON.parse(app.run(`JSON.stringify(${c})`));

test("receita recorrente entra na previsão, e no saldo só depois de registrada",()=>{
  const app=abrirApp();app.run(`applyChanges([${salario()}])`);
  assert.deepEqual(json(app,`(({balanceNow,income})=>[balanceNow,income])(cashForecast("2027-01"))`),[0,600000]);
  app.run(`modal=(t,h,enviar)=>enviar({amount:"3.100,00",date:"2026-12-05",person:"p1",account:"wallet"});commit=c=>applyChanges(c);receiveIncome("r","2026-12")`);
  assert.deepEqual(json(app,`(({balanceNow,income})=>[balanceNow,income])(cashForecast("2027-01"))`),[310000,300000]);
  // Registrar duas vezes não duplica; excluir o lançamento devolve a pendência.
  app.run(`receiveIncome("r","2026-12")`);
  assert.equal(app.run(`S.transactions.length`),1);
  app.run(`validateState(S);applyChanges(deleteTransactions(S.transactions))`);
  assert.equal(app.run(`pendingIncomes("2026-12","2026-12").length`),1);
});

test("receita com o mesmo nome já lançada no mês não é contada de novo",()=>{
  const app=abrirApp();app.run(`applyChanges([${salario()}]);criar({kind:"income",incomeAccount:"wallet",amount:"2.900,00",date:"2026-12-07",description:"salario"})`);
  assert.deepEqual(json(app,`pendingIncomes("2026-12","2027-01").map(r=>r.my)`),["2027-01"]);
});

test("receita a receber em parcelas mostra o número e termina no fim",()=>{
  const app=abrirApp();app.run(`applyChanges([${salario({start:"2026-05",end:"2027-01"})}])`);
  assert.equal(app.run(`occurrenceLabel(S.incomes[0],"2026-12")`)," 8/9");
  assert.deepEqual(json(app,`pendingIncomes("2026-12","2027-06").map(r=>r.my)`),["2026-12","2027-01"]);
  assert.equal(app.run(`annualProjection(2027)[0].income+"|"+annualProjection(2027)[1].income`),"300000|0");
});

test("previsto automático soma recorrentes e parcelas; o definido vale mais",()=>{
  const app=abrirApp();
  app.run(`applyChanges([put("bills",{id:"b",name:"Luz",amount:10000,dueDay:10,start:"2026-12",recurrence:"monthly",cat:S.categories[0].id,person:"p1",active:true})]);
  criar({amount:"50,00",description:"Sofá",count:"3",date:"2026-11-10",due:"2026-11-10",mode:"credit",card:"c1"});criar({amount:"80,00",description:"Jantar"})`);
  const parcela=app.run(`S.transactions.find(t=>t.installN===2).amount`);
  assert.deepEqual(json(app,`monthPlan("2026-12")`),[{person:"p1",auto:true,planned:10000+parcela,actual:8000+parcela},{person:"p2",auto:false,planned:null,actual:0}]);
  // A luz veio mais cara e o jantar não estava previsto.
  app.run(`modal=(t,h,enviar)=>enviar(resposta);commit=c=>applyChanges(c);var resposta={amount:"130,00",date:"2026-12-10",person:"p1",mode:"direct",account:"wallet",method:"Pix"};payBill("b","2026-12")`);
  assert.deepEqual(json(app,`overPlan("2026-12").map(x=>[x.label,x.planned,x.actual])`),[["Jantar",0,8000],["Luz",10000,13000]]);
  app.run(`resposta={plan0:"500,00",plan1:""};editPlan("2026-12");validateState(S)`);
  assert.equal(app.run(`monthPlan("2026-12")[0].planned`),50000);
  app.run(`resposta={plan0:"",plan1:""};editPlan("2026-12")`);
  assert.equal(app.run(`S.plans.length`),0);
});

const aba=(nome,quadro)=>({name:nome,rows:[["ELO 01/01/2026",,,,"EMPRESA","DIA","PARCELA","VALOR"],["LOJA","PARCELA","VALOR",,"Vivo",5,"FIXO",-50],
  ["CAMISA",,-80,,"TOTAL GERAL:",,,-50],["TOTAL GERAL:",,-80],...quadro.map(([t,v])=>[,,,,,,,,,t,v])]});
test("salário escondido na fórmula vira receita, nos dois quadros usados",()=>{
  const app=abrirApp(),n=JSON.stringify([aba("MARÇO26",[["MÊS ANTERIOR + SALARIO:",3000],["SALDO CONTA:",2870]]),aba("FEVEREIRO26",[["SALDO CONTA:",1130],["FALTA/SOBRA:",1000]])]).replace(/\bnull\b/g,"undefined");
  app.run(`startImport("x",parseWorkbook(${n}))`);
  assert.deepEqual(json(app,`importing.rows.filter(r=>r.kind==="income").map(r=>[r.my,r.amount])`),[["2026-03",200000]]);
  assert.equal(app.run(`importing.checks.every(c=>c.got===c.expected)`),true);
  // Lançando nas contas, chega ao saldo da planilha.
  app.run(`importing.settle="cash"`);
  assert.equal(app.run(`importBalances(importChanges(importing,importPlan(importing)))[0].after`),287000);
  assert.match(app.run(`importMoney(importPlan(importing))`),/Bate com o saldo da planilha/);
});

test("coluna Previsto da planilha é importada e some ao desfazer",()=>{
  const app=abrirApp(),n=JSON.stringify([{name:"Contas",rows:[[,"Saldo em conta",,100,100],[,"MARÇO_2026",,300,340,,"ABRIL_2026",,50,60],[,"Dividas Fixas","Venc.","Previsto","Valor"],[,"Luz",5,100,140,,"Luz",5,50,60],[,"Água",6,200,200],[,"Gás",7,0,0]]}]).replace(/\bnull\b/g,"undefined");
  app.run(`startImport("x",parseWorkbook(${n}));applyChanges(importChanges(importing,importPlan(importing)));validateState(S)`);
  assert.deepEqual(json(app,`[monthPlan("2026-03")[0],overPlan("2026-03").map(x=>[x.label,x.planned,x.actual])]`),[{person:"p1",auto:false,planned:30000,actual:34000},[["Luz",10000,14000]]]);
  app.run(`undoImport(S.imports[0].id)`);
  assert.equal(app.run(`S.plans.length+S.transactions.length+S.accounts[0].opening`),0);
});
