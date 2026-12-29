"use strict";
/* Importação de planilhas: acrescenta lançamentos sem alterar os que já existem.
   importPlan decide o que cada linha vira; importChanges monta as mudanças; o resto é a tela. */

let importing = null;

/* Palavras que sugerem a categoria. Vale a primeira que existir no cadastro. */
const CATEGORY_HINTS = [
  [/SPOTIFY|NETFLIX|APPLE|GOOGLE|ICLOUD|KINDLE|CRUNCHYROLL|PRIME|YOUTUBE|DISNEY|GLOBOPLAY|HBO|DEEZER/, "ASSINATURA"],
  [
    /IFD|IFOOD|RAPPI|RESTAURANT|PIZZA|PADARIA|LANCH|BURGER|MC ?DONALD|HAMBURG|CAFE|SORVET|DOCERIA|DELIVERY|ADEGA|ESFIHA|CHURRA/,
    "ALIMENTACAO",
  ],
  [/MERCADO ?LIVRE|MERCADOLIVRE/, "OUTROS"],
  [/MERCADO|CARREFOUR|CARREFUOR|ASSAI|ATACAD|EXTRA|PAO DE ACUCAR|DIA BRASIL|HORTIFRUT|ACOUGUE/, "SUPERMERCADO"],
  [
    /UBER|\b99\b|99\*|99 TAXI|POSTO|IPIRANGA|COMBUST|ESTACION|ZONA AZUL|VELOE|PEDAGIO|IPVA|DETRAN|LICENCIAMENTO|MECANIC|PECAS|CARRO|PNEU|SEM PARAR/,
    "TRANSPORTE",
  ],
  [/DROGA|FARMACIA|HOSPITAL|DENTIST|SAUDE|ODONTO|MEDIC|EXAME|FISIO|PSICO|ACADEMI|ACADE|SMART ?FIT/, "SAUDE"],
  [/ESCOLA|FACULDADE|GRADUACAO|CURSO|LIVRARIA|EDITORA|PAPELARIA/, "EDUCACAO"],
  [/ALUGUEL|CONDOMINIO|IPTU|SABESP|ENEL|ULTRAGAZ|INTERNET|LEROY|TELHA|MADEIR|CONSTRU|OBRA|PISOS|TINTAS/, "MORADIA"],
  [
    /RENNER|RIACHUELO|MARISA|C&A|\bCEA\b|SHEIN|CENTAURO|NIKE|ADIDAS|DAFITI|TENIS|ROUPA|CALCAD|VESTID|BOLSA/,
    "VESTUARIO",
  ],
  [
    /CINEMA|CINEMARK|CINEPOLIS|HOTEL|LATAM|AZUL LINHAS|GOL LINHAS|DECOLAR|VIAGEM|INGRESSO|SHOW|PARQUE|THERMAS|PASSEIO|SYMPLA/,
    "LAZER",
  ],
];

function guessCategory(text, known) {
  const words = plain(text),
    find = (name) => S.categories.find((c) => plain(c.name).startsWith(name));
  if (known.has(words)) return known.get(words);
  for (const [re, name] of CATEGORY_HINTS) if (re.test(words) && find(name)) return find(name).id;
  return (find("OUTROS") || S.categories.at(-1)).id;
}

/* Opções iniciais: tudo pode ser trocado na tela. */
function startImport(file, parsed) {
  const names = countBy(parsed.rows.flatMap((r) => whoNames(r)).map((x) => [plain(x), x])),
    cards = countBy(parsed.rows.filter((r) => r.card).map((r) => [plain(r.card), r.card])),
    most = [...names].sort((a, b) => b[1].count - a[1].count)[0];
  importing = {
    file,
    ...parsed,
    names,
    cardNames: cards,
    from: "",
    to: "",
    paidUntil: addMonth(monthOf(today()), -1),
    person: S.people[0].id,
    account: (dailyAccounts()[0] || S.accounts[0]).id,
    cardMap: new Map([...cards].map(([key, x]) => [key, matchByName(S.cards, x.name)?.id || "new"])),
    whoMap: new Map(
      [...names].map(([key, x]) => {
        const own = matchByName(S.people, x.name),
          known = matchByName(S.debtors, x.name);
        return [
          key,
          own
            ? "own:" + own.id
            : known
              ? known.id
              : parsed.format === "tabs" && key === most[0] && x.count >= 20
                ? "own"
                : "new",
        ];
      }),
    ),
    // Na planilha com compras de outras pessoas, os reembolsos não estão ligados às compras: histórico é mais seguro.
    settle: parsed.format === "side" && Object.keys(parsed.openings).length ? "cash" : "history",
    opening: null,
    ignore: "",
    rest: false,
    picked: new Map(),
    cats: new Map(),
    show: "all",
    month: "",
    q: "",
    pageNo: 1,
  };
}

function countBy(pairs) {
  const map = new Map();
  pairs.forEach(([key, name]) => {
    if (!map.has(key)) map.set(key, { name, count: 0 });
    map.get(key).count++;
  });
  return map;
}

const whoNames = (r) =>
  (r.who || "")
    .split(/[;,]/)
    .map((x) => x.trim().slice(0, 60))
    .filter(Boolean);

/* Mesmo nome, ou primeiro nome igual: "Ana" encontra "Ana Souza". */
function matchByName(list, name) {
  const text = plain(name);
  return (
    list.find((x) => plain(x.name) === text) ||
    list.find((x) => plain(x.name).split(" ")[0] === text.split(" ")[0] && text.length > 2)
  );
}

/* Vira a lista final: mês, data, categoria e o motivo de uma linha ficar desmarcada. */
function importPlan(imp) {
  const known = new Map(S.transactions.filter((t) => t.cat).map((t) => [plain(t.description), t.cat])),
    guessed = new Map(),
    ignored = imp.ignore.split(/[;,]/).map(plain).filter(Boolean),
    // Nomes de quem devolve dinheiro: a entrada com esse nome é um reembolso, não uma receita.
    payers = [...imp.names]
      .filter(([key]) => !imp.whoMap.get(key).startsWith("own"))
      .map(([key]) => key)
      .filter((key) => key.length > 2),
    payer = payers.length ? new RegExp(`(^|[^A-Z])(${payers.join("|")})([^A-Z]|$)`) : null;
  let rows = imp.rows.map((r) => ({ ...r, ...rowDates(r, imp) }));
  if (imp.rest) rows = rows.concat(nextInstallments(rows, imp));
  rows = rows.filter((r) => (!imp.from || r.my >= imp.from) && (!imp.to || r.my <= imp.to));
  rows.forEach((r) => {
    const text = plain(r.description);
    r.key = [r.sheet, r.kind, r.amount, r.my, text, r.n, r.total, r.card].join("|");
    r.past = r.settled ?? r.my <= imp.paidUntil;
    if (r.kind === "expense") {
      if (!guessed.has(text)) guessed.set(text, guessCategory(r.description, known));
      r.catKey = text;
      r.cat = imp.cats.get(text) || matchByName(S.categories, r.cat || "")?.id || guessed.get(text);
    }
    r.reason = ignored.some((x) => text.includes(x))
      ? "ignored"
      : r.warn === "loan"
        ? "loan"
        : r.kind === "income" && r.warn !== "refund" && payer?.test(text)
          ? "payback"
          : "";
  });
  // Linhas idênticas recebem número, para cada uma ter a própria marcação.
  const seen = new Map();
  rows.forEach((r) => {
    const n = (seen.get(r.key) || 0) + 1;
    seen.set(r.key, n);
    if (n > 1) r.key += "#" + n;
  });
  markRefunds(rows);
  markRepeated(rows, imp);
  rows.forEach((r) => {
    r.on = imp.picked.get(r.key) ?? !r.reason;
  });
  return rows;
}

function rowDates(r, imp) {
  if (!r.date) return { my: r.my, date: onDay(r.my, r.day) };
  const step = Math.max(0, r.n - 1),
    date = onDay(addMonth(monthOf(r.date), step), r.day),
    c = r.card && card(imp.cardMap.get(plain(r.card)));
  // No cartão, o mês é o da fatura; sem cartão, o do vencimento.
  return {
    date,
    purchaseDate: r.date,
    my: r.due
      ? monthOf(r.due)
      : r.card
        ? addMonth(invoiceMonth(r.date, c || importedCard(r.card, imp)), step)
        : monthOf(date),
  };
}

const purchaseKey = (r) => [plain(r.description), plain(r.card), r.total, addMonth(r.my, 1 - r.n)].join("|");

/* Cria as parcelas que faltam. Nas planilhas de vocês, só a partir do último mês de cada compra no arquivo. */
function nextInstallments(rows, imp) {
  const last = rows.reduce((m, r) => (r.my > m && (!imp.to || r.my <= imp.to) ? r.my : m), ""),
    existing = new Set(rows.filter((r) => r.total > 1).map((r) => purchaseKey(r) + "|" + r.n)),
    created = [];
  rows
    .filter((r) => r.kind === "expense" && r.total > r.n && r.n && (imp.format === "model" || r.my === last))
    .forEach((r) => {
      if (existing.has(purchaseKey(r) + "|" + (r.n + 1))) return;
      for (let n = r.n + 1; n <= r.total; n++) {
        const step = n - r.n;
        created.push({
          ...r,
          n,
          my: addMonth(r.my, step),
          date: onDay(addMonth(monthOf(r.date), step), r.day),
          due: r.due ? onDay(addMonth(monthOf(r.due), step), +r.due.slice(8)) : r.due,
          settled: null,
          sheet: r.sheet + " (gerada)",
        });
      }
    });
  return created;
}

/* Compra cancelada: a devolução anula a compra de mesmo valor na mesma fatura. */
function markRefunds(rows) {
  const spent = groupBy(
    rows.filter((r) => r.card && r.kind === "expense" && !r.reason),
    (r) => [r.my, r.card, r.amount].join("|"),
  );
  rows
    .filter((r) => r.warn === "refund" && !r.reason)
    .forEach((r) => {
      const pair = spent.get([r.my, r.card, r.amount].join("|"))?.pop();
      if (pair) pair.reason = r.reason = "cancelled";
    });
}

function groupBy(list, key) {
  const map = new Map();
  list.forEach((x) => {
    const k = key(x);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(x);
  });
  return map;
}

/* Compara com o que já está cadastrado. Cada lançamento existente explica no máximo uma linha. */
function markRepeated(rows, imp) {
  const existing = groupBy(
    S.transactions
      .filter((t) => t.kind !== "transfer")
      .map((t) => ({
        t,
        text: plain(t.description),
        key: [t.kind, t.amount, t.card ? transactionInvoice(t) : monthOf(t.due || t.date)].join("|"),
      })),
    (x) => x.key,
  );
  const take = (r, test) => {
    const list = existing.get([r.kind, r.amount, r.my].join("|")),
      j = list ? list.findIndex(test) : -1;
    return j < 0 ? null : list.splice(j, 1)[0];
  };
  const free = rows.filter((r) => !r.reason);
  free.forEach((r) => {
    if (take(r, (x) => x.text === plain(finalDescription(r)))) r.reason = "repeated";
  });
  free.forEach((r) => {
    // Só valor e mês iguais: entre pessoas diferentes, costuma ser coincidência.
    const owner = matchByName(S.people, r.person || "")?.id || imp.person,
      x = !r.reason && take(r, (x) => x.t.person === owner);
    if (x) {
      r.reason = "similar";
      r.like = x.t.description || "sem descrição";
    }
  });
  // Conta recorrente já cadastrada para o mesmo mês.
  free
    .filter((r) => !r.reason && !r.past && r.kind === "expense" && !r.card)
    .forEach((r) => {
      const b = S.bills.find((b) => activeBill(b, r.my) && plain(b.name) === plain(r.description));
      if (b) {
        r.reason = "similar";
        r.like = "conta recorrente " + b.name;
      }
    });
}

const finalDescription = (r) => (r.warn === "refund" ? "Estorno: " + r.description : r.description);

const IMPORT_REASONS = {
  repeated: "Já existe",
  similar: "Parecido com o que já existe",
  cancelled: "Compra e devolução se anulam",
  payback: "Parece reembolso de outra pessoa",
  loan: "Empréstimo não é receita",
  ignored: "Tem uma palavra ignorada",
};

function importedCard(name, imp) {
  const info = imp.cards[name] || {},
    day = imp.rows.find((r) => r.card === name)?.day || 1;
  return {
    name: name === "Cartão" ? "Cartão (planilha)" : name,
    person: imp.person,
    closeDay: info.closeDay || 25,
    dueDay: info.dueDay || (imp.format === "tabs" ? day : 1),
    limit: 0,
  };
}

/* Saldo antes do primeiro mês importado: o digitado ou o escrito na planilha.
   Se a conta já tem saldo ou movimento, o valor da planilha contaria o mesmo dinheiro duas vezes. */
function importOpening(imp, rows) {
  if (imp.settle !== "cash") return 0;
  if (imp.opening !== null) return imp.opening;
  if (account(imp.account).opening || cashEvents().some((e) => e.account === imp.account)) return 0;
  const first = rows.filter((r) => r.on).reduce((m, r) => (!m || r.my < m ? r.my : m), "");
  return imp.openings?.[first] || 0;
}

/* Quanto cada conta tem hoje e quanto terá depois da importação. */
function importBalances(changes) {
  const now = today(),
    after = new Map([[importing.account, 0]]),
    add = (id, value, date = now) => date <= now && after.set(id, (after.get(id) || 0) + value);
  changes.forEach(({ collection, record: x }) => {
    if (collection === "accounts") add(x.id, x.opening - account(x.id).opening);
    if (collection === "invoicePayments") add(x.account, -x.amount, x.date);
    if (collection !== "transactions" || x.past) return;
    if (x.kind === "income") add(x.account, x.amount, x.date);
    if (x.payment) add(x.payment.account, -x.amount, x.payment.date);
  });
  return [...after].map(([id, delta]) => ({ id, before: balance(id, now), after: balance(id, now) + delta }));
}

/* Monta as mudanças. Só inclui registros novos. A exceção é o saldo inicial da conta, se informado. */
function importChanges(imp, rows) {
  const batch = "imp" + Date.now().toString(36),
    chosen = rows.filter((r) => r.on),
    changes = [],
    cards = new Map(),
    debtors = new Map(),
    groups = groupInstallments(chosen, batch),
    cash = imp.settle === "cash",
    invoices = new Map(),
    // Pago no vencimento, mas nunca em data futura.
    payment = (due, person) => ({
      date: due < today() ? due : today(),
      account: imp.account,
      person,
      method: S.methods[0] || "",
      note: "Importado",
    });
  const cardId = (r) => {
    const key = plain(r.card);
    if (imp.cardMap.get(key) !== "new") return imp.cardMap.get(key);
    if (!cards.has(key)) {
      cards.set(key, `${batch}-c${cards.size}`);
      changes.push(put("cards", { id: cards.get(key), ...importedCard(imp.cardNames.get(key).name, imp) }));
    }
    return cards.get(key);
  };
  const debtorId = (key) => {
    if (imp.whoMap.get(key) !== "new") return imp.whoMap.get(key);
    if (!debtors.has(key)) {
      debtors.set(key, `${batch}-d${debtors.size}`);
      changes.push(
        put("debtors", {
          id: debtors.get(key),
          name: imp.names.get(key).name,
          avatar: "",
          color: AVATAR_COLORS[(S.debtors.length + debtors.size) % AVATAR_COLORS.length][0],
        }),
      );
    }
    return debtors.get(key);
  };
  chosen.forEach((r, j) => {
    const keys = [...new Set(whoNames(r).map(plain))],
      own = keys.map((k) => imp.whoMap.get(k)).find((x) => x.startsWith("own:")),
      t = {
        id: `${batch}-${j}`,
        kind: r.kind,
        amount: r.amount,
        date: r.date,
        person: matchByName(S.people, r.person || "")?.id || own?.slice(4) || imp.person,
        description: finalDescription(r),
        batch,
      };
    if (r.past && !cash) t.past = true;
    if (r.planned !== undefined) t.planned = r.planned;
    if (r.kind === "income" || !r.card) t.account = matchByName(dailyAccounts(), r.account || "")?.id || imp.account;
    if (r.kind === "expense") {
      t.cat = r.cat;
      if (r.card) {
        t.card = cardId(r);
        t.invoiceMY = r.my;
        if (r.past && cash) {
          const key = invoiceKey(t.card, r.my);
          invoices.set(key, { card: t.card, my: r.my, amount: (invoices.get(key)?.amount || 0) + r.amount });
        }
      } else {
        t.due = r.due || r.date;
        if (r.past && cash) t.payment = { id: t.id + "-p", ...payment(t.due, t.person), account: t.account };
      }
      if (r.total > 1) {
        t.installN = r.n;
        t.installTotal = r.total;
        if (r.purchaseDate) t.purchaseDate = r.purchaseDate;
        if (groups.has(r)) t.group = groups.get(r);
      }
      const others = [...new Set(keys.filter((k) => !imp.whoMap.get(k).startsWith("own")).map(debtorId))];
      if (others.length) {
        const equal = r.split === "equal",
          parts = splitEqual(r.amount, others.length + (equal ? 1 : 0));
        t.shares = others.map((d, i) => ({ debtor: d, amount: parts[i] })).filter((x) => x.amount > 0);
      }
    }
    changes.push(put("transactions", t));
  });
  [...invoices.values()].forEach((x, j) => {
    const c = card(x.card) || changes.find((y) => y.collection === "cards" && y.record.id === x.card).record;
    changes.push(put("invoicePayments", { id: `${batch}-f${j}`, ...x, ...payment(onDay(x.my, c.dueDay), imp.person) }));
  });
  const opening = importOpening(imp, rows),
    // Previsto do mês escrito na planilha. Se já há um definido, vale o que está no programa.
    months = [...new Set(chosen.map((r) => r.my))].filter(
      (my) => imp.plans?.[my] && !S.plans.some((p) => p.my === my && p.person === imp.person),
    ),
    log = { id: batch, name: imp.file.slice(0, 120), date: today(), count: chosen.length };
  months.forEach((my, j) =>
    changes.push(put("plans", { id: `${batch}-m${j}`, my, person: imp.person, amount: imp.plans[my] })),
  );
  if (opening) {
    const a = account(imp.account);
    changes.push(put("accounts", { ...a, opening: a.opening + opening }));
    Object.assign(log, { account: a.id, opening });
  }
  changes.push(put("imports", log));
  return changes;
}

/* Parcelas da mesma compra ficam ligadas. Compras iguais no mesmo mês formam grupos separados. */
function groupInstallments(rows, batch) {
  const groups = new Map();
  let count = 0;
  groupBy(
    rows.filter((r) => r.total > 1 && r.kind === "expense"),
    purchaseKey,
  ).forEach((list) => {
    const byNumber = [...groupBy(list, (r) => r.n).values()],
      size = Math.max(...byNumber.map((x) => x.length));
    for (let j = 0; j < size; j++) {
      const members = byNumber.map((x) => x[j]).filter(Boolean);
      if (members.length > 1) {
        const gid = `${batch}-g${count++}`;
        members.forEach((r) => groups.set(r, gid));
      }
    }
  });
  return groups;
}

/* ---- Tela ---- */

function viewImports() {
  return `${cardBox(
    "Escolher planilha",
    `<p>Acrescenta lançamentos de uma só vez. <strong>Nenhum lançamento que já existe é alterado ou apagado</strong>, e cada importação pode ser desfeita.</p>
  <div class="row"><button class="primary" onclick="$('#sheetFile').click()">Escolher arquivo .xlsx</button><a class="button" href="modelo-importacao.xlsx" download>Baixar modelo</a><button onclick="exportJSON()">Exportar backup antes</button></div>
  <p class="small muted">Aceita o modelo e as duas planilhas que vocês já usam. O arquivo é lido neste aparelho e não é enviado a lugar nenhum.</p>`,
  )}
  ${importing ? importReview() : ""}
  ${cardBox(
    "Importações feitas",
    S.imports.length
      ? [...S.imports]
          .reverse()
          .map(
            (x) =>
              `<div class="row between" style="margin:8px 0"><span>${esc(x.name)}<br><small class="muted">${dateBR(x.date)} · ${x.count} lançamento(s)</small></span><button class="danger" onclick="undoImport('${x.id}')">Desfazer</button></div>`,
          )
          .join("")
      : empty("Nenhuma importação ainda."),
  )}`;
}

async function readSheetFile(input) {
  const file = input.files[0];
  input.value = "";
  if (!file) return;
  try {
    if (!/\.xlsx$/i.test(file.name))
      throw Error("Escolha um arquivo .xlsx. No Excel, use Salvar como → Pasta de trabalho.");
    if (file.size > 20 * 1024 * 1024) throw Error("Planilha maior que 20 MB.");
    if (typeof DecompressionStream === "undefined") throw Error("Atualize o navegador para importar planilhas.");
    const parsed = parseWorkbook(await readWorkbook(await file.arrayBuffer()));
    if (!parsed.rows.length && !parsed.errors?.length) throw Error("A planilha não tem lançamentos preenchidos.");
    startImport(file.name, parsed);
    render();
  } catch (e) {
    toast("Não foi possível ler: " + e.message, true);
  }
}

function setImport(field, value) {
  importing[field] = value;
  importing.pageNo = field === "pageNo" ? value : 1;
  render();
}

function openingImport(value) {
  try {
    const text = value.trim(),
      negative = /^-/.test(text.replace(/[R$\s]/g, ""));
    setImport("opening", text ? cents(text.replace("-", "")) * (negative ? -1 : 1) : 0);
  } catch (e) {
    toast(e.message, true);
    render();
  }
}

/* A escolha que define se o saldo muda, com o resultado à vista antes de confirmar. */
function importMoney(rows) {
  const imp = importing,
    cash = imp.settle === "cash",
    list = importBalances(importChanges(imp, rows)),
    last = rows.filter((r) => r.on).reduce((m, r) => (r.my > m ? r.my : m), ""),
    // Só dá para comparar com a planilha se o último mês já terminou e está todo pago.
    expected = cash && last <= imp.paidUntil && last < monthOf(today()) ? imp.endings?.[last] : undefined,
    after = list.find((x) => x.id === imp.account).after,
    others =
      cash && rows.some((r) => r.on && r.past && whoNames(r).some((n) => !imp.whoMap.get(plain(n)).startsWith("own")));
  return cardBox(
    "O que acontece com o saldo",
    `<div class="formgrid">${selectField(
      "settle",
      "O que já foi pago deve mudar o saldo?",
      simpleOptions(
        [
          ["cash", "Sim, lançar entradas e saídas nas contas"],
          ["history", "Não, guardar só como histórico"],
        ],
        imp.settle,
      ),
      `onchange="setImport('settle',this.value)"`,
    )}${cash ? field("opening", "Saldo da conta antes do primeiro mês", (importOpening(imp, rows) / 100).toFixed(2).replace(".", ","), "text", `onchange="openingImport(this.value)"`) : ""}</div>
  <p>${
    cash
      ? "Receitas entram na conta na data delas. Despesas e faturas já pagas saem na data do vencimento."
      : "Os lançamentos aparecem nos gastos e relatórios, mas não entram nem saem das contas. O saldo não vai mostrar se o mês fechou negativo."
  }</p>
  ${list
    .map(
      (x) =>
        `<div class="row between" style="margin:8px 0"><span>${esc(an(x.id))}: saldo de hoje</span><span>${money(x.before)} → <strong class="${x.after < 0 ? "bad" : "good"}">${money(x.after)}</strong></span></div>`,
    )
    .join("")}
  ${
    expected === undefined
      ? ""
      : Math.abs(expected - after) <= 5
        ? `<p class="good">✅ Bate com o saldo da planilha no fim de ${esc(labelMY(last))}: ${money(expected)}.</p>`
        : `<p class="warn">⚠️ Na planilha, o saldo no fim de ${esc(labelMY(last))} é ${money(expected)}. A diferença pode vir de linhas desmarcadas ou do que a conta já tinha.</p>`
  }
  ${others ? `<p class="warn">As compras de outras pessoas entram como dinheiro a receber. Registre os recebimentos ou use a opção de histórico.</p>` : ""}`,
  );
}

function mapImport(map, key, value) {
  importing[map].set(key, value);
  render();
}

const importFilters = {
  all: ["Todas as linhas", () => true],
  check: ["Para conferir", (r) => r.reason],
  on: ["Marcadas", (r) => r.on],
  off: ["Desmarcadas", (r) => !r.on],
};

function shownImportRows(rows) {
  const { show, month, q } = importing,
    text = plain(q);
  return rows.filter(
    (r) =>
      importFilters[show][1](r) &&
      (!month || r.my === month) &&
      (!text || plain(r.description + " " + r.who).includes(text)),
  );
}

function pickImport(checked, j = null) {
  const rows = shownImportRows(importPlan(importing));
  (j === null ? rows : [rows[(importing.pageNo - 1) * 25 + j]]).forEach((r) => importing.picked.set(r.key, checked));
  render();
}

function categoryImport(j, cat) {
  const r = shownImportRows(importPlan(importing))[(importing.pageNo - 1) * 25 + j];
  importing.cats.set(r.catKey, cat);
  render();
}

function importReview() {
  const imp = importing,
    rows = importPlan(imp),
    on = rows.filter((r) => r.on),
    past = on.filter((r) => r.past),
    months = [...new Set(imp.rows.map((r) => rowDates(r, imp).my))].sort(),
    monthOptions = (value, first) => simpleOptions([["", first], ...months.map((m) => [m, labelMY(m)])], value),
    wrong = imp.checks.filter((c) => Math.abs(c.got - c.expected) > 5),
    waiting = rows.filter((r) => r.reason).length,
    select = (name, label, html) => selectField(name, label, html, `onchange="setImport('${name}',this.value)"`);
  return `${cardBox(
    "Conferir antes de importar",
    `<p><strong>${esc(imp.file)}</strong> · ${esc(imp.label)} · ${imp.rows.length} linhas lidas</p>
  ${imp.errors?.length ? `<div class="note bad"><strong>${imp.errors.length} linha(s) com erro não entram.</strong> Corrija na planilha e escolha o arquivo de novo.<br>${imp.errors.slice(0, 15).map(esc).join("<br>")}${imp.errors.length > 15 ? "<br>…" : ""}</div>` : ""}
  ${
    imp.checks.length
      ? `<div class="note">${
          wrong.length
            ? `⚠️ ${wrong.length} de ${imp.checks.length} totais da planilha não batem com as linhas lidas:<br>${wrong
                .slice(0, 12)
                .map(
                  (c) =>
                    `${esc(c.sheet)} · ${monthBR(c.my)} · ${esc(c.part)}: lido ${money(c.got)}, planilha ${money(c.expected)}`,
                )
                .join("<br>")}`
            : `✅ Os ${imp.checks.length} totais escritos na planilha batem com as linhas lidas.`
        }${imp.skipped.length ? `<br>Abas não lidas: ${imp.skipped.map(esc).join(", ")}.` : ""}</div>`
      : ""
  }
  <div class="formgrid">
  ${select("from", "Importar a partir de", monthOptions(imp.from, "Primeiro mês da planilha"))}
  ${select("to", "Importar até", monthOptions(imp.to, "Último mês da planilha"))}
  ${field("paidUntil", "Já está tudo pago até", imp.paidUntil, "month", `onchange="if(validMY(this.value))setImport('paidUntil',this.value)"`)}
  ${select("person", "De quem é a planilha", options(S.people, imp.person))}
  ${select("account", "Conta das despesas sem cartão", options(dailyAccounts(imp.account), imp.account))}
  ${field("ignore", "Não importar linhas com estas palavras", imp.ignore, "text", `placeholder="Ex.: rendimentos; transferência" onchange="setImport('ignore',this.value)"`)}
  </div>
  <label><input id="restInstallments" type="checkbox" ${imp.rest ? "checked" : ""} onchange="setImport('rest',this.checked)"> Criar também as parcelas que faltam depois do último mês da planilha</label>
  <p class="small muted">Até ${esc(labelMY(imp.paidUntil))}, tudo entra como já pago ou recebido. Depois disso, as despesas entram como contas a pagar e as receitas somam no saldo na data delas.</p>`,
  )}
  ${
    imp.cardMap.size || imp.whoMap.size
      ? cardBox(
          "Cartões e pessoas da planilha",
          `${imp.cardMap.size ? `<h3>Cartões</h3><div class="formgrid">${[...imp.cardMap].map(([key, value], j) => mapField("cardMap", j, imp.cardNames.get(key), value, [["new", "＋ Criar este cartão"], ...S.cards.map((c) => [c.id, c.name])])).join("")}</div>` : ""}
  ${
    imp.whoMap.size
      ? `<h3>De quem é a compra</h3><p class="small muted">O que é de outra pessoa não conta como gasto de vocês.</p><div class="formgrid">${[
          ...imp.whoMap,
        ]
          .map(([key, value], j) =>
            mapField("whoMap", j, imp.names.get(key), value, [
              ["own", "É gasto nosso"],
              ...S.people.map((p) => ["own:" + p.id, "É gasto nosso — " + p.name]),
              ["new", "＋ Criar como outra pessoa"],
              ...S.debtors.map((d) => [d.id, "Outra pessoa — " + d.name]),
            ]),
          )
          .join("")}</div>`
      : ""
  }`,
        )
      : ""
  }
  ${importMoney(rows)}
  <div class="grid g4">${kpi("Lançamentos marcados", on.length)}${kpi("Despesas a importar", money(sum(on.filter((r) => r.kind === "expense"))), "bad")}${kpi("Receitas a importar", money(sum(on.filter((r) => r.kind === "income"))), "good")}${kpi("Linhas para conferir", waiting, waiting ? "warn" : "good")}</div>
  ${importTable(rows)}
  <div class="row no-print import-bar"><button class="primary" ${on.length ? "" : "disabled"} onclick="confirmImport()">Importar ${on.length} lançamento(s)</button><button onclick="importing=null;render()">Cancelar</button><span class="small muted">${past.length} já pagos · ${on.length - past.length} a pagar ou receber</span></div>`;
}

function mapField(map, j, x, value, list) {
  const name = `${map}${j}`;
  return `<div class="field"><label for="${name}">${esc(x.name)} <small class="muted">(${x.count})</small></label><select id="${name}" onchange="mapImport('${map}',[...importing.${map}.keys()][${j}],this.value)">${simpleOptions(list, value)}</select></div>`;
}

function importTable(rows) {
  const imp = importing,
    shown = shownImportRows(rows),
    pagesN = Math.max(1, Math.ceil(shown.length / 25)),
    months = [...new Set(rows.map((r) => r.my))].sort().reverse();
  imp.pageNo = Math.min(imp.pageNo, pagesN);
  return cardBox(
    "Linhas da planilha",
    `<div class="row no-print" style="margin-bottom:12px"><input id="importSearch" value="${esc(imp.q)}" placeholder="Buscar descrição ou pessoa…" aria-label="Buscar nas linhas" style="width:220px" onchange="setImport('q',this.value)">
  <select id="importShow" aria-label="Linhas exibidas" style="width:180px" onchange="setImport('show',this.value)">${simpleOptions(
    Object.entries(importFilters).map(([k, v]) => [k, v[0]]),
    imp.show,
  )}</select>
  <select id="importMonth" aria-label="Mês das linhas" style="width:190px" onchange="setImport('month',this.value)">${simpleOptions([["", "Todos os meses"], ...months.map((m) => [m, labelMY(m)])], imp.month)}</select>
  <button onclick="pickImport(true)">Marcar as ${shown.length}</button><button onclick="pickImport(false)">Desmarcar as ${shown.length}</button></div>
  <div class="scroll"><table class="stack"><thead><tr><th>Importar</th><th>Mês</th><th>Descrição</th><th>Parcela</th><th>Pagamento</th><th>De quem</th><th>Categoria</th><th>Valor</th></tr></thead><tbody>${
    shown
      .slice((imp.pageNo - 1) * 25, imp.pageNo * 25)
      .map(
        (
          r,
          j,
        ) => `<tr><td><input type="checkbox" id="pick${j}" aria-label="Importar ${esc(r.description)}" ${r.on ? "checked" : ""} onchange="pickImport(this.checked,${j})"></td>
  <td>${monthBR(r.my)}${r.past ? "" : `<br><small class="warn">${r.kind === "income" ? "Normal" : "A pagar"}</small>`}</td>
  <td class="wrap">${esc(finalDescription(r))}${r.reason ? `<br><small class="warn">⚠️ ${IMPORT_REASONS[r.reason]}${r.like ? ": " + esc(r.like) : ""}</small>` : ""}</td>
  <td>${r.total > 1 ? `${r.n}/${r.total}` : "—"}</td><td>${esc(r.card || (r.kind === "income" ? "Receita" : "Conta"))}</td><td>${esc(r.who || "—")}</td>
  <td>${r.kind === "expense" ? `<select id="importCat${j}" aria-label="Categoria de ${esc(r.description)}" onchange="categoryImport(${j},this.value)">${options(S.categories, r.cat, (x) => x.name)}</select>` : "—"}</td>
  <td class="${r.kind === "income" ? "good" : ""}">${money(r.amount)}</td></tr>`,
      )
      .join("") || `<tr><td colspan="8">${empty("Nenhuma linha com estes filtros.")}</td></tr>`
  }</tbody></table></div>
  <div class="row between no-print" style="margin-top:12px"><span class="small muted">Mudar a categoria vale para todas as linhas com a mesma descrição.</span><div class="row"><button ${imp.pageNo <= 1 ? "disabled" : ""} onclick="setImport('pageNo',importing.pageNo-1)">Anterior</button><span>${imp.pageNo} / ${pagesN}</span><button ${imp.pageNo >= pagesN ? "disabled" : ""} onclick="setImport('pageNo',importing.pageNo+1)">Próxima</button></div></div>`,
  );
}

function confirmImport() {
  const rows = importPlan(importing),
    on = rows.filter((r) => r.on),
    past = on.filter((r) => r.past).length,
    changes = importChanges(importing, rows),
    balances = importBalances(changes).map((x) => `${an(x.id)}: ${money(x.before)} → ${money(x.after)}`);
  if (
    !on.length ||
    !confirm(
      `Acrescentar ${on.length} lançamentos?\n\n${past} já pagos ou recebidos${importing.settle === "cash" ? "" : ", só como histórico"}.\n${on.length - past} a pagar ou receber.\n\nSaldo de hoje:\n${balances.join("\n")}\n\nOs lançamentos que já existem não serão alterados, e dá para desfazer.`,
    )
  )
    return;
  const accounts = changes.filter((c) => c.collection === "accounts").map((c) => put("accounts", account(c.record.id))),
    result = applyChanges(changes);
  if (!result.ok) {
    // Não coube ou outra aba mudou os dados: tira o que entrou, para não deixar a base pela metade.
    if (unsaved)
      applyChanges([
        ...changes.filter((c) => c.collection !== "accounts").map((c) => del(c.collection, c.record.id)),
        ...accounts,
      ]);
    render();
    toast(result.message || "Não coube no espaço deste navegador. Nada foi importado: tente com menos meses.", true);
    return;
  }
  importing = null;
  render();
  toast(`${on.length} lançamentos importados.`);
}

/* Remove só os lançamentos daquela importação. Cartões e pessoas criados continuam cadastrados. */
function undoImport(batch) {
  const targets = S.transactions.filter((t) => t.batch === batch),
    payments = S.invoicePayments.filter((p) => p.id.startsWith(batch + "-f")),
    log = S.imports.find((x) => x.id === batch),
    a = log?.opening && account(log.account);
  if (
    !confirm(
      `Desfazer esta importação? ${targets.length} lançamentos serão excluídos, incluindo os que você editou depois.`,
    )
  )
    return;
  try {
    save(
      [
        ...deleteTransactions(targets, payments),
        ...payments.map((p) => del("invoicePayments", p.id)),
        ...S.plans.filter((p) => p.id.startsWith(batch + "-m")).map((p) => del("plans", p.id)),
        ...(a ? [put("accounts", { ...a, opening: a.opening - log.opening })] : []),
        del("imports", batch),
      ],
      "Importação desfeita.",
    );
  } catch (e) {
    toast(e.message, true);
  }
}
