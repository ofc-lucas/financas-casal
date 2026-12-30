"use strict";
/* Dados do app. S guarda tudo o que está cadastrado: as telas leem S, mas só este arquivo altera.
   Para mudar algo, a tela monta uma lista de mudanças com put, del e setField e a entrega a
   save ou commit (interface.js), que chamam applyChanges. Este arquivo não mexe na tela. */

let S = fresh();

/* Gravação segura.
   lastRaw: último texto que esta aba leu ou gravou; se o armazenamento tiver outro, outra aba salvou depois.
   unsaved: motivo pelo qual as últimas alterações não foram gravadas; vazio se está tudo salvo.
   blocked: a base salva não pôde ser lida; nada é gravado até a pessoa escolher como recuperar.
*/
let lastRaw = null,
  unsaved = "",
  blocked = null;

/* Inclui um registro ou substitui o que tem o mesmo id. */
const put = (collection, record) => ({ type: "put", collection, record });

/* Exclui um registro pelo id. */
const del = (collection, rid) => ({ type: "del", collection, id: rid });

/* Troca um valor que não é lista de registros: settings ou methods. */
const setField = (field, value) => ({ type: "set", field, value });

/* Única porta para alterar os dados. Aplica todas as mudanças de uma vez e grava.
   Devolve {ok, message}; só há sucesso quando ok é true. */
function applyChanges(changes = []) {
  if (blocked) return { ok: false, message: "Recupere a base antes de fazer alterações." };
  if (cloudOn() && cloud.state !== "ready") return { ok: false, message: "Os dados da nuvem ainda não estão prontos." };
  const collections = new Map();
  changes.forEach((c) => {
    if (c.type === "set") {
      S[c.field] = c.value;
      return;
    }
    // null marca exclusão.
    if (!collections.has(c.collection)) collections.set(c.collection, new Map());
    if (c.type === "put") collections.get(c.collection).set(c.record.id, c.record);
    else collections.get(c.collection).set(c.id, null);
  });
  collections.forEach((byId, name) => {
    const known = new Set(S[name].map((x) => x.id));
    S[name] = [
      ...S[name].map((x) => (byId.has(x.id) ? byId.get(x.id) : x)),
      ...[...byId.values()].filter((x) => x && !known.has(x.id)),
    ].filter(Boolean);
  });
  return cloudOn() ? sendChanges(changes) : persist();
}

function persist() {
  try {
    const stored = storage.read();
    if (stored !== null && stored !== lastRaw) {
      if (unsaved) {
        unsaved = "Outra aba também alterou os dados. Exporte um backup desta aba e depois recarregue a página.";
        return { ok: false };
      }
      adoptStored(stored);
      return {
        ok: false,
        message:
          "Os dados mudaram em outra aba. Esta tela foi atualizada e sua última alteração não foi aplicada: faça-a novamente.",
      };
    }
    writeState(S);
    return { ok: true };
  } catch (e) {
    unsaved = "O navegador recusou a gravação (" + e.message + "). Exporte um backup antes de fechar esta página.";
    return { ok: false };
  }
}

function writeState(next) {
  const raw = JSON.stringify(next);
  storage.write(raw);
  lastRaw = raw;
  blocked = null;
  unsaved = "";
}

/* Passa a usar o texto salvo; se for inválido, bloqueia em vez de sobrescrever. */
function adoptStored(raw) {
  lastRaw = raw;
  try {
    S = validateState(JSON.parse(raw));
    blocked = null;
  } catch (e) {
    S = fresh();
    blocked = { raw, message: e.message };
  }
}

/* Lê a base salva. Devolve true se havia uma versão diferente da que está na tela. */
function loadStored() {
  if (cloudOn()) return false;
  const stored = storage.read();
  if (stored === null || stored === lastRaw) return false;
  adoptStored(stored);
  return true;
}

/* Troca a base inteira, guardando antes a atual. Base ilegível vai para um lugar próprio.
   Grava a nova antes de trocar a que está em memória. */
function replaceState(next) {
  if (blocked) storage.writeDamaged(blocked.raw);
  else storage.writePrevious(unsaved ? JSON.stringify(S) : (storage.read() ?? JSON.stringify(S)));
  writeState(next);
  S = next;
}

function damagedCopy() {
  try {
    return blocked?.raw ?? storage.readDamaged();
  } catch (e) {
    return null;
  }
}

function account(a) {
  return S.accounts.find((x) => x.id === a);
}

function person(p) {
  return S.people.find((x) => x.id === p);
}

function card(c) {
  return S.cards.find((x) => x.id === c);
}

function category(c) {
  return S.categories.find((x) => x.id === c);
}

function debtor(d) {
  return S.debtors.find((x) => x.id === d);
}

const debtorName = (d) => debtor(d)?.name || "Pessoa removida";

const pn = (p) => person(p)?.name || "Terceiro";

const an = (a) => account(a)?.name || "Conta removida";

const cn = (c) => card(c)?.name || "Cartão removido";

const catn = (c) => category(c)?.name || "Sem categoria";
