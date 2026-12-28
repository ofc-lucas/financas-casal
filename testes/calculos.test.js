/* node --test testes/calculos.test.js — "hoje" é 28/12/2026 (veja app.js). */
const {test}=require("node:test"),assert=require("node:assert/strict");
const {abrirApp}=require("./app.js");
const igual=(run,codigo,esperado)=>assert.deepEqual(JSON.parse(run(`JSON.stringify(${codigo})`)),esperado);
const conta=(o="")=>`S.bills.push({id:"b",name:"Luz",amount:1000,dueDay:5,recurrence:"monthly",start:"2026-10",end:"",count:null,cat:S.categories[0].id,person:"p1",active:true,${o}});`;
test("valores digitados",()=>{
  const {run}=abrirApp();
  for(const [t,c] of [["1.250",125000],["1.250,50",125050],["1250,5",125050],["1250.50",125050],["R$ 10,00",1000],["1.234.567,89",123456789],["0,1",10],["12.50",1250]])assert.equal(run(`cents(${JSON.stringify(t)})`),c,t);
  for(const t of ["1.25,00","0.125","-5","","1,234.56","abc"])assert.throws(()=>run(`cents(${JSON.stringify(t)})`),/Valor inválido/,t);
});
test("vencidas de meses anteriores: despesa, conta recorrente e fatura",()=>{
  const {run}=abrirApp();
  run(conta()+`criar({date:"2026-11-03",due:"2026-11-03"});criar({mode:"credit",card:"c1",date:"2026-10-10"});pagarFatura("2026-10",4000);
  S.transactions.push({id:"p",kind:"expense",amount:1000,date:"2026-10-05",person:"p1",cat:S.categories[0].id,account:"wallet",billId:"b",billMY:"2026-10",payment:{date:"2026-10-05",account:"wallet",person:"p1"}})`);
  igual(run,`overdueBefore("2026-12").map(o=>[o.due,o.amount])`,[["2026-10-25",6000],["2026-11-03",10000],["2026-11-05",1000]]);
  igual(run,`obligations("2026-12").map(o=>[o.due,o.status])`,[["2026-12-05","overdue"]]);
  igual(run,`overdueBefore("2027-03").length`,4);
});
test("pendências respeitam trimestral, quantidade, única e pausada",()=>{
  for(const [o,n] of [[`recurrence:"quarterly",start:"2026-01"`,4],[`count:2`,2],[`recurrence:"once"`,1],[`active:false`,0],[`end:"2026-11"`,2]]){
    const {run}=abrirApp();run(conta(o));igual(run,`obligationsBetween("2026-01","2026-12").length`,n);
  }
});
test("projeção não depende do mês aberto",()=>{
  const {run}=abrirApp();run(conta(`start:"2027-01"`)+`criar({date:"2026-11-10",amount:"300,00"})`);
  const total=m=>run(`ui.month="${m}";sum(annualProjection(2027),r=>r.projected)`);
  assert.equal(total("2027-01"),12*1000+12*10000);assert.equal(total("2027-12"),total("2027-01"));
  assert.equal(run(`annualProjection(2026)[10].projected`),30000);
});
test("resumo da IA ignora transferências",()=>{
  const {run}=abrirApp();run(`criar({kind:"transfer",from:"wallet",to:"a2"});criar({kind:"income",incomeAccount:"wallet",amount:"70,00"})`);
  const t=run("aiContext()").replace(/\u00a0/g," ");
  assert.match(t,/Entradas efetivas: R\$ 70,00/);assert.match(t,/Saídas efetivas: -?R\$ 0,00/);assert.match(t,/Período: 12\/2026/);
});
test("mês vazio é ignorado; mm/aaaa é aceito",()=>{
  const {run}=abrirApp();
  assert.equal(run(`setMonth("");ui.month`),"2026-12");assert.equal(run(`setMonth("3/2027");ui.month`),"2027-03");assert.equal(run(`setMonth("13/2027");changeMonth(1);ui.month`),"2027-04");
});
test("status de receita futura e fatura vazia",()=>{
  const {run}=abrirApp();
  assert.equal(run(`status({kind:"income",date:"2027-01-05"})`),"pending");assert.equal(run(`status({kind:"income",date:"2026-12-28"})`),"paid");
  assert.equal(run(`invoiceStatus(invoice("c1","2030-01"))`),"empty");
});
test("conta pausada continua nos meses em que foi registrada",()=>{
  const {run}=abrirApp();run(conta(`active:false`)+`S.transactions.push({id:"p",kind:"expense",amount:1000,date:"2026-10-05",person:"p1",cat:S.categories[0].id,account:"wallet",billId:"b",billMY:"2026-10"})`);
  assert.match(run(`ui.month="2026-10";viewBills()`),/Pausada/);assert.match(run(`ui.month="2026-11";viewBills()`),/Nenhuma conta ativa/);
});
