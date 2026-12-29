const {test}=require("node:test"),assert=require("node:assert/strict");
const {abrirApp}=require("./app.js");
const abrir=(confirma)=>{const app=abrirApp(confirma);app.run(`applyChanges(["ana","bia","caio"].map(i=>put("debtors",{id:i,name:i})))
  var receber=(did,amount)=>applyChanges([put("receipts",{id:id(),debtor:did,amount,date:"2026-12-28",account:"wallet",person:"p1"})]);
  var falta=did=>sum(receivables().filter(r=>r.debtor===did),r=>r.open);`);return app};
const forro=`criar({amount:"2400,00",count:"12",mode:"credit",card:"c1",shared:"on",share_ana:"600,00",share_bia:"600,00",share_caio:"600,00"})`;

test("forro em 12x: fatura cheia, gasto só da parte do casal",()=>{
  const app=abrir();app.run(forro);
  assert.equal(app.run(`invoice("c1","2026-12").total`),20000);
  assert.equal(app.run(`sum(spentIn("2026-12"))`),5000);
  assert.equal(app.run(`["ana","bia","caio"].map(falta).join()`),"60000,60000,60000");
  assert.equal(app.run(`receivables().filter(r=>r.debtor==="ana").length+"|"+receivables()[0].due`),"12|2026-12-25");
  assert.equal(app.run(`availableCard("c1")`),500000-240000);
  assert.equal(app.run(`annualProjection(2027)[0].actual`),5000);
});

test("cartão emprestado: nada conta como gasto",()=>{
  const app=abrir();app.run(`criar({mode:"credit",card:"c1",shared:"on",share_ana:"100,00"})`);
  assert.equal(app.run(`sum(spentIn("2026-12"))+"|"+spentIn("2026-12").length+"|"+falta("ana")`),"0|0|10000");
});

test("centavos: cada pessoa paga o seu total e nenhuma parcela passa do valor",()=>{
  const app=abrir();
  for(const [total,partes,n] of [["100,00",["50,00","50,00"],3],["100,01",["33,34","33,33","33,33"],7],["0,12",["0,01","0,05","0,06"],12],["999,99",["0,02","500,01"],11]]){
    app.run(`S.transactions=[];criar({amount:"${total}",count:"${n}",shared:"on",share_ana:"${partes[0]}",share_bia:"${partes[1]}"${partes[2]?`,share_caio:"${partes[2]}"`:""}})`);
    assert.equal(app.run(`["ana","bia","caio"].slice(0,${partes.length}).map(d=>amtInput(falta(d))).join("|")`),partes.join("|"));
    assert.equal(app.run(`S.transactions.every(t=>ownPart(t)>=0)&&!!validateState(S)`),true);
  }
});

test("recebimento abate as mais antigas, muda o saldo e não é receita",()=>{
  const app=abrir();app.run(forro+`;var antes=balance("wallet");receber("ana",12000)`);
  assert.equal(app.run(`receivables().filter(r=>r.debtor==="ana").slice(0,4).map(r=>r.open).join()`),"0,0,3000,5000");
  assert.equal(app.run(`balance("wallet")-antes`),12000);
  assert.equal(app.run(`S.transactions.filter(t=>t.kind==="income").length+"|"+falta("bia")`),"0|60000");
  assert.equal(app.run(`receivables().find(r=>r.debtor==="bia").status`),"overdue");
});

test("não deixa sobrar recebimento sem compra",()=>{
  const app=abrir();app.run(`criar({shared:"on",share_ana:"50,00"});receber("ana",3000)`);
  assert.throws(()=>app.run(`deleteTransactions(S.transactions)`),/Desfaça o recebimento/);
  assert.throws(()=>app.run(`editar(0,{shared:"on",share_ana:"20,00"})`),/Desfaça o recebimento/);
  app.run(`editar(0,{shared:"on",share_ana:"30,00"})`);
  assert.equal(app.run(`falta("ana")`),0);
});

test("editar: dividir todas as parcelas, mudar o valor e tirar a divisão",()=>{
  const app=abrir();
  app.run(`criar({amount:"100,00",count:"3"});editar(0,{shared:"on",share_ana:"16,67",share_bia:"16,67"},"all")`);
  assert.equal(app.run(`S.transactions.every(t=>ownPart(t)===0)`),true);
  app.run(`editar(1,{description:"x",shared:"on",share_ana:amtInput(S.transactions[1].shares[0].amount),share_bia:amtInput(S.transactions[1].shares[1].amount)},"all")`);
  assert.equal(app.run(`S.transactions.every(t=>ownPart(t)===0&&t.description==="x")`),true);
  app.run(`editar(0,{},"single")`);
  assert.equal(app.run(`S.transactions.map(t=>!!t.shares).join()`),"false,true,true");
});

test("recusa divisão errada",()=>{
  const app=abrir();
  assert.throws(()=>app.run(`criar({shared:"on"})`),/Marque quem deve/);
  assert.throws(()=>app.run(`criar({shared:"on",share_ana:"60,00",share_bia:"60,00"})`),/não pode passar/);
  assert.equal(app.run(`S.transactions.length`),0);
});

test("despesa sem cartão vence na data de vencimento",()=>{
  const app=abrir();app.run(`criar({due:"2027-01-05",paid:undefined,shared:"on",share_ana:"50,00"})`);
  assert.equal(app.run(`receivables()[0].due+receivables()[0].status`),"2027-01-05pending");
});

test("base antiga sem estas listas é aceita; divisões inválidas são recusadas",()=>{
  const app=abrir();app.run(`criar({shared:"on",share_ana:"50,00"});receber("ana",1000);var b;var nova=()=>b=clone(S)`);
  assert.equal(app.run(`nova();delete b.debtors;delete b.receipts;b.transactions.forEach(t=>delete t.shares);validateState(b).debtors.length`),0);
  app.run(`nova();validateState(b)`);
  for(const m of [`b.transactions[0].shares[0].debtor="x"`,`b.transactions[0].shares[0].amount=99999`,`b.transactions[0].shares[0].amount=-1`,`b.transactions[0].shares="x"`,`b.transactions[0].shares=[null]`,`b.receipts[0].amount=6000`,`b.receipts[0].date="x"`,`b.debtors[0].name={}`])
    assert.throws(()=>app.run(`nova();${m};validateState(b)`),e=>e.constructor.name==="Error",m);
});

test("avatar aceita só emoji",()=>{
  const {run}=abrirApp();
  for(const [texto,esperado] of [["🐶","🐶"],["👩‍🦱","👩‍🦱"],[" 🇧🇷x","🇧🇷"],["abc",""],["<img>",""],["",""],["7",""]])assert.equal(run(`cleanAvatar(${JSON.stringify(texto)})`),esperado);
  assert.equal(run(`cleanAvatar(null)+cleanAvatar({})`),"");
  assert.equal(run(`var b=clone(S);b.people[0].avatar='<img src=x>';b.people[0].color='"x';b=validateState(b);b.people[0].avatar+b.people[0].color`),"");
  assert.equal(run(`AVATARS.every(([e])=>cleanAvatar(e)===e)`),true);
  assert.throws(()=>run(`readAvatar({name:"x",otherAvatar:"abc"})`),/emoji/);
});
