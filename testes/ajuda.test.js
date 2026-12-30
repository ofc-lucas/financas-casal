const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {abrirApp}=require("./app.js");
const pasta=path.join(__dirname,"..","js");
const telas=fs.readdirSync(pasta).filter(n=>n!=="ajuda-textos.js").map(n=>fs.readFileSync(path.join(pasta,n),"utf8")).join("\n");

test("toda opção do menu tem uma etapa completa na trilha",()=>{
  const {run}=abrirApp();
  assert.equal(run(`Object.keys(pages).filter(p=>p!=="learn"&&!LESSONS.some(l=>l.page===p)).join()`),"");
  assert.equal(run(`LESSONS.filter(l=>!l.goal||!l.steps.length||!l.tips.length||!l.practice||l.example.length<3||(l.page&&!pages[l.page])).length`),0);
  assert.equal(run(`new Set(LESSONS.map(l=>l.id)).size===LESSONS.length`),true);
});

test("nenhum texto de ajuda ficou sem lugar na tela",()=>{
  const {run}=abrirApp();
  const chaves=JSON.parse(run(`JSON.stringify([BOX_HELP,FORM_HELP,FIELD_HELP].flatMap(Object.keys))`));
  assert.deepEqual(chaves.filter(c=>!telas.includes(`"${c}`)),[]);
});

test("toda caixa e todo indicador têm explicação",()=>{
  const app=abrirApp();
  app.run(`criar({mode:"credit",card:"c1"});
  applyChanges([put("goals",{id:"g",name:"Minha meta",target:1,deadline:"",account:"a2"}),put("projects",{id:"p",name:"Meu projeto",amount:1,count:1,start:"2026-01-01",end:"",milestones:[]}),put("debtors",{id:"d",name:"Ana"})]);criar({shared:"on",share_d:"50,00"});
  applyChanges([put("incomes",{id:"r",name:"Salário",amount:1,day:5,start:"2026-12",recurrence:"monthly",person:"p1",account:"wallet",active:true})]);
  applyChanges([put("accounts",{id:"i",name:"Fundo",person:"p1",opening:1,kind:"investment",since:"2026-11"}),put("accounts",{id:"u",name:"Cofre",person:"p1",opening:1,kind:"currency",code:"USD",units:1})]);
  applyChanges([put("vouchers",{id:"v",name:"VR",kind:"meal",person:"p1",opening:1,monthly:0})]);
  var faltam=[],original=helpFor;helpFor=(t,titulo)=>{const x=original(t,titulo);if(t===BOX_HELP&&!x)faltam.push(titulo);return x};
  startImport("x",{format:"tabs",label:"",rows:[{kind:"expense",amount:1,my:"2026-01",day:1,description:"x",n:0,total:0,card:"V",who:"Ana",sheet:"",warn:""}],checks:[],skipped:[],cards:{}});
  Object.keys(pages).forEach(p=>go(p));
  ["login","empty","partial","denied","version","error","loading"].forEach(s=>{cloud.state=s;drawPage()});cloud.sending=true;drawPage();cloud.sending=false;cloud.state="off";S.vouchers=[];go("vouchers");ui.person="p1";go("home");go("dashboard")`);
  assert.equal(app.run(`faltam.join()`),"");
});

test("toda janela tem explicação",()=>{
  const app=abrirApp();
  app.run(`criar({count:"2"});criar({paid:undefined});criar({mode:"credit",card:"c1"});
  applyChanges([put("bills",{id:"b",name:"Luz",amount:1,dueDay:1,start:"2026-12",recurrence:"monthly",active:true}),put("goals",{id:"g",name:"M",target:1,deadline:"",account:"a2"}),put("assets",{id:"x",name:"x",amount:1,date:"2026-01-01"}),put("projects",{id:"p",name:"P",amount:1,count:1,start:"2026-01-01",end:"",milestones:[]})]);
  var titulos=[];modal=t=>titulos.push(t);cloudLogin();movementFields=()=>{};
  movement();movement("",S.transactions[2].id);editMovement(S.transactions[0].id);deleteMovement(S.transactions[0].id);payExpense(S.transactions[2].id);
  ui.filters.month="";ui.selected.add(S.transactions[2].id);bulkPay();
  S.transactions.push({id:"tarde",kind:"expense",amount:1,date:"2026-01-05",due:"2026-01-05",person:"p1",cat:S.categories[0].id,payment:{date:"2026-12-28",account:"wallet",person:"p1"}});payExpense("tarde");fixPaymentDates("2026-01");invoiceDetails("c1","2026-12");payInvoice("c1","2026-12");editIncome();applyChanges([put("incomes",{id:"r",name:"Salário",amount:1,day:5,start:"2026-12",recurrence:"monthly",person:"p1",account:"wallet",active:true})]);editIncome("r");receiveIncome("r","2026-12");editPlan("2026-12");editBill();editBill("b");payBill("b","2026-12");
  editGoal();editGoal("g");goalTransfer("g",true);goalTransfer("g",false);editAsset();editAsset("x");editProject();editProject("p");
  bindAvatarPreview=()=>{};editPerson();editPerson("p1");editAccount();editAccount("a2");applyChanges([put("accounts",{id:"i",name:"Fundo",person:"p1",opening:1,kind:"investment"}),put("accounts",{id:"u",name:"Cofre",person:"p1",opening:1,kind:"currency",code:"USD",units:1})]);
  moveMoney("i");moveMoney("i",true);editYield("i");updateQuote("u");applyChanges([put("vouchers",{id:"v",name:"VR",kind:"meal",person:"p1",opening:1,monthly:0})]);editVoucher();editVoucher("v");editVoucherMove("v","in");editVoucherMove("v","out");editCard();editCard("c1");editCategory();editCategory(S.categories[0].id);editMethods();
  applyChanges([put("debtors",{id:"d",name:"Ana"})]);criar({shared:"on",share_d:"50,00"});editDebtor();editDebtor("d");receiveFrom("d");updateCharge=()=>{};chargeDebtor("d");`);
  assert.equal(app.run(`titulos.filter(t=>!helpFor(FORM_HELP,t)).join()`),"");
  // Cada explicação de janela é usada por alguma janela.
  assert.equal(app.run(`Object.values(FORM_HELP).filter(x=>!titulos.some(t=>helpFor(FORM_HELP,t)===x)).join()`),"");
});

test("progresso da trilha fica fora dos dados financeiros",()=>{
  const app=abrirApp();
  app.run(`applyChanges();var antes=storage.read();render=()=>{};openLesson=()=>{};toggleLesson("start")`);
  assert.equal(app.run(`storage.read()===antes&&JSON.parse(storage.readTraining()).done.join()`),"start");
  assert.equal(app.run(`toggleLesson("start");training().done.length`),0);
  assert.equal(app.run(`storage.writeTraining('{"done":["start","inventada"]}');trainingState=null;training().done.join()`),"start");
  assert.equal(app.run(`storage.writeTraining("{ruim");trainingState=null;training().done.length`),0);
});

test("nome digitado pela pessoa não vira código no botão de ajuda",()=>{
  assert.equal(abrirApp().run(`cardBox('"><img src=x>',"","Meta").includes("<img")`),false);
});
