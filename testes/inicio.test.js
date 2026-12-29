const {test}=require("node:test"),assert=require("node:assert/strict");
const {abrirApp}=require("./app.js");
// Valores inventados. Hoje é 28/12/2026.
function casa(){
  const app=abrirApp();
  app.run(`S.accounts[0].opening=100000;applyChanges([put("accounts",{id:"i",name:"Fundo",person:"p1",opening:200000,kind:"investment",since:"2026-11"}),
    put("accounts",{id:"g",name:"Cofre",person:"p2",opening:30000,kind:"saved",since:"2026-12"}),put("accounts",{id:"u",name:"Dólares",person:"p1",opening:50000,kind:"currency",code:"USD",units:10000,since:"2026-12"})]);
    var resposta={},erro="";modal=(t,h,enviar)=>{erro="";try{enviar(resposta)}catch(e){erro=e.message}};commit=c=>{const r=applyChanges(c);if(!r.ok)throw Error(r.message)};accountFields=()=>{};
    var com=(r,f)=>{resposta=r;f();return erro}`);
  app.ver=c=>JSON.parse(app.run(`JSON.stringify(${c})`));
  return app;
}

test("total soma tudo; previsão e fechamento só usam as contas do dia a dia",()=>{
  const app=casa();
  assert.match(app.run(`viewHome()`),/home-total good">R\$\s3\.800,00/);
  assert.equal(app.run(`cashForecast("2026-12").balanceNow`),100000);
  assert.equal(app.run(`monthClosing("2026-12").end`),100000);
  assert.deepEqual(app.ver(`dailyAccounts().map(a=>a.id)`),["wallet","a2"]);
});

test("investir move o dinheiro: não é gasto, o total não muda e o fechamento mostra",()=>{
  const app=casa();
  assert.equal(app.run(`com({amount:"300,00",date:"2026-12-10",other:"wallet",note:""},()=>moveMoney("i"))`),"");
  assert.deepEqual(app.ver(`[balance("wallet"),balance("i"),sum(S.accounts,a=>balance(a.id))]`),[70000,230000,380000]);
  assert.deepEqual(app.ver(`(({start,cashIn,cashOut,moved,end,expenses})=>[start,cashIn,cashOut,moved,end,expenses])(monthClosing("2026-12"))`),[100000,0,0,-30000,70000,0]);
  assert.match(app.run(`closingBox("2026-12")`),/Guardado<\/dt><dd class="">R\$\s300,00/);
  assert.match(app.run(`com({amount:"9.999,00",date:"2026-12-10",other:"wallet",note:""},()=>moveMoney("i",true))`),/Registre antes o rendimento/);
});

test("rendimento por mês: ganho, perda e valor total, sem virar receita",()=>{
  const app=casa();
  app.run(`com({my:"2026-11",mode:"gain",amount:"20,00"},()=>editYield("i"))`);
  app.run(`com({amount:"300,00",date:"2026-12-10",other:"wallet",note:""},()=>moveMoney("i"))`);
  // Banco mostra 2.310: 2.020 + 300 colocados = 2.320, então perdeu 10.
  app.run(`com({my:"2026-12",mode:"value",amount:"2.310,00"},()=>editYield("i"))`);
  const meses=()=>app.ver(`investmentMonths([account("i")]).map(r=>[r.my,r.moved,r.result,r.applied,r.end])`);
  assert.deepEqual(meses(),[["2026-11",200000,2000,200000,202000],["2026-12",30000,-1000,230000,231000]]);
  assert.equal(app.run(`balance("i",onDay("2026-11",31))+"|"+balance("i")`),"202000|231000");
  // Registrar de novo substitui; informar o mesmo total não muda nada.
  app.run(`com({my:"2026-12",mode:"value",amount:"2.310,00"},()=>editYield("i"))`);
  assert.equal(app.run(`S.yields.length+"|"+S.yields[1].amount`),"2|-1000");
  app.run(`com({my:"2026-12",mode:"loss",amount:"5,00"},()=>editYield("i"))`);
  assert.equal(meses()[1][4],231500);
  assert.equal(app.run(`monthClosing("2026-12").income+realCash("2026-12").length`),0);
  assert.match(app.run(`com({my:"2027-01",mode:"gain",amount:"1,00"},()=>editYield("i"))`),/mês atual/);
  assert.match(app.run(`com({my:"2026-10",mode:"gain",amount:"1,00"},()=>editYield("i"))`),/começa em/);
  app.run(`validateState(S)`);
});

test("moeda estrangeira: cotação e compra",()=>{
  const app=casa();
  app.run(`com({units:"100,00",rate:"5,4321"},()=>updateQuote("u"))`);
  assert.equal(app.run(`balance("u")`),54321);
  app.run(`com({amount:"60,00",units:"10,00",date:"2026-12-28",other:"wallet",note:""},()=>moveMoney("u"))`);
  assert.deepEqual(app.ver(`[balance("u"),account("u").units,balance("wallet")]`),[60321,11000,94000]);
  assert.match(app.run(`com({amount:"60,00",units:"500,00",date:"2026-12-28",other:"wallet",note:""},()=>moveMoney("u",true))`),/Só há/);
  assert.match(app.run(`com({units:"100,00",rate:"abc"},()=>updateQuote("u"))`),/Cotação inválida/);
  assert.equal(app.run(`com({name:"Euros",person:"p1",kind:"currency",code:"EUR",units:"50,00",rate:"6"},()=>editAccount());S.accounts.at(-1).opening`),30000);
});

test("conta que paga ou recebe não vira dinheiro guardado; base antiga continua válida",()=>{
  const app=casa(),conta=`{name:"Carteira",person:"p1",kind:"saved",opening:"0",negative:"no"}`;
  app.run(`criar({})`);
  assert.match(app.run(`com(${conta},()=>editAccount("wallet"))`),/continuar no dia a dia/);
  assert.equal(app.run(`com(${conta},()=>editAccount("a2"));account("a2").kind`),"saved");
  assert.throws(()=>app.run(`validateState({...S,yields:[{id:"y",account:"wallet",date:"2026-12-01",amount:1}]})`),/Rendimento inválido/);
  assert.equal(abrirApp().run(`const {yields,...antiga}=fresh();validateState(antiga).yields.length`),0);
});
