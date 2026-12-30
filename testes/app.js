/* Carrega os scripts do index.html com uma página falsa, para os testes. Nenhum dado real é usado. */
const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const pasta=path.join(__dirname,"..");
const html=fs.readFileSync(path.join(pasta,"index.html"),"utf8");
// Mesmos arquivos e mesma ordem usados pela página.
const scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>fs.readFileSync(path.join(pasta,m[1]),"utf8"));

function abrirApp(respostaConfirm=true){
  const el=()=>({classList:{toggle(){},add(){},remove(){},contains:()=>false},style:{},addEventListener(){},setAttribute(){},focus(){},append(){},remove(){},close(){},showModal(){},open:false,hidden:false});
  const els={},guardado=new Map();
  const ctx=vm.createContext({console,crypto:globalThis.crypto,URL,TextDecoder,DecompressionStream,Blob,Response,setTimeout(){},clearTimeout(){},confirm:()=>respostaConfirm,
    localStorage:{getItem:k=>guardado.get(k)??null,setItem:(k,v)=>guardado.set(k,v),removeItem:k=>guardado.delete(k)},
    sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},navigator:{onLine:true},window:{addEventListener(){},scrollTo(){}},
    document:{documentElement:{outerHTML:""},body:el(),createElement:el,addEventListener(){},querySelector:s=>els[s]??=el(),querySelectorAll:()=>[]}});
  const run=code=>vm.runInContext(code,ctx);
  // Data fixa: 28/12/2026, para o resultado não depender do dia em que o teste roda.
  run(`globalThis.Date=class extends Date{constructor(...a){a.length?super(...a):super(2026,11,28,12)}}`);
  scripts.forEach(run);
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
module.exports={abrirApp};
