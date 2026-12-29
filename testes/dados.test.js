const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {abrirApp}=require("./app.js");
const pasta=path.join(__dirname,"..","js");
const arquivos=fs.readdirSync(pasta).map(nome=>[nome,fs.readFileSync(path.join(pasta,nome),"utf8")]);

test("só armazenamento.js usa o localStorage",()=>{
  assert.deepEqual(arquivos.filter(([,texto])=>/localStorage\s*[.[]/.test(texto)).map(([nome])=>nome),["armazenamento.js"]);
});

test("inclui, substitui no mesmo lugar e exclui de uma vez",()=>{
  const app=abrirApp();
  app.run(`applyChanges(["a","b","c"].map(i=>put("assets",{id:i,name:i})));
  applyChanges([put("assets",{id:"b",name:"novo"}),del("assets","a"),put("assets",{id:"d",name:"d"}),setField("methods",["Pix"])])`);
  assert.equal(app.run(`S.assets.map(a=>a.id+a.name).join()`),"bnovo,cc,dd");
  assert.equal(app.run(`JSON.stringify(S)===storage.read()`),true);
});

test("gravação recusada: não avisa sucesso, mantém na tela e permite tentar de novo",()=>{
  const app=abrirApp();
  app.run(`var original=storage.write;storage.write=()=>{throw Error("cheio")}`);
  assert.equal(app.run(`applyChanges([del("cards","c2")]).ok`),false);
  assert.equal(app.run(`S.cards.length+"|"+unsaved.includes("cheio")`),"1|true");
  assert.equal(app.run(`storage.write=original;applyChanges().ok+"|"+unsaved+"|"+JSON.parse(storage.read()).cards.length`),"true||1");
});

test("alteração feita em outra aba não é sobrescrita",()=>{
  const app=abrirApp();
  app.run(`applyChanges();var outra=JSON.parse(storage.read());outra.people[0].name="Outra aba";storage.write(JSON.stringify(outra))`);
  assert.equal(app.run(`applyChanges([del("cards","c1")]).ok`),false);
  assert.equal(app.run(`S.people[0].name+"|"+S.cards.length`),"Outra aba|2");
});

test("base bloqueada não aceita alterações",()=>{
  const app=abrirApp();
  assert.equal(app.run(`adoptStored("{ruim");applyChanges([del("accounts","wallet")]).ok+"|"+S.accounts.length+"|"+storage.read()`),"false|1|null");
});

test("trocar a base guarda a anterior",()=>{
  const app=abrirApp();
  app.run(`applyChanges();var antes=storage.read();replaceState(fresh())`);
  assert.equal(app.run(`storage.readPrevious()===antes&&S.cards.length===0`),true);
});

// Congela os dados: se uma tela alterar um registro por conta própria, o código estrito gera erro.
test("telas não alteram os dados diretamente",()=>{
  const app=abrirApp();
  app.run(`var congelar=o=>{if(o&&typeof o==="object"&&!Object.isFrozen(o)){Object.freeze(o);Object.values(o).forEach(congelar)}return o};
  var proteger=()=>Object.keys(S).forEach(k=>congelar(S[k]));
  var aplicar=applyChanges;applyChanges=c=>{const r=aplicar(c);proteger();return r};
  var enviar;modal=(titulo,html,acao)=>{enviar=acao};
  var pg={date:"2026-12-28",account:"wallet",person:"p1",method:"Pix",note:""};
  proteger();`);
  const passo=(codigo,confere)=>{app.run(codigo);assert.equal(app.run(confere),true,codigo)};
  passo(`criar({count:"3"})`,`S.transactions.length===3`);
  passo(`payExpense(S.transactions[0].id);enviar(pg)`,`!!S.transactions[0].payment`);
  passo(`undoExpense(S.transactions[0].id)`,`!S.transactions[0].payment`);
  passo(`ui.filters.month="";S.transactions.forEach(t=>ui.selected.add(t.id));bulkPay();enviar(pg)`,`S.transactions.every(t=>t.payment)&&!ui.selected.size`);
  passo(`editar(1,{description:"novo"},"all")`,`S.transactions.every(t=>t.description==="novo")`);
  passo(`S.transactions.forEach(t=>ui.selected.add(t.id));bulkDelete()`,`!S.transactions.length&&!ui.selected.size`);
  passo(`criar({mode:"credit",card:"c1"});payInvoice("c1","2026-12");enviar({...pg,amount:"40,00"})`,`S.invoicePayments[0].amount===4000`);
  passo(`undoInvoicePayment(S.invoicePayments[0].id)`,`!S.invoicePayments.length`);
  passo(`editBill();enviar({name:"Luz",amount:"50,00",dueDay:"10",start:"2026-12",recurrence:"monthly",cat:S.categories[0].id,person:"p1"})`,`S.bills[0].active`);
  passo(`toggleBill(S.bills[0].id)`,`!S.bills[0].active`);
  passo(`payBill(S.bills[0].id,"2026-12");enviar({...pg,amount:"50,00",mode:"direct"})`,`!!billTx(S.bills[0].id,"2026-12").payment`);
  passo(`undoBill(S.bills[0].id,"2026-12")`,`!billTx(S.bills[0].id,"2026-12")`);
  passo(`deleteBill(S.bills[0].id)`,`!S.bills.length`);
  passo(`editGoal();enviar({name:"Viagem",target:"100,00",person:"p1"})`,`account(S.goals[0].account).reserve`);
  passo(`goalTransfer(S.goals[0].id,false);enviar({amount:"10,00",date:"2026-12-28",other:"wallet"})`,`goalCurrent(S.goals[0])===1000`);
  passo(`deleteGoal(S.goals[0].id)`,`!S.goals.length`);
  passo(`editProject();enviar({name:"Obra",amount:"10,00",count:"1",start:"2026-12-01",milestones:"a\\nb"});toggleMilestone(S.projects[0].id,1,true)`,`S.projects[0].milestones[1].done&&!S.projects[0].milestones[0].done`);
  passo(`editAsset();enviar({name:"Carro",kind:"asset",type:"",amount:"1,00",date:"2026-12-01"});deleteRecord("assets",S.assets[0].id)`,`!S.assets.length`);
  passo(`applyChanges([put("debtors",{id:"d",name:"Ana"})]);criar({shared:"on",share_d:"50,00"});receiveFrom("d");enviar({amount:"20,00",date:"2026-12-28",account:"wallet",note:""})`,`S.receipts[0].amount===2000`);
  passo(`undoReceipt(S.receipts[0].id)`,`!S.receipts.length`);
  passo(`bindAvatarPreview=()=>{};editPerson("p1");enviar({name:"Novo nome",avatar:"🐶",color:"pink"})`,`person("p1").name==="Novo nome"&&person("p1").avatar==="🐶"&&S.people.length===2`);
  passo(`editCard("c2");enviar({name:"C",person:"p1",closeDay:"5",dueDay:"9",limit:"1,00"})`,`card("c2").closeDay===5`);
  passo(`editCategory();enviar({name:"Nova",budget:"1,00"})`,`S.categories.at(-1).name==="Nova"`);
  passo(`editAccount();enviar({name:"Banco",person:"p1",opening:"1,00",negative:"yes"})`,`S.accounts.at(-1).opening===-100`);
  passo(`editMethods();enviar({methods:"Pix\\nPix\\nBoleto"})`,`S.methods.join()==="Pix,Boleto"`);
  passo(`toggleDark()`,`S.settings.dark&&JSON.stringify(S)===storage.read()`);
});
