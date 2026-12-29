"use strict";
/* Formato da base: base inicial, validação de tudo o que é lido e migração das versões 3 e 4. */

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
    debtors: [],
    receipts: [],
    imports: [],
    incomes: [],
    plans: [],
    yields: [],
    vouchers: [],
    voucherMoves: [],
    goals: [],
    assets: [],
    projects: [],
    settings: { dark: false, aiProvider: "gemini", aiModel: "", aiEndpoint: "" },
  };
}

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

/* Só o primeiro emoji do texto; qualquer outra coisa vira vazio. */
function cleanAvatar(text) {
  if (typeof text !== "string" || !text.trim()) return "";
  const first = [...new Intl.Segmenter("pt-BR", { granularity: "grapheme" }).segment(text.trim())][0].segment;
  return first.length <= 40 && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(first) ? first : "";
}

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
    "debtors",
    "receipts",
    "imports",
    "incomes",
    "plans",
    "yields",
    "vouchers",
    "voucherMoves",
  ];
  // Bases gravadas antes da divisão de compras e da importação de planilhas não têm estas listas.
  out.debtors ??= [];
  out.receipts ??= [];
  out.imports ??= [];
  out.incomes ??= [];
  out.plans ??= [];
  out.yields ??= [];
  out.vouchers ??= [];
  out.voucherMoves ??= [];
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
  [
    "people",
    "accounts",
    "cards",
    "categories",
    "bills",
    "goals",
    "assets",
    "projects",
    "debtors",
    "imports",
    "incomes",
    "vouchers",
  ].forEach((name) =>
    out[name].forEach((x) => {
      if (typeof x.name !== "string" || !x.name.trim()) throw Error("Cadastro sem nome em " + name + ".");
    }),
  );
  [...out.people, ...out.debtors].forEach((p) => {
    p.avatar = cleanAvatar(p.avatar);
    p.color = typeof p.color === "string" && /^[a-z]{1,20}$/.test(p.color) ? p.color : "";
  });
  out.accounts.forEach((a) => {
    integer(a.opening, "saldo inicial", true);
    if (!has("people", a.person)) throw Error("Titular de conta ausente.");
    if (a.kind && !["saved", "investment", "currency"].includes(a.kind)) throw Error("Tipo de conta inválido.");
    if (a.since && !validMY(a.since)) throw Error("Início de conta inválido.");
    if (a.kind === "currency") {
      integer(a.units, "quantidade de moeda");
      if (!["USD", "EUR", "GBP"].includes(a.code)) throw Error("Moeda inválida.");
    }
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
    if (
      ["account", "from", "to", "cat", "card", "group", "billId", "goalId", "batch", "incomeId"].some(
        (k) => t[k] && !safeId(t[k]),
      )
    )
      throw Error("Vínculo inválido em movimentação.");
    if (
      [t.due, t.purchaseDate].some((d) => d && !validDate(d)) ||
      [t.invoiceMY, t.billMY, t.incomeMY].some((m) => m && !validMY(m))
    )
      throw Error("Data ou mês inválido em movimentação.");
    if ([t.installN, t.installTotal].some((n) => (t.group || n !== undefined) && (!Number.isInteger(n) || n < 1)))
      throw Error("Parcela inválida.");
    if (t.past !== undefined && (t.past !== true || t.kind === "transfer" || t.payment || t.billId))
      throw Error("Histórico importado inválido.");
    if (t.planned !== undefined) integer(t.planned, "previsto");
    if (t.shares !== undefined) {
      if (t.kind !== "expense" || !Array.isArray(t.shares)) throw Error("Divisão de compra inválida.");
      const debtors = new Set();
      t.shares.forEach((x) => {
        integer(x?.amount, "divisão de compra");
        if (x.amount <= 0 || !has("debtors", x.debtor) || debtors.has(x.debtor))
          throw Error("Divisão de compra inválida.");
        debtors.add(x.debtor);
      });
      if (sum(t.shares) > t.amount) throw Error("Divisão maior que o valor da compra.");
    }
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
  const owed = new Map();
  out.transactions.forEach(
    (t) => !t.past && t.shares?.forEach((x) => owed.set(x.debtor, (owed.get(x.debtor) || 0) + x.amount)),
  );
  out.receipts.forEach((r) => {
    integer(r.amount, "recebimento");
    if (r.amount <= 0 || !has("debtors", r.debtor) || !has("accounts", r.account) || !has("people", r.person))
      throw Error("Recebimento inválido.");
    if (!validDate(r.date)) throw Error("Data de recebimento inválida.");
    if (r.items !== undefined) {
      if (!Array.isArray(r.items) || r.items.some((x) => !safeId(x?.tx)))
        throw Error("Itens de recebimento inválidos.");
      r.items.forEach((x) => integer(x.amount, "item de recebimento"));
      if (sum(r.items) > r.amount) throw Error("Itens maiores que o recebimento.");
    }
    owed.set(r.debtor, (owed.get(r.debtor) || 0) - r.amount);
  });
  if ([...owed.values()].some((x) => x < 0)) throw Error("Recebimento superior ao total devido.");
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
  out.incomes.forEach((r) => {
    integer(r.amount, "receita recorrente");
    if (
      !validMY(r.start) ||
      (r.end && (!validMY(r.end) || r.end < r.start)) ||
      !["monthly", "quarterly", "annual", "once"].includes(r.recurrence) ||
      !Number.isInteger(r.day) ||
      r.day < 1 ||
      r.day > 31 ||
      !has("accounts", r.account) ||
      !has("people", r.person)
    )
      throw Error("Receita recorrente inválida.");
  });
  out.vouchers.forEach((v) => {
    integer(v.opening, "saldo do vale");
    integer(v.monthly, "depósito mensal do vale");
    if (!has("people", v.person) || !["meal", "food", "fuel", "other"].includes(v.kind)) throw Error("Vale inválido.");
  });
  out.voucherMoves.forEach((m) => {
    integer(m.amount, "lançamento de vale");
    if (
      m.amount <= 0 ||
      !validDate(m.date) ||
      !["in", "out"].includes(m.kind) ||
      !has("vouchers", m.voucher) ||
      !has("people", m.person)
    )
      throw Error("Lançamento de vale inválido.");
  });
  const yields = new Set();
  out.yields.forEach((y) => {
    integer(y.amount, "rendimento", true);
    const key = y.account + "|" + monthOf(y.date || ""),
      kind = out.accounts.find((a) => a.id === y.account)?.kind;
    if (!validDate(y.date) || !["investment", "currency"].includes(kind) || yields.has(key))
      throw Error("Rendimento inválido.");
    yields.add(key);
  });
  const planned = new Set();
  out.plans.forEach((p) => {
    integer(p.amount, "previsto do mês");
    const key = p.person + "|" + p.my;
    if (!validMY(p.my) || !has("people", p.person) || planned.has(key)) throw Error("Previsto do mês inválido.");
    planned.add(key);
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
  const billed = out.transactions.filter((t) => !t.past);
  for (const c of out.cards) {
    const months = [...new Set(billed.filter((t) => t.card === c.id).map((t) => t.invoiceMY))];
    for (const my of months) {
      const total = sum(billed.filter((t) => t.card === c.id && t.invoiceMY === my)),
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
    pix: String(out.settings?.pix || "").slice(0, 100),
    aiProvider: ["anthropic", "openai"].includes(out.settings?.aiProvider) ? out.settings.aiProvider : "gemini",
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
