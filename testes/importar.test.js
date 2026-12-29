const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {abrirApp}=require("./app.js");
// Todos os nomes e valores são inventados. Hoje é 28/12/2026.
const abas=[{name:"NOVEMBRO26",rows:[
  ["CARTÕES",,,,"DESPESAS DIVERSAS"],
  ["ELO 01/11/2026",,,,"EMPRESA","DIA","PARCELA","VALOR"],
  ["LOJA","PARCELA","VALOR",,"Vivo",5,"FIXO",-50],
  ["TOTALFIT",,-100,,"Pix RecebidoRem: Bia Souza 10/11",,,30],
  ["FOGAO","02/03",-200,"Bia","Salario",,,3000],
  ["CAMISA",,-80,"BIA","Emprest Pessoal",,,500],
  ["CAMISA",,80,"Bia","TOTAL GERAL:",,,3480],
  ["SUBTOTAL:",,-300],["TOTAL GERAL:",,-300],
  ["ELO 01/11/2026 CAIO"],["LOJA","PARCELA","VALOR"],["TOTALFIT",,-100],["TOTAL GERAL:",,-100]]},
  {name:"Notas",rows:[["qualquer coisa"]]}];
const lado=[{name:"Contas",rows:[
  [,"Saldo em conta",,900],[,"Salário (5ª dia)",,2000,,"Salário (Dia 20)",,1500,1600],
  [,"NOVEMBRO - 2026",,370,,"DEZEMBRO_2026",,350,360],
  [,"Dividas Fixas","Venc.","Valor",,"Dividas Fixas","Venc.","Previsto","Valor"],
  [,"IPVA 3/5",19,270,,"IPVA 4/5",19,250,260],[,"-",,0],
  [,"Cartão","Fecha: 25 / Vence: 1",,,"Cartão","Fecha: 25 / Vence: 1"],
  [,"Parcelado",,"Valor",,"Parcelado","Nº","Previsto","Valor"],
  [,"Sofá 01/10",,100,,"Sofá","2026-10-02",100,100],[,"Total cartão",,100,,"Total cartão",,100,100]]}];
function abrir(abas,opcoes=""){
  const app=abrirApp();app.run(`S.accounts[0].opening=100000;applyChanges();render=()=>{};
  startImport("x.xlsx",parseWorkbook(${JSON.stringify(abas).replace(/\bnull\b/g,"undefined")}));${opcoes};
  var plano=()=>importPlan(importing);var importar=()=>applyChanges(importChanges(importing,plano()))`);
  app.ver=f=>JSON.parse(app.run(`JSON.stringify(${f})`));return app;
}
const saldos=`[S.accounts.map(a=>balance(a.id)),obligationsBetween("0000-01","2027-12"),cashForecast("2026-12"),receivables()]`;

test("uma aba por mês: lê cartões e despesas e confere os totais escritos na planilha",()=>{
  const app=abrir(abas);
  assert.deepEqual(app.ver(`importing.checks.map(c=>[c.part,c.got===c.expected])`),[["Cartões",true],["Despesas diversas",true]]);
  assert.deepEqual(app.ver(`importing.skipped`),["Notas"]);
  assert.deepEqual(app.ver(`plano().map(r=>[r.description,r.kind,r.amount,r.date,r.n,r.who,r.reason])`),[
    ["TOTALFIT","expense",10000,"2026-11-01",0,"Caio",""],
    ["FOGAO","expense",20000,"2026-11-01",2,"Bia",""],
    ["CAMISA","expense",8000,"2026-11-01",0,"Bia","cancelled"],
    ["CAMISA","income",8000,"2026-11-01",0,"Bia","cancelled"],
    ["Vivo","expense",5000,"2026-11-05",0,"",""],
    ["Pix recebido de Bia Souza 10/11","income",3000,"2026-11-10",0,"","payback"],
    ["Salario","income",300000,"2026-11-01",0,"",""],
    ["Emprest Pessoal","income",50000,"2026-11-01",0,"","loan"]]);
});

test("abas antigas, com despesa positiva, são lidas com o sinal certo",()=>{
  const app=abrir([{name:"MAIO21",rows:[["ELO 01/05/2021",,,,"EMPRESA","DIA","PARCELA","VALOR"],["PADARIA",,30,,"Vivo",1,"FIXO",60],[,,,,"Rendimentos",,,-2],["SUBTOTAL:",,30]]}]);
  assert.deepEqual(app.ver(`plano().map(r=>[r.description,r.kind,r.amount])`),[["PADARIA","expense",3000],["Vivo","expense",6000],["Rendimentos","income",200]]);
});

test("meses lado a lado: usa o realizado, o vencimento e a parcela, mesmo se o Excel a trocou por data",()=>{
  const app=abrir(lado);
  assert.deepEqual(app.ver(`importing.checks.map(c=>c.got===c.expected)`),[true,true]);
  assert.deepEqual(app.ver(`plano().map(r=>[r.description,r.kind,r.amount,r.date,r.n,r.total,r.card,r.past])`),[
    ["Salário (5ª dia)","income",200000,"2026-11-05",0,0,"",true],
    ["IPVA","expense",27000,"2026-11-19",3,5,"",true],["Sofá","expense",10000,"2026-11-01",1,10,"Cartão",true],
    ["Salário (Dia 20)","income",160000,"2026-12-20",0,0,"",false],
    ["IPVA","expense",26000,"2026-12-19",4,5,"",false],["Sofá","expense",10000,"2026-12-01",2,10,"Cartão",false]]);
});

test("histórico entra nos gastos do mês e não muda saldo, pendências, faturas nem cobranças",()=>{
  const app=abrir(abas);
  app.run(`importing=null;criar({mode:"credit",card:"c1"});startImport("x",parseWorkbook(${JSON.stringify(abas)}))`.replace(/\bnull,/g,"undefined,"));
  const antes=app.ver(saldos),registros=app.run(`JSON.stringify(S.transactions)`);
  app.run(`importar()`);
  assert.deepEqual(app.ver(saldos),antes);
  assert.equal(app.run(`JSON.stringify(S.transactions.filter(t=>!t.batch))`),registros);
  // Só o gasto do casal: Fogão é da Bia e Totalfit é do Caio.
  assert.equal(app.run(`sum(spentIn("2026-11"))`),5000);
  assert.equal(app.run(`S.cards.at(-1).name+"|"+S.debtors.map(d=>d.name).join()`),"ELO|Caio,Bia");
  assert.equal(app.run(`validateState(S);S.transactions.filter(t=>t.past).every(t=>status(t)==="paid")`),true);
  // Pagar em lote e editar não transformam histórico em saída de caixa.
  app.run(`payExpense(S.transactions.at(-1).id)`);
  assert.deepEqual(app.ver(saldos),antes);
});

test("importar de novo não duplica; desfazer devolve a base",()=>{
  const app=abrir(abas);const antes=app.run(`JSON.stringify([S.transactions,S.imports])`);
  app.run(`importar();startImport("x",parseWorkbook(${JSON.stringify(abas)}))`.replace(/\bnull,/g,"undefined,"));
  assert.deepEqual(app.ver(`plano().filter(r=>r.on).map(r=>r.description)`),[]);
  assert.equal(app.run(`plano().filter(r=>r.reason==="repeated").length`),4);
  app.run(`undoImport(S.imports[0].id)`);
  assert.equal(app.run(`JSON.stringify([S.transactions,S.imports])`),antes);
});

test("valor igual no mesmo mês é apontado como parecido, e a pessoa decide",()=>{
  const app=abrirApp();app.run(`criar({amount:"50,00",date:"2026-11-20",due:"2026-11-20",description:"Celular"});
  startImport("x",parseWorkbook(${JSON.stringify(abas)}));var r=importPlan(importing).find(r=>r.description==="Vivo")`.replace(/\bnull,/g,"undefined,"));
  assert.equal(app.run(`r.reason+r.like+r.on`),"similarCelularfalse");
  // Se a planilha é da outra pessoa, o mesmo valor é coincidência.
  assert.equal(app.run(`importing.person="p2";importPlan(importing).find(r=>r.description==="Vivo").reason`),"");
  app.run(`importing.person="p1"`);
  assert.equal(app.run(`importing.picked.set(r.key,true);importPlan(importing).find(r=>r.description==="Vivo").on`),true);
});

test("depois do mês pago entra como lançamento normal, com as parcelas que faltam ligadas",()=>{
  const app=abrir(lado,`importing.rest=true;importing.from="2026-12"`);
  app.run(`importar()`);
  assert.equal(app.run(`S.transactions.some(t=>t.past)`),false);
  assert.deepEqual(app.ver(`S.transactions.filter(t=>t.description==="Sofá").map(t=>[t.installN,t.invoiceMY,!!t.group])`),
    Array.from({length:9},(_,j)=>[j+2,j?`2027-${String(j).padStart(2,"0")}`:"2026-12",true]));
  assert.equal(app.run(`invoice("c1","2027-03").total`),10000);
  assert.equal(app.run(`S.transactions.filter(t=>t.description==="IPVA").map(t=>t.due).join()`),"2026-12-19,2027-01-19");
  assert.equal(app.run(`balance("wallet")`),260000);
});

test("mudar o saldo: parte do saldo da planilha, paga no vencimento e chega ao mesmo final",()=>{
  const app=abrir(lado,`S.accounts[0].opening=0;importing.to="2026-11"`);const antes=app.run(`JSON.stringify([S.accounts,S.transactions,S.invoicePayments,S.imports])`);
  assert.equal(app.run(`importing.settle`),"cash");
  // 900 + 2.000 − 370 = 2.530, visto antes de confirmar.
  assert.deepEqual(app.ver(`importBalances(importChanges(importing,plano()))`),[{id:"wallet",before:0,after:253000}]);
  app.run(`importar();validateState(S)`);
  assert.equal(app.run(`balance("wallet",today())`),253000);
  assert.deepEqual(app.ver(`(({result,start,cashIn,cashOut,end})=>[result,start,cashIn,cashOut,end])(monthClosing("2026-11"))`),[163000,90000,200000,37000,253000]);
  assert.equal(app.run(`S.transactions.some(t=>t.past)||obligationsBetween("0000-01","2026-11").length>0`),false);
  // O mês seguinte continua do saldo que já existe, sem somar o da planilha de novo.
  app.run(`startImport("x",parseWorkbook(${JSON.stringify(lado)}));importing.from="2026-12"`.replace(/\bnull,/g,"undefined,"));
  assert.equal(app.run(`importOpening(importing,plano())`),0);
  app.run(`undoImport(S.imports[0].id)`);
  assert.equal(JSON.stringify(app.ver(`[S.accounts,S.transactions,S.invoicePayments,S.imports]`).slice(1)),JSON.stringify(JSON.parse(antes).slice(1)));
  assert.equal(app.run(`balance("wallet")`),0);
});

test("mudar o saldo: sem espaço no navegador, o saldo inicial também volta",()=>{
  const app=abrir(lado,"S.accounts[0].opening=0;applyChanges()");const antes=app.run(`JSON.stringify(S)`);
  app.run(`var gravar=storage.write;storage.write=r=>{if(r.length>${antes.length+50})throw Error("cheio");gravar(r)};confirmImport()`);
  assert.deepEqual(app.ver("S"),JSON.parse(antes));
});

test("se não couber no navegador, nada fica pela metade",()=>{
  const app=abrir(abas);const antes=app.run(`JSON.stringify(S)`);
  app.run(`var gravar=storage.write;storage.write=r=>{if(r.length>${antes.length+50})throw Error("cheio");gravar(r)};confirmImport()`);
  assert.equal(app.run(`JSON.stringify(S)`),antes);
  assert.equal(app.run(`unsaved`),"");
});

test("modelo: abre o arquivo publicado, não lê os exemplos e entende o preenchimento",async()=>{
  const app=abrirApp(),b=fs.readFileSync(path.join(__dirname,"..","modelo-importacao.xlsx"));
  app.run(`var ler=b=>readWorkbook(b).then(s=>{abas=s});var abas`);
  await app.run(`ler`)(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
  assert.equal(app.run(`abas.map(a=>a.name).join()`),"Como preencher,Lançamentos,Exemplos,Listas");
  assert.equal(app.run(`parseWorkbook(abas).rows.length`),0);
  app.run(`startImport("m.xlsx",parseWorkbook([abas[2]]));importing.cardMap.set("CARTAO EXEMPLO","c1");applyChanges(importChanges(importing,importPlan(importing)))`);
  // A última linha da aba é só um aviso.
  assert.equal(app.run(`importing.errors.length`),1);
  const linhas=app.lista(`t=>[t.description,t.date,t.invoiceMY||t.due||"",t.past||false,t.installN||0]`);
  assert.deepEqual(linhas.slice(2),[["Conta de luz","2025-03-10","2025-03-20",true,0],["Geladeira","2025-01-15","2025-02",true,1],["Geladeira","2025-02-15","2025-03",true,2],
    ["Curso online","2027-01-04","2027-01-15",false,1],["Tênis da Ana","2025-02-12","2025-02",true,1],["Jantar em família","2025-02-20","2025-03",true,0]]);
  assert.deepEqual(JSON.parse(app.run(`JSON.stringify(S.transactions.slice(-2).map(t=>t.shares.map(x=>[debtorName(x.debtor),x.amount])))`)),
    [[["Ana",18000]],[["Ana",10000],["Bia",10000],["Caio",10000]]]);
  assert.equal(app.run(`validateState(S);S.debtors.length`),3);
});

test("modelo: linha com erro é apontada pelo número e não entra; texto da planilha não vira código",()=>{
  const app=abrir([{name:"Lançamentos",rows:[["Data *","Descrição *","Valor (R$) *","Tipo","Situação","Vencimento","Cartão","Conta","Parcela","Categoria","Quem","Outras pessoas","Divisão"],
    ["31/02/2026","a",1],["01/02/2026","<img src=x>","1.250,50",,,,"\"><b>x",,,,,"'<i>"],["01/02/2026","c",-3],["01/02/2026","d",3,,,,,,"3 de dez"],["2026-02-01","",5]]}]);
  assert.deepEqual(app.ver(`importing.errors.map(x=>x.slice(0,8))`),["Linha 2:","Linha 4:","Linha 5:","Linha 6:"]);
  assert.equal(app.run(`plano()[0].amount`),125050);
  assert.doesNotMatch(app.run(`viewImports()`),/<img|<b>x|<i>/);
  assert.throws(()=>app.run(`parseWorkbook([{name:"x",rows:[["nada"]]}])`),/Não reconheci/);
});
