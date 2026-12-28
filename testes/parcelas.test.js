/* Testes das regras de parcelas e faturas. Não precisam instalar nada além do Node:
   node --test testes/parcelas.test.js
   O script do index.html roda aqui com uma página falsa; nenhum dado real é usado. */
const {test}=require("node:test"),assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const script=html.slice(html.indexOf("<script>")+8,html.lastIndexOf("</script>"));

function abrirApp(respostaConfirm=true){
  const el=()=>({classList:{toggle(){},add(){},remove(){}},style:{},addEventListener(){},append(){},remove(){},close(){},showModal(){},open:false,hidden:false});
  const els={},guardado=new Map();
  const ctx=vm.createContext({console,crypto:globalThis.crypto,setTimeout(){},clearTimeout(){},confirm:()=>respostaConfirm,
    localStorage:{getItem:k=>guardado.get(k)??null,setItem:(k,v)=>guardado.set(k,v)},
    window:{addEventListener(){}},
    document:{documentElement:{outerHTML:""},body:el(),createElement:el,querySelector:s=>els[s]??=el(),querySelectorAll:()=>[]}});
  const run=code=>vm.runInContext(code,ctx);
  run(script);
  run(`S.accounts.push({id:"a2",name:"Conta 2",person:"p2",opening:0});
  S.cards.push({id:"c1",name:"Cartão",person:"p1",closeDay:15,dueDay:25,limit:500000},{id:"c2",name:"Outro",person:"p1",closeDay:31,dueDay:10,limit:500000});
  var criar=o=>saveMovement({kind:"expense",amount:"100,00",date:"2026-12-10",due:"2026-12-10",person:"p1",account:"wallet",cat:S.categories[0].id,mode:"direct",method:"Pix",description:"x",count:"1",first:"",...o},undefined,"single");
  // Simula abrir o formulário de edição, mudar só os campos de "o" e salvar.
  var editar=(i,o,alcance="single")=>{const t=S.transactions[i];saveMovement({amount:amtInput(t.amount),date:t.date,due:t.due||t.date,person:t.person,account:t.account||"wallet",cat:t.cat,
    mode:t.card?"credit":"direct",card:t.card||"",method:t.payment?.method||"Pix",description:t.description,paid:t.payment?"on":undefined,
    payDate:t.payment?.date||"2026-12-28",payAccount:t.payment?.account||t.account,payPerson:t.payment?.person||t.person,...o},t,alcance)};
  var lista=f=>JSON.stringify(S.transactions.map(f));
  var pagarFatura=(my,amount)=>S.invoicePayments.push({id:id(),card:"c1",my,amount,date:my+"-25",person:"p1",account:"wallet"});`);
  return {run,lista:f=>JSON.parse(run(`lista(${f})`))};
}
const erro=/maior que o total/;

test("fechamento: véspera na fatura atual, dia do fechamento na próxima",()=>{
  const {run}=abrirApp();
  assert.equal(run(`invoiceMonth("2026-12-14",card("c1"))`),"2026-12");
  assert.equal(run(`invoiceMonth("2026-12-15",card("c1"))`),"2027-01");
  // Fecha dia 31 e vence dia 10 do mês seguinte; em abril o fechamento é dia 30.
  assert.equal(run(`invoiceMonth("2026-04-29",card("c2"))`),"2026-05");
  assert.equal(run(`invoiceMonth("2026-04-30",card("c2"))`),"2026-06");
});
test("parcelas sem cartão: só a primeira nasce paga",()=>{
  const a=abrirApp();a.run(`criar({count:"3",paid:"on"})`);
  assert.deepEqual(a.lista("t=>!!t.payment"),[true,false,false]);
  assert.deepEqual(a.lista("t=>t.amount"),[3334,3333,3333]);
});
test("mês inicial também vale para o vencimento",()=>{
  const a=abrirApp();a.run(`criar({count:"2",first:"2027-02"})`);
  assert.deepEqual(a.lista("t=>[t.date,t.due]"),[["2027-02-10","2027-02-10"],["2027-03-10","2027-03-10"]]);
});
test("mudar a descrição de todas não altera centavos nem pagamentos",()=>{
  const a=abrirApp();a.run(`criar({count:"3",paid:"on"});editar(0,{description:"novo"},"all")`);
  assert.deepEqual(a.lista("t=>[t.amount,!!t.payment,t.description]"),[[3334,true,"novo"],[3333,false,"novo"],[3333,false,"novo"]]);
});
test("alcance: somente esta, e próximas",()=>{
  const a=abrirApp();a.run(`criar({count:"3"});editar(1,{amount:"50,00"},"future");editar(0,{description:"só esta"})`);
  assert.deepEqual(a.lista("t=>[t.amount,t.description]"),[[3334,"só esta"],[5000,"x"],[5000,"x"]]);
});
test("mudar o mês respeita o fim de cada mês",()=>{
  const a=abrirApp();a.run(`criar({count:"4",date:"2027-01-31",due:"2027-01-31"});editar(0,{date:"2027-02-28",due:"2027-02-28"},"all")`);
  assert.deepEqual(a.lista("t=>t.date"),["2027-02-28","2027-03-31","2027-04-30","2027-05-31"]);
  assert.deepEqual(a.lista("t=>t.due"),["2027-02-28","2027-03-31","2027-04-30","2027-05-31"]);
  a.run(`editar(1,{date:"2027-03-05"},"future")`);
  assert.deepEqual(a.lista("t=>t.date"),["2027-02-28","2027-03-05","2027-04-05","2027-05-05"]);
});
test("converter para cartão não apaga pagamentos",()=>{
  const a=abrirApp();a.run(`criar({count:"3",paid:"on"})`);
  assert.throws(()=>a.run(`editar(2,{mode:"credit",card:"c1"},"all")`),/já paga/);
  assert.deepEqual(a.lista("t=>[!!t.payment,t.card||null]"),[[true,null],[false,null],[false,null]]);
});
test("converter entre conta e cartão mantém meses seguidos",()=>{
  const a=abrirApp();a.run(`criar({count:"3"});editar(1,{mode:"credit",card:"c1"},"all")`);
  assert.deepEqual(a.lista("t=>[t.card,t.invoiceMY,t.account||null,t.due||null]"),[["c1","2026-12",null,null],["c1","2027-01",null,null],["c1","2027-02",null,null]]);
  a.run(`editar(0,{mode:"direct",account:"a2",due:"2026-12-20"},"all")`);
  assert.deepEqual(a.lista("t=>[t.account,t.due,t.card||null,t.invoiceMY||null]"),[["a2","2026-12-20",null,null],["a2","2027-01-20",null,null],["a2","2027-02-20",null,null]]);
});
test("fatura paga: aceita mudar descrição, recusa reduzir abaixo do pago",()=>{
  const a=abrirApp();a.run(`criar({mode:"credit",card:"c1",date:"2026-12-20",count:"2",first:"2026-12"});pagarFatura("2026-12",5000);editar(0,{description:"novo"},"all")`);
  assert.deepEqual(a.lista("t=>[t.description,t.invoiceMY]"),[["novo","2026-12"],["novo","2027-01"]]);
  assert.throws(()=>a.run(`editar(0,{amount:"10,00"})`),erro);
  assert.throws(()=>a.run(`editar(0,{date:"2027-02-20"},"all")`),erro);
  assert.throws(()=>a.run(`editar(0,{mode:"direct"})`),erro);
  assert.deepEqual(a.lista("t=>[t.amount,t.card]"),[[5000,"c1"],[5000,"c1"]]);
});
test("compra antiga no dia do fechamento fica na fatura em que estava",()=>{
  const a=abrirApp();a.run(`criar({mode:"credit",card:"c1",date:"2026-12-15"});S.transactions[0].invoiceMY="2026-12";editar(0,{description:"novo"})`);
  assert.deepEqual(a.lista("t=>t.invoiceMY"),["2026-12"]);
  a.run(`editar(0,{date:"2026-12-14"})`);
  assert.deepEqual(a.lista("t=>t.invoiceMY"),["2026-12"]);
});
test("mudar a data no cartão leva as parcelas para as faturas certas",()=>{
  const a=abrirApp();a.run(`criar({mode:"credit",card:"c1",count:"3"});editar(0,{date:"2026-12-15"},"all")`);
  assert.deepEqual(a.lista("t=>[t.date,t.invoiceMY]"),[["2026-12-15","2027-01"],["2027-01-15","2027-02"],["2027-02-15","2027-03"]]);
});
test("editar pagamento: trocar conta, desmarcar e marcar",()=>{
  const a=abrirApp();a.run(`criar({paid:"on"});editar(0,{payAccount:"a2",payDate:"2026-12-12"})`);
  assert.deepEqual(a.lista("t=>[t.payment.account,t.payment.date]"),[["a2","2026-12-12"]]);
  assert.equal(a.run(`balance("a2","2026-12-31")`),-10000);
  a.run(`editar(0,{paid:undefined})`);assert.equal(a.run(`balance("a2","2026-12-31")`),0);
  a.run(`editar(0,{paid:"on",payAccount:"wallet"})`);assert.equal(a.run(`balance("wallet","2026-12-31")`),-10000);
});
test("mudar valor de outra parcela já paga pede confirmação",()=>{
  const a=abrirApp(false);a.run(`criar({count:"2",paid:"on"});editar(1,{amount:"80,00"},"all")`);
  assert.deepEqual(a.lista("t=>t.amount"),[5000,5000]);
});
test("receita e transferência continuam editáveis",()=>{
  const a=abrirApp();a.run(`criar({kind:"income",incomeAccount:"wallet"});criar({kind:"transfer",from:"wallet",to:"a2"});
  editar(0,{amount:"200,00",incomeAccount:"a2"});editar(1,{amount:"30,00",from:"a2",to:"wallet"})`);
  assert.equal(a.run(`balance("a2","2026-12-31")`),17000);assert.equal(a.run(`balance("wallet","2026-12-31")`),3000);
  a.run("validateState(S)");
});
