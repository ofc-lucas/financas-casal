const {test}=require("node:test"),assert=require("node:assert/strict");
const {abrirApp}=require("./app.js");
// Valores inventados. Hoje é 28/12/2026.
function vales(confirma){
  const app=abrirApp(confirma);
  app.run(`var resposta={},campos="",erro="";modal=(t,h,enviar)=>{campos=h;erro="";try{enviar(resposta)}catch(e){erro=e.message}};commit=c=>{const r=applyChanges(c);if(!r.ok)throw Error(r.message)};
  var com=(r,f)=>{resposta=r;f();return erro};
  com({name:"Refeição",kind:"meal",person:"p2",opening:"100,00",monthly:"600,00"},()=>editVoucher());var v=S.vouchers[0].id;
  com({amount:"600,00",date:"2026-12-01",description:""},()=>editVoucherMove(v,"in"));
  com({amount:"45,50",date:"2026-12-10",description:"Almoço",person:"p1"},()=>editVoucherMove(v,"out"))`);
  return app;
}

test("depósito soma, gasto diminui e nada disso mexe nas contas ou nos gastos",()=>{
  const app=vales();
  assert.equal(app.run(`voucherBalance(S.vouchers[0])`),65450);
  assert.equal(app.run(`S.voucherMoves.map(m=>m.person).join()`),"p2,p1");
  assert.equal(app.run(`balance("wallet")+S.transactions.length+spentIn("2026-12").length+monthClosing("2026-12").income`),0);
  // O depósito mensal já vem preenchido.
  app.run(`com({},()=>editVoucherMove(v,"in"))`);
  assert.match(app.run(`campos`),/value="600,00"/);
  app.run(`validateState(S)`);
});

test("editar corrige o mesmo lançamento; data futura e valor zero são recusados",()=>{
  const app=vales();
  app.run(`com({amount:"50,00",date:"2026-12-10",description:"Almoço",person:"p1"},()=>editVoucherMove(v,"out",S.voucherMoves[1].id))`);
  assert.equal(app.run(`S.voucherMoves.length+"|"+voucherBalance(S.vouchers[0])`),"2|65000");
  assert.match(app.run(`com({amount:"5,00",date:"2026-12-29",description:"",person:"p1"},()=>editVoucherMove(v,"out"))`),/até hoje/);
  assert.match(app.run(`com({amount:"0",date:"2026-12-10",description:"",person:"p1"},()=>editVoucherMove(v,"out"))`),/maior que zero/);
});

test("excluir o vale leva os lançamentos, só com confirmação; base antiga continua válida",()=>{
  const nao=vales(false);nao.run(`deleteVoucher(v)`);
  assert.equal(nao.run(`S.vouchers.length+S.voucherMoves.length`),3);
  const sim=vales();sim.run(`deleteVoucher(v);validateState(S)`);
  assert.equal(sim.run(`S.vouchers.length+S.voucherMoves.length`),0);
  assert.equal(sim.run(`const {vouchers,voucherMoves,...antiga}=fresh();validateState(antiga).voucherMoves.length`),0);
  assert.throws(()=>sim.run(`validateState({...S,voucherMoves:[{id:"m",voucher:"x",kind:"in",amount:1,date:"2026-12-01",person:"p1"}]})`),/vale inválido/);
});
