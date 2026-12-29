"use strict";
/* Dados do app: formato da base, leitura, gravação, validação, backup e migração.
   S guarda tudo o que está cadastrado. É o único arquivo que acessa o localStorage. */

const KEY = "financas_pro5_state";

const VERSION = 5;

const DEFAULT_CATEGORIES = [
  ["Moradia", 200000],
  ["Alimentação", 150000],
  ["Supermercado", 100000],
  ["Transporte", 80000],
  ["Saúde", 50000],
  ["Educação", 50000],
  ["Lazer", 60000],
  ["Assinaturas", 30000],
  ["Vestuário", 40000],
  ["Outros", 30000],
];

function fresh() {
  return {
    version: VERSION,
    people: [
      { id: "p1", name: "Pessoa 1" },
      { id: "p2", name: "Pessoa 2" },
    ],
    accounts: [{ id: "wallet", name: "Carteira", person: "p1", opening: 0 }],
    cards: [],
    methods: ["Pix", "Débito", "Dinheiro", "Boleto", "Transferência"],
    categories: DEFAULT_CATEGORIES.map(([name, budget]) => ({ id: id(), name, budget })),
    transactions: [],
    bills: [],
    invoicePayments: [],
    goals: [],
    assets: [],
    projects: [],
    settings: { dark: false, aiProvider: "gemini", aiModel: "", aiEndpoint: "" },
  };
}

let S = fresh();

/* Gravação segura.
   lastRaw: último texto que esta aba leu ou gravou; se o navegador tiver outro, outra aba salvou depois.
   unsaved: há alterações na tela que o navegador recusou gravar.
   blocked: a base salva não pôde ser lida; nada é gravado até a pessoa escolher como recuperar.
*/
const KEY_PREVIOUS = KEY + "_previous",
  KEY_DAMAGED = KEY + "_damaged";

let lastRaw = null,
  unsaved = false,
  blocked = null;

function setUnsaved(message = "") {
  unsaved = !!message;
  const n = $("#saveNotice");
  n.hidden = !unsaved;
  n.innerHTML = unsaved
    ? `<strong>⚠️ Suas últimas alterações NÃO foram salvas.</strong> ${esc(message)}<div class="row"><button onclick="save('Alterações salvas.')">Tentar salvar de novo</button><button onclick="exportJSON()">Exportar backup</button></div>`
    : "";
}

function writeState(next) {
  const raw = JSON.stringify(next);
  localStorage.setItem(KEY, raw);
  lastRaw = raw;
  blocked = null;
  setUnsaved();
}

/* Só avisa sucesso quem recebe true daqui. */
function persist() {
  if (blocked) {
    toast("Recupere a base antes de fazer alterações.", true);
    return false;
  }
  try {
    const stored = localStorage.getItem(KEY);
    if (stored !== null && stored !== lastRaw) {
      if (unsaved) {
        setUnsaved("Outra aba também alterou os dados. Exporte um backup desta aba e depois recarregue a página.");
        return false;
      }
      adoptStored(stored);
      toast(
        "Os dados mudaram em outra aba. Esta tela foi atualizada e sua última alteração não foi aplicada: faça-a novamente.",
        true,
      );
      return false;
    }
    writeState(S);
    return true;
  } catch (e) {
    setUnsaved("O navegador recusou a gravação (" + e.message + "). Exporte um backup antes de fechar esta página.");
    return false;
  }
}

function save(text = "") {
  const ok = persist();
  render();
  if (ok && text) toast(text);
  return ok;
}

function commit(text = "Salvo.") {
  const ok = persist();
  closeModal();
  render();
  if (ok) toast(text);
}

/* Passa a usar o texto salvo no navegador; se for inválido, bloqueia em vez de sobrescrever. */
function adoptStored(raw) {
  lastRaw = raw;
  try {
    S = validateState(JSON.parse(raw));
    blocked = null;
  } catch (e) {
    S = fresh();
    blocked = { raw, message: e.message };
  }
  const ids = new Set(S.transactions.map((t) => t.id));
  ui.selected.forEach((tid) => {
    if (!ids.has(tid)) ui.selected.delete(tid);
  });
}

/* Acompanha gravações de outras abas. Com um cadastro aberto, espera ele ser fechado. */
function syncFromOtherTab() {
  if (unsaved || $("#modal").open) return;
  let stored;
  try {
    stored = localStorage.getItem(KEY);
  } catch (e) {
    return;
  }
  if (stored === null || stored === lastRaw) return;
  adoptStored(stored);
  render();
  if (!blocked) toast("Dados atualizados: houve alteração em outra aba.");
}

/* Antes de trocar a base inteira, guarda a atual. Base ilegível vai para uma chave própria. */
function backupCurrent() {
  if (blocked) localStorage.setItem(KEY_DAMAGED, blocked.raw);
  else
    localStorage.setItem(KEY_PREVIOUS, unsaved ? JSON.stringify(S) : (localStorage.getItem(KEY) ?? JSON.stringify(S)));
}

function damagedCopy() {
  try {
    return blocked?.raw ?? localStorage.getItem(KEY_DAMAGED);
  } catch (e) {
    return null;
  }
}

function downloadDamaged() {
  const raw = damagedCopy();
  if (raw === null) {
    toast("Não há cópia danificada.", true);
    return;
  }
  download(raw, `financas_v5_danificado_${today()}.json`, "application/json");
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

const pn = (p) => person(p)?.name || "Terceiro";

const an = (a) => account(a)?.name || "Conta removida";

const cn = (c) => card(c)?.name || "Cartão removido";

const catn = (c) => category(c)?.name || "Sem categoria";

function upsert(collection, record) {
  const index = S[collection].findIndex((x) => x.id === record.id);
  if (index < 0) S[collection].push(record);
  else S[collection][index] = record;
}

/* IA: consentimento explícito, chave de sessão, sem fallback entre provedores.
   Backend opcional deve aceitar {provider,model,context,messages} e devolver {text}.
*/
/* HTTPS para qualquer servidor; HTTP somente no próprio computador. */
function validEndpoint(text) {
  try {
    const u = new URL(text);
    return (
      !u.username &&
      !u.password &&
      (u.protocol === "https:" || (u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname)))
    );
  } catch (e) {
    return false;
  }
}

function exportJSON() {
  download(
    JSON.stringify({ version: VERSION, exportedAt: new Date().toISOString(), state: S }, null, 2),
    `financas_v5_${today()}.json`,
    "application/json",
  );
  toast("Backup exportado, sem chaves de API.");
}

/* Validação de importação e migração v3/v4.
   Pagamentos antigos em cartão são convertidos em pagamentos de fatura.
   Métodos antigos viram meios; são criadas contas migradas para seus saldos.
*/
/* IDs entram em atributos e comandos da página; por isso não podem conter aspas, <, > ou \. */
const SAFE_ID = /^[\p{L}\p{N} _.:-]{1,120}$/u;

const safeId = (v) => typeof v === "string" && SAFE_ID.test(v);

/* Usado só na migração: troca caracteres proibidos sempre do mesmo jeito, mantendo os vínculos. */
const cleanId = (v) =>
  safeId(String(v))
    ? String(v)
    : Array.from(String(v), (c) => (SAFE_ID.test(c) ? c : "_" + c.codePointAt(0).toString(16)))
        .join("")
        .slice(0, 120) || id();

function validateState(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Error("Base inválida.");
  const out = clone(raw);
  if (out.version !== VERSION) throw Error("Versão de base não suportada.");
  const names = [
    "people",
    "accounts",
    "cards",
    "categories",
    "transactions",
    "bills",
    "invoicePayments",
    "goals",
    "assets",
    "projects",
  ];
  names.forEach((name) => {
    if (!Array.isArray(out[name])) throw Error("Coleção inválida: " + name);
    const ids = new Set();
    out[name].forEach((x) => {
      if (!x || typeof x !== "object" || !safeId(x.id) || ids.has(x.id))
        throw Error("ID inválido ou duplicado em " + name);
      ids.add(x.id);
    });
  });
  const has = (name, rid) => out[name].some((x) => x.id === rid);
  const integer = (v, label, negative = false) => {
    if (!Number.isSafeInteger(v) || (!negative && v < 0)) throw Error("Valor em centavos inválido: " + label);
  };
  ["people", "accounts", "cards", "categories", "bills", "goals", "assets", "projects"].forEach((name) =>
    out[name].forEach((x) => {
      if (typeof x.name !== "string" || !x.name.trim()) throw Error("Cadastro sem nome em " + name + ".");
    }),
  );
  out.accounts.forEach((a) => {
    integer(a.opening, "saldo inicial", true);
    if (!has("people", a.person)) throw Error("Titular de conta ausente.");
  });
  out.categories.forEach((c) => integer(c.budget, "orçamento"));
  out.cards.forEach((c) => {
    integer(c.limit, "limite");
    if (![c.closeDay, c.dueDay].every((n) => Number.isInteger(n) && n >= 1 && n <= 31))
      throw Error("Dias de cartão inválidos.");
  });
  const occurrences = new Set();
  out.transactions.forEach((t) => {
    integer(t.amount, "movimentação");
    if (t.amount <= 0 || !validDate(t.date) || !["expense", "income", "transfer"].includes(t.kind))
      throw Error("Movimentação inválida.");
    if (!has("people", t.person)) throw Error("Pessoa da movimentação ausente.");
    // Conferidos em qualquer tipo de movimentação, porque a tela pode exibi-los.
    if (["account", "from", "to", "cat", "card", "group", "billId", "goalId"].some((k) => t[k] && !safeId(t[k])))
      throw Error("Vínculo inválido em movimentação.");
    if (
      [t.due, t.purchaseDate].some((d) => d && !validDate(d)) ||
      [t.invoiceMY, t.billMY].some((m) => m && !validMY(m))
    )
      throw Error("Data ou mês inválido em movimentação.");
    if ([t.installN, t.installTotal].some((n) => (t.group || n !== undefined) && (!Number.isInteger(n) || n < 1)))
      throw Error("Parcela inválida.");
    if (t.kind !== "expense" && (t.card || t.payment)) throw Error("Receita ou transferência com dados de despesa.");
    if (t.kind === "income" && !has("accounts", t.account)) throw Error("Conta da receita ausente.");
    if (t.kind === "transfer" && (!has("accounts", t.from) || !has("accounts", t.to) || t.from === t.to))
      throw Error("Transferência inválida.");
    if (t.kind === "expense") {
      if (!has("categories", t.cat)) throw Error("Categoria ausente.");
      if (t.card) {
        if (!has("cards", t.card) || !validMY(t.invoiceMY)) throw Error("Fatura inválida.");
      } else if (!has("accounts", t.account)) throw Error("Conta da despesa ausente.");
      if (t.payment) {
        if (
          t.card ||
          !validDate(t.payment.date) ||
          !has("accounts", t.payment.account) ||
          !has("people", t.payment.person)
        )
          throw Error("Pagamento direto inválido.");
      }
      if (t.billId && t.billMY) {
        const k = t.billId + "|" + t.billMY;
        if (occurrences.has(k)) throw Error("Ocorrência recorrente duplicada.");
        occurrences.add(k);
      }
    }
  });
  out.invoicePayments.forEach((p) => {
    integer(p.amount, "pagamento de fatura");
    if (
      p.amount <= 0 ||
      !has("cards", p.card) ||
      !has("accounts", p.account) ||
      !has("people", p.person) ||
      !validMY(p.my) ||
      !validDate(p.date)
    )
      throw Error("Pagamento de fatura inválido.");
  });
  out.bills.forEach((b) => {
    integer(b.amount, "conta recorrente");
    if (
      !validMY(b.start) ||
      (b.end && (!validMY(b.end) || b.end < b.start)) ||
      !["monthly", "quarterly", "annual", "once"].includes(b.recurrence) ||
      !Number.isInteger(b.dueDay) ||
      b.dueDay < 1 ||
      b.dueDay > 31 ||
      !has("categories", b.cat) ||
      !has("people", b.person)
    )
      throw Error("Conta recorrente inválida.");
    if (b.count && (!Number.isInteger(b.count) || b.count < 1)) throw Error("Quantidade recorrente inválida.");
  });
  out.goals.forEach((g) => {
    integer(g.target, "meta");
    if (!has("accounts", g.account)) throw Error("Conta de meta ausente.");
    if (g.deadline && !validDate(g.deadline)) throw Error("Prazo de meta inválido.");
  });
  out.assets.forEach((a) => {
    integer(a.amount, "patrimônio");
    if (!["asset", "debt"].includes(a.kind) || !validDate(a.date)) throw Error("Patrimônio inválido.");
  });
  out.projects.forEach((p) => {
    integer(p.amount, "projeto");
    if (
      !validDate(p.start) ||
      !Number.isInteger(p.count) ||
      p.count < 1 ||
      (p.end && (!validDate(p.end) || p.end < p.start))
    )
      throw Error("Projeto inválido.");
    if (!Array.isArray(p.milestones) || p.milestones.some((m) => !m || typeof m.name !== "string"))
      throw Error("Etapas inválidas.");
  });
  for (const c of out.cards) {
    const months = [...new Set(out.transactions.filter((t) => t.card === c.id).map((t) => t.invoiceMY))];
    for (const my of months) {
      const total = sum(out.transactions.filter((t) => t.card === c.id && t.invoiceMY === my)),
        paid = sum(out.invoicePayments.filter((p) => p.card === c.id && p.my === my));
      if (paid > total) throw Error("Pagamento superior ao total de uma fatura.");
    }
    if (out.invoicePayments.some((p) => p.card === c.id && !months.includes(p.my)))
      throw Error("Pagamento de fatura sem compras.");
  }
  if (!Array.isArray(out.methods) || !out.methods.length || out.methods.some((m) => typeof m !== "string"))
    throw Error("Meios de pagamento inválidos.");
  out.settings = {
    dark: !!out.settings?.dark,
    aiProvider: out.settings?.aiProvider === "openai" ? "openai" : "gemini",
    aiModel: String(out.settings?.aiModel || ""),
    aiEndpoint: validEndpoint(out.settings?.aiEndpoint) ? out.settings.aiEndpoint : "",
  };
  return out;
}

function migrateLegacy(d) {
  if (!d || !Array.isArray(d.transactions)) throw Error("Backup não reconhecido.");
  const n = fresh(),
    cfg = d.config || {};
  n.people = [
    { id: "p1", name: cfg.p1 || "Pessoa 1" },
    { id: "p2", name: cfg.p2 || "Pessoa 2" },
  ];
  const peopleMap = new Map(n.people.map((p) => [p.name, p.id]));
  const whoId = (name) => {
    name = name || n.people[0].name;
    if (!peopleMap.has(name)) {
      const pid = id();
      n.people.push({ id: pid, name });
      peopleMap.set(name, pid);
    }
    return peopleMap.get(name);
  };
  n.accounts = [];
  n.cards = [];
  n.categories = [];
  const accountMap = new Map(),
    cardMap = new Map();
  function migratedAccount(name, pid = "p1") {
    name = name || "Conta migrada";
    const key = name + "|" + pid;
    if (!accountMap.has(key)) {
      const aid = id();
      n.accounts.push({
        id: aid,
        name: "Migrada — " + name + " — " + (n.people.find((p) => p.id === pid)?.name || ""),
        person: pid,
        opening: 0,
      });
      accountMap.set(key, aid);
    }
    return accountMap.get(key);
  }
  (cfg.cards || []).forEach((c) => {
    const cid = id();
    n.cards.push({
      id: cid,
      name: c.name || "Cartão migrado",
      person: "p1",
      closeDay: Math.min(31, Math.max(1, +c.closeDay || 15)),
      dueDay: Math.min(31, Math.max(1, +c.dueDay || 25)),
      limit: Math.max(0, cents(+c.limit || 0)),
    });
    cardMap.set(c.name, cid);
  });
  function migratedCard(name) {
    if (!cardMap.has(name)) {
      const cid = id();
      n.cards.push({ id: cid, name: name || "Cartão migrado", person: "p1", closeDay: 15, dueDay: 25, limit: 0 });
      cardMap.set(name, cid);
    }
    return cardMap.get(name);
  }
  const oldNames = {
    moradia: "Moradia",
    alimentacao: "Alimentação",
    supermercado: "Supermercado",
    transporte: "Transporte",
    saude: "Saúde",
    educacao: "Educação",
    lazer: "Lazer",
    assinaturas: "Assinaturas",
    vestuario: "Vestuário",
    beleza: "Beleza",
    pets: "Pets",
    presentes: "Presentes",
    investimentos: "Investimentos",
    outros: "Outros",
  };
  const custom = cfg.customCats || [];
  const catIds = new Set([
    ...Object.keys(oldNames),
    ...custom.map((c) => c.id),
    ...d.transactions.map((t) => t.cat),
    ...(d.bills || []).map((b) => b.cat),
  ]);
  catIds.forEach((cid) => {
    if (!cid) return;
    const c = custom.find((x) => x.id === cid);
    n.categories.push({
      id: String(cid),
      name: c?.name || oldNames[cid] || String(cid),
      budget: Math.max(0, cents(Number(d.budgets?.[cid] ?? c?.bgt ?? 0))),
    });
  });
  if (!n.categories.length) n.categories = [{ id: "outros", name: "Outros", budget: 0 }];
  n.methods = [...new Set(["Pix", "Débito", "Dinheiro", "Boleto", "Transferência", ...(cfg.methods || [])])];
  const legacyPaid = [];
  d.transactions.forEach((old) => {
    if (!validDate(old.date) || !(+old.amount > 0))
      throw Error("O backup antigo contém lançamento com data ou valor inválido.");
    const pid = whoId(old.who),
      tid = old.id || id(),
      t = {
        id: tid,
        kind: "expense",
        date: old.date,
        amount: cents(+old.amount),
        person: pid,
        cat: String(old.cat || n.categories[0].id),
        description: old.desc || "",
        createdAt: old.createdAt || new Date().toISOString(),
      };
    if (!n.categories.some((c) => c.id === t.cat)) n.categories.push({ id: t.cat, name: t.cat, budget: 0 });
    if (old.type === "cartao") {
      t.card = migratedCard(old.card);
      const c = n.cards.find((c) => c.id === t.card);
      // Backup antigo usava monthYear como competência de parcelas.
      t.invoiceMY = old.installGroupId && validMY(old.monthYear) ? old.monthYear : invoiceMonth(t.date, c);
      if (old.paymentStatus === "paid") legacyPaid.push({ t, old });
    } else {
      t.account = migratedAccount(old.card, pid);
      t.due = old.date;
      if (old.paymentStatus === "paid") {
        const payer = whoId(old.paidBy || old.who);
        t.payment = {
          id: id(),
          date: validDate(old.paidDate) ? old.paidDate : old.date,
          person: payer,
          account: migratedAccount(old.paidAccount || old.card, payer),
          method: old.card || "Pix",
          note: old.paidNote || "Migrado",
        };
      }
    }
    if (old.installGroupId) {
      t.group = String(old.installGroupId);
      t.installN = +old.installN || 1;
      t.installTotal = +old.installTotal || 1;
    }
    if (old.billId) {
      t.billId = String(old.billId);
      t.billMY = monthOf(old.date);
    }
    n.transactions.push(t);
  });
  (d.incomes || []).forEach((old) => {
    if (!validDate(old.date) || !(+old.amount > 0)) throw Error("Renda antiga inválida.");
    const pid = old.person === "p2" ? "p2" : "p1";
    n.transactions.push({
      id: old.id || id(),
      kind: "income",
      amount: cents(+old.amount),
      date: old.date,
      person: pid,
      account: migratedAccount("Recebimentos", pid),
      description: old.desc || "",
      createdAt: old.createdAt || new Date().toISOString(),
    });
  });
  (d.bills || []).forEach((old) => {
    const bid = old.id || id(),
      start = validMY(old.startDate) ? old.startDate : monthOf(today());
    n.bills.push({
      id: bid,
      name: old.name || "Conta migrada",
      amount: cents(+old.expectedAmount || 0),
      dueDay: Math.min(31, Math.max(1, +old.dueDay || 1)),
      recurrence: ["monthly", "quarterly", "annual", "once"].includes(old.recurrence) ? old.recurrence : "monthly",
      start,
      end: validMY(old.endDate) ? old.endDate : "",
      count: +old.billInstallments || null,
      cat: String(old.cat || n.categories[0].id),
      person: "p1",
      note: old.desc || "",
      active: old.active !== false,
    });
    (old.payments || [])
      .filter((p) => p.status === "paid")
      .forEach((p) => {
        const my = validMY(p.monthYear) ? p.monthYear : monthOf(p.paidDate || today()),
          date = validDate(p.paidDate) ? p.paidDate : onDay(my, old.dueDay || 1);
        // Vínculo reconstruído pela data efetiva e pelo valor para pagamentos fora da competência.
        let t = n.transactions.find(
          (t) => t.billId === bid && t.date === date && t.amount === cents(+p.amount || +old.expectedAmount),
        );
        if (!t) t = n.transactions.find((t) => t.billId === bid && t.billMY === my);
        if (t) t.billMY = my;
        else {
          t = {
            id: id(),
            kind: "expense",
            date: onDay(my, old.dueDay || 1),
            amount: cents(+p.amount || +old.expectedAmount),
            person: "p1",
            cat: String(old.cat || n.categories[0].id),
            description: old.name || "Conta migrada",
            billId: bid,
            billMY: my,
            createdAt: new Date().toISOString(),
          };
          if (cardMap.has(p.method)) {
            t.card = cardMap.get(p.method);
            t.invoiceMY = invoiceMonth(
              date,
              n.cards.find((c) => c.id === t.card),
            );
          } else {
            t.account = migratedAccount(p.method || "Pagamentos", "p1");
            t.due = t.date;
          }
          n.transactions.push(t);
        }
        if (!t.card) {
          const payer = whoId(p.paidBy || n.people[0].name);
          t.payment = {
            id: id(),
            date,
            person: payer,
            account: migratedAccount(p.method || "Pagamentos", payer),
            method: p.method || "Pix",
            note: "Pagamento recorrente migrado",
          };
        }
      });
  });
  legacyPaid.forEach(({ t, old }) => {
    const payer = whoId(old.paidBy || old.who);
    n.invoicePayments.push({
      id: id(),
      card: t.card,
      my: t.invoiceMY,
      amount: t.amount,
      date: validDate(old.paidDate) ? old.paidDate : old.date,
      person: payer,
      account: migratedAccount(old.paidAccount || "Pagamentos de cartão", payer),
      method: "Transferência",
      note: "Pagamento individual antigo convertido em pagamento de fatura",
    });
  });
  (d.goals || []).forEach((g) => {
    const aid = id();
    n.accounts.push({
      id: aid,
      name: "Reserva — " + g.name,
      person: "p1",
      opening: cents(+g.current || 0),
      reserve: true,
    });
    n.goals.push({
      id: g.id || id(),
      name: g.name || "Meta",
      target: cents(+g.target || 0),
      deadline: validDate(g.deadline) ? g.deadline : "",
      account: aid,
    });
  });
  n.assets = (d.assets || []).map((a) => ({
    id: a.id || id(),
    name: a.name || "Item",
    kind: a.kind === "debt" ? "debt" : "asset",
    type: a.type || "Outros",
    amount: cents(+a.value || 0),
    date: validDate(a.date) ? a.date : today(),
    note: a.notes || "",
  }));
  n.projects = (d.projects || []).map((p) => ({
    id: p.id || id(),
    name: p.name || "Projeto",
    amount: cents(+p.totalAmount || 0),
    count: p.installments ? Math.max(1, +p.installmentCount || 1) : 1,
    start: validDate(p.startDate) ? p.startDate : today(),
    end: validDate(p.endDate) ? p.endDate : "",
    status: ["planning", "active", "completed", "cancelled"].includes(p.status) ? p.status : "planning",
    enabled: !!p.activeInProjection,
    note: p.description || "",
    milestones: (p.milestones || []).map((m) => ({ id: m.id || id(), name: m.name || "Etapa", done: !!m.done })),
  }));
  if (!n.accounts.length) migratedAccount("Principal", "p1");
  n.settings = { dark: false, aiProvider: "gemini", aiModel: "", aiEndpoint: "" };
  ["categories", "transactions", "bills", "goals", "assets", "projects"].forEach((name) =>
    n[name].forEach((x) =>
      ["id", "cat", "group", "billId"].forEach((k) => {
        if (x[k] !== undefined) x[k] = cleanId(x[k]);
      }),
    ),
  );
  return n;
}

async function importFile(input) {
  const file = input.files[0];
  input.value = "";
  if (!file) return;
  try {
    if (file.size > 20 * 1024 * 1024) throw Error("Backup maior que 20 MB.");
    const raw = JSON.parse(await file.text());
    const migrated = raw.state ? raw.state : raw.version === VERSION ? raw : migrateLegacy(raw);
    const next = validateState(migrated);
    replaceImported(next, !raw.state && raw.version !== VERSION);
  } catch (e) {
    toast("Importação cancelada: " + e.message, true);
  }
}

function replaceImported(next, legacy = false) {
  const warning = legacy
    ? "\nDados antigos serão migrados. Revise contas criadas, saldos iniciais e ciclos de fatura. Chaves antigas não serão importadas."
    : "";
  if (!confirm("Substituir a base atual? Um backup pré-importação será salvo." + warning)) return;
  try {
    backupCurrent();
    // Salvar a nova base antes de substituir o estado em memória.
    writeState(next);
    S = next;
    ui.selected.clear();
    ui.chat = [];
    sessionKeys = { gemini: "", openai: "" };
    render();
    toast("Importação concluída. Revise os saldos e as faturas.");
  } catch (e) {
    toast("Não foi possível salvar a importação. A base em memória não foi substituída. Exporte seus dados.", true);
  }
}

function recoverPrevious() {
  try {
    const raw = localStorage.getItem(KEY_PREVIOUS);
    if (!raw) throw Error("Não há backup pré-importação.");
    const next = validateState(JSON.parse(raw));
    replaceImported(next);
  } catch (e) {
    toast(e.message, true);
  }
}

function importLegacyBrowser() {
  try {
    const read = (key, fallback) => {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    };
    const tx = read("fc3_txs", null);
    if (!tx) throw Error("Não encontrei a base antiga neste navegador/origem. Importe o backup JSON.");
    const next = validateState(
      migrateLegacy({
        transactions: tx,
        incomes: read("fc3_inc", []),
        budgets: read("fc3_bgt", {}),
        config: read("fc3_cfg", {}),
        bills: read("fc3_bills", []),
        goals: read("fc3_goals", []),
        assets: read("fc3_assets", []),
        projects: read("fc3_proj", []),
      }),
    );
    replaceImported(next, true);
  } catch (e) {
    toast(e.message, true);
  }
}

function clearAll() {
  if (!confirm("Apagar os dados desta versão? Os dados antigos não serão apagados.")) return;
  if (!confirm("Exporte um JSON antes. Confirmar exclusão?")) return;
  try {
    backupCurrent();
    const next = fresh();
    writeState(next);
    S = next;
    ui.selected.clear();
    ui.chat = [];
    sessionKeys = { gemini: "", openai: "" };
    render();
    toast("Base reiniciada; backup anterior disponível.");
  } catch (e) {
    toast(e.message, true);
  }
}
