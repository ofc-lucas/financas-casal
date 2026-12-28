/* node --test testes/seguranca.test.js — backups maliciosos devem ser recusados. */
const {test}=require("node:test"),assert=require("node:assert/strict");
const {abrirApp}=require("./app.js");
const MAU=`<img src=x onerror=alert(1)>`,ASPAS=`x');alert(1)//`;
const base=`var b=clone(S);b.goals=[{id:"g",name:"M",target:1,deadline:"",account:"wallet"}];b.projects=[{id:"p",name:"P",amount:1,count:1,start:"2026-01-01",end:"",milestones:[]}];
b.transactions=[{id:"t",kind:"expense",amount:100,date:"2026-12-10",person:"p1",cat:b.categories[0].id,account:"wallet"},{id:"r",kind:"income",amount:100,date:"2026-12-10",person:"p1",account:"wallet"}];`;
test("base correta é aceita",()=>{abrirApp().run(base+"validateState(b)")});
for(const [nome,mudanca] of Object.entries({
  "id com HTML":`b.transactions[0].id=X`,"id com aspas":`b.transactions[0].id=A`,"id de conta":`b.accounts.push({id:A,name:"c",person:"p1",opening:0})`,
  "número da parcela":`Object.assign(b.transactions[0],{group:"g",installN:X,installTotal:2})`,"parcela sem grupo":`b.transactions[0].installTotal=X`,
  "grupo":`Object.assign(b.transactions[0],{group:A,installN:1,installTotal:2})`,"receita com cartão":`b.transactions[1].card=A`,"mês de fatura na receita":`b.transactions[1].invoiceMY=X`,
  "vencimento":`b.transactions[1].due=X`,"prazo da meta":`b.goals[0].deadline=X`,"etapa de projeto":`b.projects[0].milestones=[null]`,"cadastro sem nome":`b.categories[0].name={}`,
}))test("recusa: "+nome,()=>{assert.throws(()=>abrirApp().run(`var X=${JSON.stringify(MAU)},A=${JSON.stringify(ASPAS)};${base}${mudanca};validateState(b)`),e=>e.constructor.name==="Error")});
test("endereço da IA",()=>{
  const {run}=abrirApp(),ok=u=>run(`validEndpoint(${JSON.stringify(u)})`);
  for(const u of ["https://api.exemplo.com/ia","http://localhost:3000/ia","http://127.0.0.1:8080"])assert.equal(ok(u),true,u);
  for(const u of ["http://localhost.exemplo.com","http://localhost@exemplo.com","http://exemplo.com","https://a:b@exemplo.com","javascript:alert(1)","",null])assert.equal(ok(u),false,String(u));
  assert.equal(run(base+`b.settings.aiEndpoint="http://localhost.exemplo.com";validateState(b).settings.aiEndpoint`),"");
});
test("migração antiga corrige ids estranhos e mantém vínculos",()=>{
  const {run}=abrirApp();
  run(`var m=validateState(migrateLegacy({transactions:[{id:"a'b",type:"avista",date:"2026-01-05",amount:10,who:"Ana",card:"Pix",cat:"casa & jardim",billId:"c'1",desc:"x"}],
    config:{customCats:[{id:"casa & jardim",name:"Casa & Jardim"}],cards:[{closeDay:5}]},budgets:{},bills:[{id:"c'1",name:"Luz",expectedAmount:10,dueDay:5,cat:"casa & jardim",startDate:"2026-01"}]}))`);
  assert.equal(run(`m.categories.find(c=>c.id===m.transactions[0].cat).name`),"Casa & Jardim");
  assert.equal(run(`m.bills[0].id===m.transactions[0].billId`),true);
});
