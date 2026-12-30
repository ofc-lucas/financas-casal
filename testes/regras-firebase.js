"use strict";
/* Testa firestore.rules no emulador oficial, só com dados inventados. Precisa de Java e não usa o projeto real:
   npx firebase-tools emulators:exec --only firestore --project demo-financas "node testes/regras-firebase.js" */
const assert = require("node:assert/strict");

const base = `http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/demo-financas/databases/(default)/documents/`;
const parte = (x) => Buffer.from(JSON.stringify(x)).toString("base64url");
// O emulador aceita identidade sem assinatura; o Firebase de verdade, não.
const conta = (uid) => {
  const agora = Math.floor(Date.now() / 1000);
  const dados = { sub: uid, user_id: uid, aud: "demo-financas", iss: "https://securetoken.google.com/demo-financas" };
  return `${parte({ alg: "none", typ: "JWT" })}.${parte({ ...dados, iat: agora, exp: agora + 3600 })}.`;
};
const DONO = "owner"; // administrador do emulador, equivale ao painel

async function pedir(token, metodo, caminho) {
  const r = await fetch(base + caminho, {
    method: metodo,
    headers: { "Content-Type": "application/json", ...(token && { Authorization: "Bearer " + token }) },
    body: metodo === "PATCH" ? JSON.stringify({ fields: { valor: { integerValue: "100" } } }) : undefined,
  });
  return r.status;
}

(async () => {
  const p1 = conta("pessoa1"),
    p2 = conta("pessoa2"),
    estranho = conta("estranho"),
    item = "casas/casal/dados/transactions/itens/t1",
    lista = "casas/casal/dados/transactions/itens",
    membro = "casas/casal/membros/";
  for (const uid of ["pessoa1", "pessoa2"]) assert.equal(await pedir(DONO, "PATCH", membro + uid), 200);
  assert.equal(await pedir(DONO, "PATCH", "casas/outra/membros/estranho"), 200);

  const casos = [
    ["membro grava", p1, "PATCH", item, 200],
    ["o outro membro lê", p2, "GET", item, 200],
    ["o outro membro lista", p2, "GET", lista, 200],
    ["o outro membro altera", p2, "PATCH", item, 200],
    ["membro confere que é membro", p1, "GET", membro + "pessoa1", 200],
    ["sem login não lê", "", "GET", item, 403],
    ["sem login não lista", "", "GET", lista, 403],
    ["sem login não grava", "", "PATCH", item, 403],
    ["terceira conta não lê", estranho, "GET", item, 403],
    ["terceira conta não lista", estranho, "GET", lista, 403],
    ["terceira conta não grava", estranho, "PATCH", item, 403],
    ["terceira conta não apaga", estranho, "DELETE", item, 403],
    ["terceira conta não entra na lista de membros", estranho, "PATCH", membro + "estranho", 403],
    ["terceira conta não vê quem é membro", estranho, "GET", membro + "pessoa1", 403],
    ["membro não inclui outra conta", p1, "PATCH", membro + "estranho", 403],
    ["membro não remove o outro", p1, "DELETE", membro + "pessoa2", 403],
    ["membro não lista os membros", p1, "GET", "casas/casal/membros", 403],
    ["membro não entra em outra casa", p1, "GET", "casas/outra/dados/transactions/itens", 403],
    ["fora do previsto é negado", p1, "PATCH", "qualquer/coisa", 403],
    ["membro apaga", p1, "DELETE", item, 200],
  ];
  let falhas = 0;
  for (const [nome, token, metodo, caminho, esperado] of casos) {
    const status = await pedir(token, metodo, caminho);
    if (status !== esperado) falhas++;
    console.log(`${status === esperado ? "ok" : "FALHOU"} - ${nome} (${status})`);
  }
  console.log(`${casos.length - falhas} de ${casos.length} certos`);
  process.exitCode = falhas ? 1 : 0;
})();
