"use strict";
/* Regras financeiras: faturas, saldos, pendências, parcelas e projeção. Não mexe na tela.
   Despesa representa compromisso; pagamento representa saída de caixa.
   Cartões são liquidados através de pagamentos de fatura. */

/* Movimentação com past é histórico importado: já foi paga ou recebida antes de vocês usarem o programa.
   Conta como gasto ou receita do mês, mas fica fora de saldo, faturas, pendências e cobranças. */

/* Faturas: compra no dia do fechamento vai para a próxima fatura.
   Em meses curtos, o fechamento é o último dia do mês.
   Se vencimento for depois do fechamento, ocorre no mesmo mês; caso contrário, no seguinte.
*/
function invoiceMonth(date, c) {
  const my = monthOf(date),
    day = +date.slice(8, 10),
    cycle = day < +onDay(my, c.closeDay).slice(8) ? my : addMonth(my, 1);
  return c.dueDay > c.closeDay ? cycle : addMonth(cycle, 1);
}

function transactionInvoice(t) {
  return t.invoiceMY || invoiceMonth(t.date, card(t.card));
}

const invoiceKey = (cid, my) => cid + "|" + my;

function invoice(cid, my) {
  const c = card(cid),
    items = S.transactions.filter(
      (t) => t.kind === "expense" && !t.past && t.card === cid && transactionInvoice(t) === my,
    );
  const total = sum(items),
    payments = S.invoicePayments.filter((p) => p.card === cid && p.my === my),
    paid = sum(payments);
  return {
    card: cid,
    my,
    items,
    total,
    paid,
    balance: Math.max(0, total - paid),
    payments,
    due: onDay(my, c?.dueDay || 1),
  };
}

function invoiceStatus(i) {
  return !i.total ? "empty" : i.balance === 0 ? "paid" : i.due < today() ? "overdue" : "pending";
}

/* Totais de todas as faturas em uma única passagem. Para consultar muitas de uma vez, é bem mais rápido que invoice(). */
function invoiceTotals() {
  const map = new Map();
  const at = (cid, my) => {
    const key = invoiceKey(cid, my);
    if (!map.has(key))
      map.set(key, { card: cid, my, total: 0, paid: 0, balance: 0, due: onDay(my, card(cid)?.dueDay || 1) });
    return map.get(key);
  };
  S.transactions.forEach((t) => {
    if (t.kind === "expense" && t.card && !t.past) at(t.card, transactionInvoice(t)).total += t.amount;
  });
  S.invoicePayments.forEach((p) => {
    at(p.card, p.my).paid += p.amount;
  });
  map.forEach((i) => {
    i.balance = Math.max(0, i.total - i.paid);
  });
  return map;
}

/* Em listas, passe totals=invoiceTotals() para não recalcular a fatura a cada linha. */
function status(t, totals = null) {
  if (t.past) return "paid";
  if (t.kind !== "expense") return t.date > today() ? "pending" : "paid";
  if (t.card) {
    const my = transactionInvoice(t);
    return invoiceStatus(totals?.get(invoiceKey(t.card, my)) || invoice(t.card, my));
  }
  if (t.payment) return "paid";
  return (t.due || t.date) < today() ? "overdue" : "pending";
}

const spentOn = (cid, expenses) => sum(expenses.filter((t) => t.cat === cid));

/* Parte do casal em uma compra dividida com outras pessoas. */
/* Filtro das telas por pessoa: vazio aceita todos. Cada item pertence a uma pessoa só, então as partes somam o total.
   Conta é do titular; gasto e receita, da pessoa do lançamento; fatura, do titular do cartão. */
const ofPerson = (pid) => (x) => !pid || x.person === pid;

const ownPart = (t) => t.amount - sum(t.shares || []);

/* Gastos do mês, só com a parte do casal: o que é de outras pessoas não conta como gasto. */
function spentIn(my) {
  return S.transactions
    .filter((t) => t.kind === "expense" && monthOf(t.date) === my)
    .map((t) => (t.shares ? { ...t, amount: ownPart(t) } : t))
    .filter((t) => t.amount > 0);
}

/* Divide um total em n partes que diferem no máximo um centavo; as primeiras recebem a sobra. */
const splitEqual = (total, n) => Array.from({ length: n }, (_, j) => Math.floor(total / n) + (j < total % n ? 1 : 0));

/* Leva a divisão da compra inteira para cada parcela. Soma as partes em sequência antes de dividir:
   assim cada pessoa paga exatamente o seu total e nenhuma parcela passa do próprio valor. */
function sharesByInstallment(shares, count) {
  let previous = splitEqual(0, count),
    total = 0;
  const rows = shares.map((x) => {
    total += x.amount;
    const next = splitEqual(total, count),
      part = next.map((v, j) => v - previous[j]);
    previous = next;
    return part;
  });
  return Array.from({ length: count }, (_, j) =>
    shares.map((x, i) => ({ debtor: x.debtor, amount: rows[i][j] })).filter((x) => x.amount > 0),
  );
}

/* Mesma proporção em uma parcela de valor um pouco diferente. */
function scaleShares(shares, from, to) {
  let total = 0,
    previous = 0;
  return shares
    .map((x) => {
      total += x.amount;
      const next = Math.round((total * to) / from),
        amount = next - previous;
      previous = next;
      return { debtor: x.debtor, amount };
    })
    .filter((x) => x.amount > 0);
}

/* Partes de outras pessoas, da mais antiga para a mais nova. Vencem com a fatura ou com a despesa.
   Cada recebimento abate primeiro os itens marcados nele; o resto abate o que venceu antes.
   open é o que ainda falta; purchase é o mesmo em todas as parcelas de uma compra. */
function receivables() {
  const rows = S.transactions
    .filter((t) => t.shares && !t.past)
    .flatMap((t) =>
      t.shares.map((x) => ({
        ...x,
        open: x.amount,
        tx: t.id,
        person: t.card ? card(t.card)?.person : t.person,
        purchase: t.group || t.id,
        due: t.card ? onDay(transactionInvoice(t), card(t.card)?.dueDay || 1) : t.due || t.date,
        date: t.purchaseDate || t.date,
        description: t.description || "Compra",
        n: t.installN || 1,
        total: t.installTotal || 1,
      })),
    )
    .sort((a, b) => a.due.localeCompare(b.due) || a.date.localeCompare(b.date));
  const byItem = new Map(rows.map((r) => [r.debtor + "|" + r.tx, r])),
    rest = new Map();
  S.receipts.forEach((r) => {
    let value = r.amount;
    (r.items || []).forEach((x) => {
      const row = byItem.get(r.debtor + "|" + x.tx),
        used = Math.min(row?.open || 0, x.amount, value);
      if (row) row.open -= used;
      value -= used;
    });
    rest.set(r.debtor, (rest.get(r.debtor) || 0) + value);
  });
  rows.forEach((r) => {
    const used = Math.min(r.open, rest.get(r.debtor) || 0);
    r.open -= used;
    rest.set(r.debtor, (rest.get(r.debtor) || 0) - used);
    r.status = !r.open ? "paid" : r.due < today() ? "overdue" : "pending";
  });
  return rows;
}

/* Junta as parcelas de cada compra: quantas já foram pagas e quantas faltam. */
function debtorPurchases(rows) {
  const map = new Map();
  rows.forEach((r) => {
    if (!map.has(r.purchase))
      map.set(r.purchase, { description: r.description, date: r.date, amount: 0, open: 0, paid: 0, left: 0, next: "" });
    const p = map.get(r.purchase);
    p.amount += r.amount;
    p.open += r.open;
    if (r.open) p.left++;
    else p.paid++;
    if (r.open && !p.next) p.next = r.due;
  });
  return [...map.values()];
}

/* Itens em aberto de uma pessoa até o fim do mês; after é quantas parcelas da compra ainda faltam depois. */
function chargeItems(did, my) {
  const open = receivables().filter((r) => r.debtor === did && r.open);
  return {
    items: open
      .filter((r) => monthOf(r.due) <= my)
      .map((r) => ({
        ...r,
        after: open.filter((x) => x.purchase === r.purchase && x.due > r.due).length,
      })),
    later: sum(
      open.filter((r) => monthOf(r.due) > my),
      (r) => r.open,
    ),
  };
}

/* Impede que alguém fique com mais recebimentos do que dívidas depois de editar ou excluir compras. */
function checkReceipts(before, after = []) {
  const owed = (rows, did) =>
    sum(
      rows.flatMap((t) => (!t.past && t.shares) || []).filter((x) => x.debtor === did),
      (x) => x.amount,
    );
  new Set(before.flatMap((t) => (t.shares || []).map((x) => x.debtor))).forEach((did) => {
    const received = sum(S.receipts.filter((r) => r.debtor === did));
    if (received > owed(S.transactions, did) - owed(before, did) + owed(after, did))
      throw Error(
        `${debtorName(did)} ficaria com mais pagamentos do que dívidas. Desfaça o recebimento em “Compras de outras pessoas” primeiro.`,
      );
  });
}

function cashEvents() {
  const events = [];
  S.transactions.forEach((t) => {
    if (t.past) return;
    if (t.kind === "income")
      events.push({
        date: t.date,
        account: t.account,
        delta: t.amount,
        person: t.person,
        label: t.description || "Receita",
        tx: t.id,
      });
    if (t.kind === "transfer") {
      events.push({
        date: t.date,
        account: t.from,
        delta: -t.amount,
        person: account(t.from)?.person,
        label: t.description || "Transferência",
        tx: t.id,
        transfer: true,
      });
      events.push({
        date: t.date,
        account: t.to,
        delta: t.amount,
        person: account(t.to)?.person,
        label: t.description || "Transferência",
        tx: t.id,
        transfer: true,
      });
    }
    if (t.kind === "expense" && !t.card && t.payment)
      events.push({
        date: t.payment.date,
        account: t.payment.account,
        delta: -t.amount,
        person: t.payment.person,
        label: t.description || "Despesa",
        tx: t.id,
      });
  });
  S.invoicePayments.forEach((p) =>
    events.push({
      date: p.date,
      account: p.account,
      delta: -p.amount,
      person: p.person,
      label: "Pagamento de fatura " + cn(p.card),
      payment: p.id,
    }),
  );
  S.receipts.forEach((r) =>
    events.push({
      date: r.date,
      account: r.account,
      delta: r.amount,
      person: r.person,
      label: "Recebido de " + debtorName(r.debtor),
      receipt: r.id,
    }),
  );
  // Rendimento ou variação da cotação: muda o valor guardado, mas não é receita nem gasto.
  S.yields.forEach((y) =>
    events.push({
      date: y.date,
      account: y.account,
      delta: y.amount,
      person: account(y.account)?.person,
      label: "Rendimento: " + an(y.account),
      transfer: true,
      yield: true,
    }),
  );
  return events;
}

/* Contas que recebem e pagam. As que têm tipo guardam dinheiro e só mudam por transferência ou rendimento. */
const dailyAccounts = (keep = "") => S.accounts.filter((a) => !a.kind || a.id === keep);

/* Primeiro mês do investimento: o do cadastro ou o do primeiro movimento, o que vier antes. */
function investmentStart(a) {
  return cashEvents()
    .filter((e) => e.account === a.id)
    .reduce((my, e) => (monthOf(e.date) < my ? monthOf(e.date) : my), a.since || monthOf(today()));
}

/* Investimentos mês a mês, do primeiro mês até o atual. O valor inicial conta como aplicado no primeiro mês. */
function investmentMonths(list) {
  const now = today(),
    starts = new Map(list.map((a) => [a.id, investmentStart(a)])),
    events = cashEvents().filter((e) => starts.has(e.account) && e.date <= now),
    rows = [];
  let end = 0,
    applied = 0;
  for (let my = [...starts.values()].sort()[0]; my <= monthOf(now); my = addMonth(my, 1)) {
    const month = events.filter((e) => monthOf(e.date) === my),
      yields = month.filter((e) => e.yield),
      result = sum(yields, (e) => e.delta),
      moved =
        sum(
          month.filter((e) => !e.yield),
          (e) => e.delta,
        ) +
        sum(
          list.filter((a) => starts.get(a.id) === my),
          (a) => a.opening,
        ),
      base = end + Math.max(0, moved);
    end += moved + result;
    applied += moved;
    rows.push({ my, moved, result, registered: yields.length > 0, base, applied, end });
  }
  return rows;
}

function balance(a, until = today()) {
  return (
    (account(a)?.opening || 0) +
    sum(
      cashEvents().filter((e) => e.account === a && e.date <= until),
      (e) => e.delta,
    )
  );
}

function monthCash(my) {
  return cashEvents().filter((e) => monthOf(e.date) === my);
}

/* Entradas e saídas reais: mover dinheiro entre contas próprias não conta. */
function realCash(my) {
  return monthCash(my).filter((e) => !e.transfer);
}

/* Fechamento do mês: por lançamentos (o que foi gasto e recebido) e nas contas (o que entrou e saiu de fato). */
function monthClosing(my, pid = "") {
  const accounts = dailyAccounts().filter(ofPerson(pid)),
    daily = new Set(accounts.map((a) => a.id)),
    cash = realCash(my).filter((e) => daily.has(e.account)),
    earned = S.transactions.filter((t) => t.kind === "income" && monthOf(t.date) === my).filter(ofPerson(pid)),
    spent = spentIn(my).filter(ofPerson(pid)),
    end = (m) => sum(accounts, (a) => balance(a.id, onDay(m, 31)));
  return {
    income: sum(earned),
    expenses: sum(spent),
    result: sum(earned) - sum(spent),
    pastIncome: sum(earned.filter((t) => t.past)),
    pastExpenses: sum(spent.filter((t) => t.past)),
    start: end(addMonth(my, -1)),
    cashIn: sum(
      cash.filter((e) => e.delta > 0),
      (e) => e.delta,
    ),
    cashOut: -sum(
      cash.filter((e) => e.delta < 0),
      (e) => e.delta,
    ),
    // Transferências entre as contas somadas aqui se anulam: sobra o que saiu delas (negativo) ou chegou de outras.
    moved: sum(
      monthCash(my).filter((e) => e.transfer && daily.has(e.account)),
      (e) => e.delta,
    ),
    end: end(my),
    toPay: sum(obligations(my).filter(ofPerson(pid))),
  };
}

/* O que vencia no mês e foi registrado como pago em um mês posterior. */
function paidLater(my, pid = "") {
  const mine = (p) => ofPerson(pid)(account(p.account)),
    expenses = S.transactions
      .filter((t) => t.payment && mine(t.payment) && monthOf(t.due || t.date) === my && monthOf(t.payment.date) > my)
      .map((t) => ({
        amount: t.amount,
        label: t.description || "Despesa",
        due: t.due || t.date,
        date: t.payment.date,
        move: (date) => put("transactions", { ...t, payment: { ...t.payment, date } }),
      })),
    invoices = S.invoicePayments
      .filter((p) => p.my === my && monthOf(p.date) > my && mine(p))
      .map((p) => ({
        amount: p.amount,
        label: "Fatura " + cn(p.card),
        due: invoice(p.card, my).due,
        date: p.date,
        move: (date) => put("invoicePayments", { ...p, date }),
      }));
  return [...expenses, ...invoices];
}

/* Conta que guarda dinheiro, com tipo próprio ou ligada a uma meta: não está livre para pagar despesas. */
const isReserve = (a) => !!a.kind || !!a.reserve || S.goals.some((g) => g.account === a.id);

/* Quanto há hoje e quanto sobra depois de pagar tudo o que vence até o fim do mês escolhido.
   Mês passado usa o mês atual, porque o saldo de partida é sempre o de hoje.
   left só conta com dinheiro que já existe; expected soma o que ainda deve entrar. */
function cashForecast(my, pid = "") {
  const now = today(),
    until = my > monthOf(now) ? my : monthOf(now),
    end = onDay(until, 31),
    accounts = S.accounts.filter(ofPerson(pid)),
    ids = new Set(accounts.map((a) => a.id)),
    free = new Set(accounts.filter((a) => !isReserve(a)).map((a) => a.id)),
    events = cashEvents().filter((e) => ids.has(e.account)),
    delta = (list) => sum(list, (e) => e.delta),
    opening = (reserve) =>
      sum(
        accounts.filter((a) => free.has(a.id) !== reserve),
        (a) => a.opening,
      );
  const past = events.filter((e) => e.date <= now),
    // Já registrado com data futura: ainda não está no saldo de hoje.
    next = events.filter((e) => e.date > now && e.date <= end && free.has(e.account));
  const balanceNow = opening(false) + delta(past.filter((e) => free.has(e.account))),
    reserved = opening(true) + delta(past.filter((e) => !free.has(e.account))),
    toPay =
      sum(obligationsBetween("0000-01", until).filter(ofPerson(pid))) -
      delta(next.filter((e) => !e.transfer && e.delta < 0)),
    transfers = delta(next.filter((e) => e.transfer)),
    left = balanceNow - toPay + transfers,
    income =
      delta(next.filter((e) => !e.transfer && e.delta > 0)) +
      sum(pendingIncomes(monthOf(now), until).filter(ofPerson(pid))),
    owed = sum(
      receivables()
        .filter(ofPerson(pid))
        .filter((r) => r.due <= end),
      (r) => r.open,
    );
  return { end, balanceNow, reserved, toPay, transfers, left, income, owed, expected: left + income + owed };
}

function availableCard(cid) {
  return (
    (card(cid)?.limit || 0) -
    sum(
      [...invoiceTotals().values()].filter((i) => i.card === cid),
      (i) => i.balance,
    )
  );
}

function recurrenceStep(rec) {
  return { monthly: 1, quarterly: 3, annual: 12, once: 0 }[rec] ?? 1;
}

function activeBill(b, my) {
  if (!b.active || my < b.start || (b.end && my > b.end)) return false;
  const d = monthDiff(b.start, my),
    step = recurrenceStep(b.recurrence);
  if (b.recurrence === "once") return d === 0;
  if (d < 0 || d % step) return false;
  return !b.count || d / step < b.count;
}

function billTx(bid, my) {
  return S.transactions.find((t) => t.billId === bid && t.billMY === my);
}

function billsFor(my) {
  return S.bills.filter((b) => activeBill(b, my));
}

function billOccurrenceStatus(b, my) {
  const t = billTx(b.id, my);
  if (t) return status(t);
  return onDay(my, b.dueDay) < today() ? "overdue" : "pending";
}

/* Pendências com vencimento entre dois meses, inclusive. */
function obligationsBetween(from, to) {
  const inRange = (my) => my >= from && my <= to,
    rows = [],
    registered = new Set();
  S.transactions.forEach((t) => {
    if (t.billId) registered.add(t.billId + "|" + t.billMY);
    if (t.kind !== "expense" || t.past) return;
    if (!t.card && !t.payment && inRange(monthOf(t.due || t.date)))
      rows.push({
        label: t.description || "Despesa",
        amount: t.amount,
        due: t.due || t.date,
        status: status(t),
        person: t.person,
        tx: t.id,
      });
  });
  S.bills.forEach((b) => {
    const step = recurrenceStep(b.recurrence),
      last = b.end && b.end < to ? b.end : to;
    for (let my = b.start; my <= last; my = addMonth(my, step)) {
      if (inRange(my) && activeBill(b, my) && !registered.has(b.id + "|" + my))
        rows.push({
          label: b.name,
          amount: b.amount,
          due: onDay(my, b.dueDay),
          status: onDay(my, b.dueDay) < today() ? "overdue" : "pending",
          person: b.person,
          bill: b.id,
          my,
        });
      if (!step) break;
    }
  });
  invoiceTotals().forEach((i) => {
    if (inRange(i.my) && i.balance > 0)
      rows.push({
        label: "Fatura " + cn(i.card),
        amount: i.balance,
        due: i.due,
        status: invoiceStatus(i),
        person: card(i.card)?.person,
        card: i.card,
        my: i.my,
      });
  });
  return rows.sort((a, b) => a.due.localeCompare(b.due));
}

function obligations(my) {
  return obligationsBetween(my, my);
}

function overdueBefore(my) {
  return obligationsBetween("0000-01", addMonth(my, -1)).filter((o) => o.status === "overdue");
}

/* Repete em "date" a mudança de "from" para "to": anda os mesmos meses e usa o novo dia.
   anchor é o dia original do parcelamento: 31 vira 28 em fevereiro, mas volta a 31 em março. */
function moveLike(date, from, to, anchor) {
  if (from === to) return date;
  const day = onDay(monthOf(to), anchor) === to ? anchor : +to.slice(8);
  return onDay(addMonth(monthOf(date), monthDiff(monthOf(from), monthOf(to))), day);
}

function originalDay(date, groupDates) {
  return Math.max(
    +date.slice(8),
    ...groupDates.map((d) => +d.slice(8)).filter((day) => onDay(monthOf(date), day) === date),
  );
}

function updatedExpense(t, f, base, old, members) {
  const n = { ...t },
    isOld = t === old,
    distance = (t.installN || 1) - (old.installN || 1);
  ["amount", "person", "cat"].forEach((k) => {
    if (base[k] !== old[k]) n[k] = base[k];
  });
  const shares = base.shares || [],
    sharesChanged = JSON.stringify(shares) !== JSON.stringify(old.shares || []);
  if (isOld) n.shares = shares;
  else if (sharesChanged || sum(t.shares || []) > n.amount) n.shares = scaleShares(shares, base.amount, n.amount);
  if (!n.shares?.length) delete n.shares;
  if (base.description !== (old.description || "")) n.description = base.description;
  n.date = moveLike(
    t.date,
    old.date,
    base.date,
    originalDay(
      old.date,
      members.map((x) => x.date),
    ),
  );
  if (base.card) {
    if (base.card !== old.card) {
      // Mudou a forma de pagamento: as parcelas ocupam faturas seguidas a partir da parcela aberta.
      n.card = base.card;
      n.invoiceMY = addMonth(invoiceMonth(base.date, card(base.card)), distance);
      delete n.account;
      delete n.due;
    } else if (t.card && base.date !== old.date) {
      const from = transactionInvoice(old),
        to = invoiceMonth(base.date, card(base.card));
      // Se a nova data continua no mesmo ciclo, respeita a fatura já atribuída.
      if (to !== invoiceMonth(old.date, card(old.card)))
        n.invoiceMY = addMonth(transactionInvoice(t), monthDiff(from, to));
    }
    return n;
  }
  if (old.card) {
    delete n.card;
    delete n.invoiceMY;
    n.account = base.account;
    n.due = onDay(addMonth(monthOf(base.due), distance), +base.due.slice(8));
  } else if (!t.card) {
    const oldDue = old.due || old.date;
    if (isOld || base.account !== old.account) n.account = base.account;
    n.due = moveLike(
      t.due || t.date,
      oldDue,
      base.due,
      originalDay(
        oldDue,
        members.filter((x) => !x.card).map((x) => x.due || x.date),
      ),
    );
  } else if (base.date !== old.date) n.invoiceMY = invoiceMonth(n.date, card(t.card));
  if (isOld) {
    if (!f.paid) delete n.payment;
    else {
      if (!validDate(f.payDate) || !account(f.payAccount) || !person(f.payPerson))
        throw Error("Preencha data, conta e pessoa do pagamento.");
      n.payment = {
        note: "",
        ...t.payment,
        id: t.payment?.id || id(),
        date: f.payDate,
        account: f.payAccount,
        person: f.payPerson,
        method: f.method,
      };
    }
  }
  return n;
}

/* Impede que uma fatura fique com pagamento maior que o total depois da edição. */
function checkInvoicePayments(before, after) {
  const totalIn = (rows, cid, my) => sum(rows.filter((t) => !t.past && t.card === cid && transactionInvoice(t) === my));
  before
    .filter((t) => t.card && !t.past)
    .forEach((t) => {
      const my = transactionInvoice(t),
        inv = invoice(t.card, my);
      if (inv.paid > inv.total - totalIn(before, t.card, my) + totalIn(after, t.card, my))
        throw Error(
          `A alteração deixaria a fatura ${cn(t.card)} de ${monthBR(my)} com pagamento maior que o total. Desfaça ou ajuste o pagamento da fatura primeiro.`,
        );
    });
}

/* Receita recorrente já lançada no mês. Uma receita com o mesmo nome, como a importada da planilha, também conta. */
function incomeTx(r, my) {
  return (
    S.transactions.find((t) => t.incomeId === r.id && t.incomeMY === my) ||
    S.transactions.find(
      (t) => t.kind === "income" && !t.incomeId && monthOf(t.date) === my && plain(t.description) === plain(r.name),
    )
  );
}

/* Receitas recorrentes que ainda não foram lançadas. */
function pendingIncomes(from, to) {
  const list = [];
  S.incomes.forEach((r) => {
    for (let my = r.start > from ? r.start : from; my <= to; my = addMonth(my, 1))
      if (activeBill(r, my) && !incomeTx(r, my)) list.push({ ...r, my, date: onDay(my, r.day) });
  });
  return list;
}

/* Quanto de cada despesa já era esperado: o valor da planilha ou do cadastro recorrente, ou a parcela de uma compra anterior. */
const plannedOf = (t) => t.planned ?? (t.billId || t.installN > 1 ? t.amount : 0);

/* Previsto e realizado por pessoa. Sem valor definido, soma contas recorrentes e parcelas já assumidas. */
function monthPlan(my) {
  const spent = spentIn(my),
    pending = billsFor(my).filter((b) => !billTx(b.id, my));
  return S.people.map((p) => {
    const mine = spent.filter((t) => t.person === p.id),
      waiting = pending.filter((b) => b.person === p.id),
      plan = S.plans.find((x) => x.my === my && x.person === p.id),
      auto = !plan && (waiting.length > 0 || mine.some((t) => t.billId));
    return {
      person: p.id,
      auto,
      planned: plan ? plan.amount : auto ? sum(mine, plannedOf) + sum(waiting) : null,
      actual: sum(mine),
    };
  });
}

/* O que passou do previsto, do maior para o menor. */
function overPlan(my) {
  const map = new Map();
  spentIn(my).forEach((t) => {
    const key = t.person + "|" + plain(t.description);
    if (!map.has(key))
      map.set(key, { label: t.description || "Sem descrição", person: t.person, planned: 0, actual: 0 });
    const x = map.get(key);
    x.planned += plannedOf(t);
    x.actual += t.amount;
  });
  return [...map.values()]
    .filter((x) => x.actual > x.planned)
    .sort((a, b) => b.actual - b.planned - (a.actual - a.planned));
}

function projectCost(p, my) {
  if (!p.enabled || ["cancelled", "completed"].includes(p.status) || my < monthOf(p.start)) return 0;
  if (p.end && my > monthOf(p.end)) return 0;
  const n = monthDiff(monthOf(p.start), my);
  if (p.count > 1) {
    if (n >= p.count) return 0;
    const q = Math.floor(p.amount / p.count),
      r = p.amount % p.count;
    return q + (n < r ? 1 : 0);
  }
  return n === 0 ? p.amount : 0;
}

function annualProjection(year) {
  const anchor = monthOf(today()),
    history = [1, 2, 3].map((n) => addMonth(anchor, -n));
  const variable = history.map((my) => sum(spentIn(my).filter((t) => !t.billId && !t.group)));
  const average = Math.round(sum(variable, (x) => x) / 3);
  const incomeAverage = Math.round(
    sum(history, (my) => sum(S.transactions.filter((t) => t.kind === "income" && monthOf(t.date) === my))) / 3,
  );
  const budget = sum(S.categories, (c) => c.budget);
  return Array.from({ length: 12 }, (_, j) => {
    const my = `${year}-${String(j + 1).padStart(2, "0")}`,
      transactions = spentIn(my),
      actual = sum(transactions);
    const past = my < anchor,
      knownFixed = sum(transactions.filter((t) => t.billId || t.group));
    const knownVariable = sum(transactions.filter((t) => !t.billId && !t.group));
    const recurring = sum(
      billsFor(my).filter((b) => !billTx(b.id, my)),
      (b) => b.amount,
    );
    const projects = sum(S.projects, (p) => projectCost(p, my));
    const estimatedVariable = past ? knownVariable : Math.max(knownVariable, average);
    const projected = past ? actual : knownFixed + estimatedVariable + recurring + projects;
    const knownIncome = sum(S.transactions.filter((t) => t.kind === "income" && monthOf(t.date) === my));
    const income = past
      ? knownIncome
      : S.incomes.some((r) => r.active)
        ? knownIncome + sum(pendingIncomes(my, my))
        : Math.max(knownIncome, incomeAverage);
    return {
      my,
      past,
      actual,
      knownFixed,
      recurring,
      projects,
      estimatedVariable,
      projected,
      income,
      budget,
      balance: income - projected,
    };
  });
}

/* Metas vinculadas a contas de reserva: aportes são transferências. */
function goalCurrent(g) {
  return g.account ? balance(g.account, onDay(ui.month, 31)) : g.initial || 0;
}
