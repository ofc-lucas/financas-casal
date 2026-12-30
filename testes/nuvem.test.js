const {test}=require("node:test"),assert=require("node:assert/strict");
const {abrirApp}=require("./app.js");
// Sem Firebase: guarda em "gravado" o que seria enviado. Só dados inventados.
function nuvem(){
  const app=abrirApp();
  app.run(`render=()=>{};var gravado=new Map(),lotes=0;
  cloud.items={doc:k=>k};cloud.db={batch(){const w=[];return{set:(k,d)=>w.push([k,d]),delete:k=>w.push([k,null]),commit:async()=>{lotes++;w.forEach(([k,d])=>d?gravado.set(k,d):gravado.delete(k))}}}};
  criar({});criar({count:"3"});applyChanges();var local=storage.read();
  var chega=(docs,meta={})=>receiveCloud({metadata:{hasPendingWrites:false,fromCache:false,...meta},size:docs.size,docs:[...docs].map(([id,d])=>({id,data:()=>d}))});
  var base=stateToDocs(S);cloud.state="loading";chega(base);var mesmos=(a,b)=>JSON.stringify(CLOUD_LISTS.map(n=>a[n]))===JSON.stringify(CLOUD_LISTS.map(n=>b[n]))`);
  return app.run;
}

test("base vira documentos e volta igual, na mesma ordem",()=>{
  const run=nuvem();
  assert.equal(run(`cloud.state+"|"+mesmos(S,validateState(JSON.parse(local)))+"|"+cloud.broken.length`),"ready|true|0");
  assert.equal(run(`[...base.keys()].every(k=>/^[^/]+$/.test(k))`),true);
});

test("só o que mudou é enviado, e a base do navegador não muda",()=>{
  const run=nuvem();
  run(`var antes=S.transactions.length;criar({description:"nova"})`);
  assert.equal(run(`S.transactions.length-antes`),1);
  assert.equal(run(`gravado.size+"|"+lotes`),"1|1");
  assert.equal(run(`JSON.parse([...gravado.values()][0].json).description`),"nova");
  assert.equal(run(`storage.read()===local`),true);
  assert.equal(run(`docsToState(cloud.docs,{}).state.transactions.at(-1).description`),"nova");
});

test("tema fica no aparelho; Pix e meios de pagamento vão para a nuvem",()=>{
  const run=nuvem();
  run(`toggleDark()`);
  assert.equal(run(`gravado.size+"|"+JSON.parse(storage.readDevice()).dark`),"0|true");
  run(`applyChanges([setField("settings",{...S.settings,pix:"chave-ficticia"}),setField("methods",["Pix"])])`);
  assert.equal(run(`[...gravado.keys()].sort().join()`),"campo~methods,campo~pix");
  assert.equal(run(`storage.readDevice().includes("ficticia")`),false);
});

test("mudança do outro aparelho aparece; com janela aberta, espera",()=>{
  const run=nuvem();
  run(`var outro=new Map(cloud.docs),k="people~p1";outro.set(k,{...outro.get(k),json:JSON.stringify({...S.people[0],name:"Ana"})});$("#modal").open=true;chega(outro)`);
  assert.equal(run(`S.people[0].name`),"Pessoa 1");
  run(`$("#modal").open=false;showReceived()`);
  assert.equal(run(`S.people[0].name`),"Ana");
});

test("registro que contradiz outro sai das contas, sem travar nem sumir da nuvem",()=>{
  const run=nuvem();
  run(`var d=new Map(cloud.docs);d.set("transactions~ruim",{pos:999,json:JSON.stringify({...S.transactions[0],id:"ruim",account:"conta-apagada",payment:undefined,description:"<b>x</b>"})});
  d.set("cards~x",{pos:1,json:"{quebrado"});var n=S.transactions.length;chega(d)`);
  assert.equal(run(`cloud.state+"|"+(S.transactions.length===n)+"|"+cloud.broken.map(b=>b.key).sort().join()`),"ready|true|cards~x,transactions~ruim");
  assert.equal(run(`cloudNotice().includes("<b>x")`),false);
  run(`removeBroken()`);
  assert.equal(run(`cloud.docs.has("transactions~ruim")||cloud.docs.has("cards~x")`),false);
  assert.equal(run(`S.transactions.length===n`),true);
});

test("sem a marca final ou de outra versão, a base não é usada nem alterada",()=>{
  const run=nuvem();
  run(`var d=new Map(cloud.docs);d.delete(CLOUD_MARK);chega(d)`);
  assert.equal(run(`cloud.state+"|"+applyChanges([del("cards","c1")]).ok`),"partial|false");
  run(`chega(new Map())`);assert.equal(run(`cloud.state`),"empty");
  run(`chega(new Map(),{fromCache:true})`);assert.equal(run(`cloud.state`),"loading");
  run(`d.set(CLOUD_MARK,{json:"99",pos:0});chega(d)`);assert.equal(run(`cloud.state`),"version");
});
