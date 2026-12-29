const {test}=require("node:test"),assert=require("node:assert/strict");
const {abrirApp}=require("./app.js");
// Nenhuma chamada real: fetch é substituído e a chave é inventada.
function claude(respostas){
  const app=abrirApp();
  app.run(`var pedidos=[],respostas=${JSON.stringify(respostas)},avisos=[];render=()=>{};announce=()=>{};toast=t=>avisos.push(t);
  globalThis.AbortController=class{abort(){}};
  fetch=async(url,o)=>{pedidos.push({url,headers:o.headers,body:o.body&&JSON.parse(o.body)});const [status,dados]=respostas.shift();return {ok:status<400,status,json:async()=>dados}};
  S.settings={...S.settings,aiProvider:"anthropic",aiModel:"claude-teste"};sessionKeys.anthropic="chave-falsa";
  var perguntar=async t=>{$("#chatInput").value=t;await sendChat();return ui.chat.at(-1).content}`);
  return app;
}
const texto=t=>({stop_reason:"end_turn",content:[{type:"thinking",thinking:""},{type:"text",text:t}]});

test("Claude recebe resumo e conversa, e só o texto da resposta aparece",async()=>{
  const app=claude([[200,texto("Oi")]]);
  assert.equal(await app.run(`perguntar("Quanto gastei?")`),"Oi");
  const p=JSON.parse(app.run(`JSON.stringify(pedidos[0])`));
  assert.equal(p.url,"https://api.anthropic.com/v1/messages");
  assert.equal(p.headers["x-api-key"],"chave-falsa");
  assert.deepEqual(p.body.messages,[{role:"user",content:"Quanto gastei?"}]);
  assert.match(p.body.system,/assistente financeiro/);
  // A chave não vai para os dados salvos.
  app.run(`applyChanges()`);
  assert.equal(app.run(`(storage.read()+JSON.stringify(S)).includes("chave-falsa")`),false);
});

test("erros aparecem em português e não entram na próxima pergunta",async()=>{
  const app=claude([[401,{error:{message:"invalid x-api-key"}}],[400,{error:{message:"Your credit balance is too low"}}],[200,{stop_reason:"refusal",content:[]}],[200,texto("Certo")]]);
  assert.match(await app.run(`perguntar("a")`),/chave recusada/);
  assert.match(await app.run(`perguntar("b")`),/sem créditos/);
  assert.match(await app.run(`perguntar("c")`),/preferiu não responder/);
  assert.equal(await app.run(`perguntar("d")`),"Certo");
  assert.equal(app.run(`pedidos[3].body.messages.some(m=>m.role==="assistant")`),false);
});

test("conversa longa continua começando por uma pergunta",async()=>{
  const app=claude(Array.from({length:9},(_,j)=>[200,texto("r"+j)]));
  for(let j=0;j<9;j++)await app.run(`perguntar("p${j}")`);
  assert.equal(app.run(`pedidos.every(p=>p.body.messages[0].role==="user"&&p.body.messages.at(-1).role==="user")`),true);
});

test("Claude é um provedor válido no backup; desconhecido volta ao padrão",()=>{
  const {run}=abrirApp(),com=p=>run(`{const b=clone(S);b.settings.aiProvider="${p}";validateState(b).settings.aiProvider}`);
  assert.equal(com("anthropic"),"anthropic");assert.equal(com("openai"),"openai");assert.equal(com("outro"),"gemini");
});
