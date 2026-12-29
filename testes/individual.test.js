const {test}=require("node:test"),assert=require("node:assert/strict");
const {abrirApp}=require("./app.js");
// Valores inventados. Hoje é 28/12/2026. "wallet" e o cartão c1 são de p1; "a2" é de p2.
function casal(){
  const app=abrirApp();
  app.run(`S.accounts[0].opening=100000;S.accounts[1].opening=50000;applyChanges([put("debtors",{id:"d",name:"Ana"}),
    put("bills",{id:"b",name:"Luz",amount:9000,dueDay:30,start:"2026-12",recurrence:"monthly",cat:S.categories[0].id,person:"p2",active:true}),
    put("incomes",{id:"r",name:"Extra",amount:7000,day:30,start:"2026-12",recurrence:"monthly",person:"p2",account:"a2",active:true}),
    put("accounts",{id:"i",name:"Fundo",person:"p2",opening:20000,kind:"investment",since:"2026-12"})]);
  criar({kind:"income",incomeAccount:"wallet",amount:"500,00"});criar({kind:"income",incomeAccount:"a2",person:"p2",amount:"300,00"});
  criar({amount:"80,00",paid:"on",payDate:"2026-12-10"});criar({amount:"40,00",person:"p2",account:"a2",due:"2026-12-30"});
  criar({amount:"60,00",person:"p2",mode:"credit",card:"c1",shared:"on",share_d:"20,00"});
  criar({kind:"transfer",amount:"150,00",from:"wallet",to:"a2"});criar({kind:"transfer",amount:"100,00",from:"a2",to:"i"})`);
  app.ver=c=>JSON.parse(app.run(`JSON.stringify(${c})`));
  return app;
}

test("as visões individuais somam exatamente a visão do casal",()=>{
  const app=casal();
  for(const f of [`monthClosing("2026-12",P)`,`monthClosing("2027-01",P)`,`cashForecast("2026-12",P)`,`cashForecast("2027-02",P)`]){
    const [juntos,p1,p2]=["","p1","p2"].map(p=>app.ver(f.replace("P",`"${p}"`)));
    for(const k of Object.keys(juntos))if(k!=="end"||typeof juntos.end==="number")assert.equal(p1[k]+p2[k],juntos[k],f+" "+k);
  }
});

test("em cada visão, o saldo final é o caminho do dinheiro da própria pessoa",()=>{
  const app=casal();
  for(const p of ["","p1","p2"]){const c=app.ver(`monthClosing("2026-12","${p}")`);assert.equal(c.start+c.cashIn-c.cashOut+c.moved,c.end)}
  // A transferência para a outra pessoa só aparece na visão individual; o investimento, em nome de quem investiu.
  assert.deepEqual(["","p1","p2"].map(p=>app.ver(`monthClosing("2026-12","${p}").moved`)),[-10000,-15000,5000]);
  assert.match(app.run(`closingBox("2026-12","p1")`),/Transferido<\/dt><dd class="">R\$\s150,00/);
});

test("filtro muda as duas telas, fatura fica com o titular e pessoa inexistente volta ao casal",()=>{
  const app=casal();
  assert.deepEqual(app.ver(`obligationsBetween("2026-12","2027-01").filter(ofPerson("p1")).map(o=>o.label)`),["Fatura Cartão"]);
  app.run(`ui.person="p2"`);
  assert.match(app.run(`viewHome()`),/Dinheiro de Pessoa 2 hoje/);
  assert.doesNotMatch(app.run(`viewHome()`),/Carteira/);
  assert.match(app.run(`viewDashboard()`),/comparados aos do casal/);
  assert.doesNotMatch(app.run(`viewDashboard()`),/Fluxo de caixa por pessoa/);
  app.run(`ui.person="sumiu"`);
  assert.match(app.run(`viewHome()`),/Todo o dinheiro de vocês hoje/);
});
