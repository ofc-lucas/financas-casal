"use strict";
/* Tela de movimentações: filtros, lista, cadastro, edição, exclusão e pagamentos. */

/* Movimentações, filtros estáveis, seleção em lote e paginação. */
function filteredTransactions() {
  const totals = ui.filters.status ? invoiceTotals() : null;
  const f = ui.filters,
    q = f.q.toLocaleLowerCase("pt-BR"),
    my = f.month === "current" ? ui.month : f.month;
  return S.transactions
    .filter((t) => {
      if (my && monthOf(t.date) !== my) return false;
      if (f.kind && t.kind !== f.kind) return false;
      if (f.person && t.person !== f.person) return false;
      if (f.account && ![t.account, t.from, t.to, t.payment?.account].includes(f.account)) return false;
      if (f.card && t.card !== f.card) return false;
      if (f.cat && t.cat !== f.cat) return false;
      if (f.status && status(t, totals) !== f.status) return false;
      if (
        q &&
        !`${t.description || ""} ${pn(t.person)} ${(t.shares || []).map((x) => debtorName(x.debtor)).join(" ")} ${an(t.account)} ${t.card ? cn(t.card) : ""} ${catn(t.cat)}`
          .toLocaleLowerCase("pt-BR")
          .includes(q)
      )
        return false;
      return true;
    })
    .sort((a, b) => {
      const va =
        ui.sort === "amount"
          ? a.amount
          : ui.sort === "person"
            ? pn(a.person)
            : ui.sort === "description"
              ? a.description || ""
              : a.date;
      const vb =
        ui.sort === "amount"
          ? b.amount
          : ui.sort === "person"
            ? pn(b.person)
            : ui.sort === "description"
              ? b.description || ""
              : b.date;
      return ui.dir * (typeof va === "number" ? va - vb : String(va).localeCompare(String(vb), "pt-BR"));
    });
}

function filterSelect(name, label, html) {
  return `<select data-filter="${name}" aria-label="${esc(label)}">${html}</select>`;
}

function activeFilters() {
  const f = ui.filters;
  return (
    ["kind", "person", "account", "card", "cat", "status"].filter((k) => f[k]).length + (f.month !== "current" ? 1 : 0)
  );
}

function filterLabel() {
  const n = activeFilters();
  return n ? `Filtros (${n} em uso)` : "Filtros";
}

function viewMovements() {
  const f = ui.filters,
    months = [...new Set(S.transactions.map((t) => monthOf(t.date)))].sort().reverse();
  return `<div class="filters no-print ${ui.filtersOpen ? "open" : ""}">
  <input id="search" value="${esc(f.q)}" placeholder="Buscar descrição, pessoa, conta…" aria-label="Buscar movimentações">
  <button id="filterToggle" aria-expanded="${!!ui.filtersOpen}" onclick="ui.filtersOpen=!ui.filtersOpen;render()">${filterLabel()}</button>
  ${filterSelect("month", "Período", simpleOptions([["current", "Mês selecionado"], ["", "Todos os meses"], ...months.map((m) => [m, labelMY(m)])], f.month))}
  ${filterSelect(
    "kind",
    "Tipo",
    simpleOptions(
      [
        ["", "Todos os tipos"],
        ["income", "Receita"],
        ["expense", "Despesa"],
        ["transfer", "Transferência"],
      ],
      f.kind,
    ),
  )}
  ${filterSelect("person", "Pessoa", options(S.people, f.person, undefined, "Todas as pessoas"))}
  ${filterSelect(
    "account",
    "Conta",
    options(S.accounts, f.account, (x) => x.name, "Todas as contas"),
  )}
  ${filterSelect(
    "card",
    "Cartão",
    options(S.cards, f.card, (x) => x.name, "Todos os cartões"),
  )}
  ${filterSelect(
    "cat",
    "Categoria",
    options(S.categories, f.cat, (x) => x.name, "Todas as categorias"),
  )}
  ${filterSelect(
    "status",
    "Status",
    simpleOptions(
      [
        ["", "Todos os status"],
        ["paid", "Pago / recebido"],
        ["pending", "A vencer / a receber"],
        ["overdue", "Vencido"],
      ],
      f.status,
    ),
  )}
  <button onclick="resetFilters()">Limpar filtros</button>
  </div>
  <div class="row no-print" style="margin-bottom:14px"><button onclick="exportCSV(true)">CSV filtrado</button><button onclick="exportCSV(false)">CSV completo</button><button onclick="bulkPay()">Pagar selecionados</button><button class="danger" onclick="bulkDelete()">Excluir selecionados</button></div>
  <div id="transactionResults">${transactionResults()}</div>`;
}

function bindMovementFilters() {
  let timer;
  $("#search").addEventListener("input", (e) => {
    ui.filters.q = e.target.value;
    clearTimeout(timer);
    timer = setTimeout(() => {
      ui.pageNo = 1;
      showResults();
    }, 180);
  });
  document.querySelectorAll("[data-filter]").forEach((el) =>
    el.addEventListener("change", (e) => {
      ui.filters[e.target.dataset.filter] = e.target.value;
      ui.pageNo = 1;
      showResults();
      $("#filterToggle").textContent = filterLabel();
    }),
  );
}

function resetFilters() {
  ui.filters = { q: "", month: "current", kind: "", person: "", account: "", card: "", cat: "", status: "" };
  ui.selected.clear();
  ui.pageNo = 1;
  render();
}

function sortBy(col) {
  ui.dir = ui.sort === col ? -ui.dir : col === "amount" ? -1 : 1;
  ui.sort = col;
  showResults();
}

function toggleSelection(tid, checked) {
  checked ? ui.selected.add(tid) : ui.selected.delete(tid);
  const n = $("#selectedCount");
  if (n) n.textContent = ui.selected.size;
}

/* Ações em lote só alcançam o que está no resultado atual dos filtros (todas as páginas). */
function selectedTransactions() {
  return filteredTransactions().filter((t) => ui.selected.has(t.id));
}

function selectPage(checked) {
  const a = filteredTransactions().slice((ui.pageNo - 1) * ui.pageSize, ui.pageNo * ui.pageSize);
  a.forEach((t) => toggleSelection(t.id, checked));
  showResults();
}

function showResults() {
  keepFocus(() => {
    $("#transactionResults").innerHTML = transactionResults();
    labelCells();
  });
}

function sortHead(col, label) {
  const on = ui.sort === col;
  return `<th class="keep" ${on ? `aria-sort="${ui.dir > 0 ? "ascending" : "descending"}"` : ""}><button onclick="sortBy('${col}')">${label} <span aria-hidden="true">${on ? (ui.dir > 0 ? "↑" : "↓") : "↕"}</span></button></th>`;
}

function transactionResults() {
  const rows = filteredTransactions(),
    visible = new Set(rows.map((t) => t.id));
  ui.selected.forEach((tid) => {
    if (!visible.has(tid)) ui.selected.delete(tid);
  });
  const pagesN = Math.max(1, Math.ceil(rows.length / ui.pageSize));
  ui.pageNo = Math.min(ui.pageNo, pagesN);
  const display = rows.slice((ui.pageNo - 1) * ui.pageSize, ui.pageNo * ui.pageSize);
  const expenses = rows.filter((t) => t.kind === "expense"),
    totals = invoiceTotals();
  return `<div class="grid g4">${kpi("Resultados", rows.length)}${kpi("Despesas filtradas", money(sum(expenses)))}${kpi("Despesas liquidadas", money(sum(expenses.filter((t) => status(t, totals) === "paid"))), "good")}${kpi("Receitas filtradas", money(sum(rows.filter((t) => t.kind === "income"))), "good")}</div>
  <section class="card">
  <div class="scroll"><table class="stack moves"><thead><tr>
  <th class="keep"><input type="checkbox" aria-label="Selecionar página" onchange="selectPage(this.checked)"></th>
  ${sortHead("date", "Data")}<th>Tipo</th>
  ${sortHead("person", "Pessoa")}<th>Conta / cartão</th><th>Categoria</th>
  ${sortHead("description", "Descrição")}<th>Parcela</th>
  ${sortHead("amount", "Valor")}<th>Status</th><th>Ações</th>
  </tr></thead><tbody>${
    display
      .map(
        (t) => `<tr>
  <td class="m-check"><input type="checkbox" aria-label="Selecionar movimentação ${esc(t.description || dateBR(t.date))}" ${ui.selected.has(t.id) ? "checked" : ""} onchange="toggleSelection('${t.id}',this.checked)"></td>
  <td class="m-date">${dateBR(t.date)}${t.due ? `<br><small class="muted">Vence ${dateBR(t.due)}</small>` : ""}</td>
  <td class="m-kind">${{ income: "💚 Receita", expense: "💸 Despesa", transfer: "⇄ Transferência" }[t.kind]}</td>
  <td class="m-person">${who(person(t.person))}</td>
  <td class="m-account">${esc(t.kind === "transfer" ? an(t.from) + " → " + an(t.to) : t.card ? cn(t.card) : an(t.account))}
  ${t.card ? `<br><small class="muted">Fatura ${monthBR(transactionInvoice(t))}</small>` : ""}
  ${t.payment ? `<br><small class="good">Pago: ${dateBR(t.payment.date)} · ${esc(an(t.payment.account))}</small>` : ""}</td>
  <td class="m-cat ${t.cat ? "" : "m-none"}">${t.cat ? esc(catn(t.cat)) : "—"}</td><td class="wrap m-desc">${esc(t.description || "—")}${sharesNote(t)}</td>
  <td class="m-inst ${t.installTotal > 1 ? "" : "m-none"}">${t.installTotal > 1 ? `${t.installN}/${t.installTotal}` : "—"}</td><td class="m-value">${money(t.amount)}</td><td class="m-status">${badge(status(t, totals), t.kind)}${t.past ? `<br><small class="muted">Histórico</small>` : ""}</td>
  <td class="m-actions"><div class="actions">${t.past ? "" : t.kind === "expense" && !t.card ? (t.payment ? `<button onclick="undoExpense('${t.id}')">Desfazer pagamento</button>` : `<button onclick="payExpense('${t.id}')">Pagar</button>`) : t.card ? `<button onclick="ui.card='${t.card}';ui.month='${transactionInvoice(t)}';go('cards')">Fatura</button>` : ""}
  <button onclick="editMovement('${t.id}')">Editar</button><button class="danger" onclick="deleteMovement('${t.id}')">Excluir</button></div></td>
  </tr>`,
      )
      .join("") || `<tr><td colspan="11">${empty("Nenhum resultado. Os filtros continuam disponíveis.")}</td></tr>`
  }</tbody></table></div>
  <div class="row between no-print" style="margin-top:12px"><span>${rows.length} resultados · <span id="selectedCount">${ui.selected.size}</span> selecionados</span><div class="row"><button ${ui.pageNo <= 1 ? "disabled" : ""} onclick="ui.pageNo--;showResults()">Anterior</button><span>${ui.pageNo} / ${pagesN}</span><button ${ui.pageNo >= pagesN ? "disabled" : ""} onclick="ui.pageNo++;showResults()">Próxima</button></div></div></section>`;
}

/* Cadastro e edição de movimentações. */
function movement(kind = "", editId = "", scope = "single", shared = false) {
  const old = S.transactions.find((t) => t.id === editId);
  const t = old || {
    kind: kind || "expense",
    date: today(),
    due: today(),
    amount: 0,
    person: S.people[0]?.id,
    account: dailyAccounts()[0]?.id,
    cat: S.categories[0]?.id,
  };
  // Mantém na lista um meio antigo que já não esteja cadastrado.
  const method = t.payment ? t.payment.method || "" : S.methods.includes("Pix") ? "Pix" : S.methods[0],
    methods = S.methods.includes(method) ? S.methods : [method, ...S.methods];
  modal(
    old ? "Editar movimentação" : "Nova movimentação",
    `${old?.past ? `<div class="note">Histórico importado: já está quitado. Aparece nos gastos e relatórios, mas não muda saldo, faturas nem cobranças.</div>` : ""}
  <div class="formgrid">
  ${selectField(
    "kind",
    "Tipo",
    simpleOptions(
      [
        ["expense", "Despesa"],
        ["income", "Receita"],
        ["transfer", "Transferência"],
      ],
      t.kind,
    ),
    'onchange="movementFields()"',
  )}
  ${selectField("person", "Quem realizou / recebeu", options(S.people, t.person))}
  ${field("amount", t.group ? "Valor desta parcela (R$)" : "Valor (R$)", amtInput(t.amount), "text", 'required inputmode="decimal" oninput="updateShares()"')}
  ${field("date", "Data / competência", t.date, "date", "required")}
  <div class="full">${field("description", "Descrição", t.description || "")}</div>
  <div id="expenseFields" class="full">
    <div class="formgrid">
    ${selectField("cat", "Categoria", options(S.categories, t.cat))}
    ${selectField(
      "mode",
      "Pagamento",
      simpleOptions(
        [
          ["direct", "Conta financeira"],
          ["credit", "Cartão de crédito"],
        ],
        t.card ? "credit" : "direct",
      ),
      'onchange="movementFields()"',
    )}
    ${selectField("account", "Conta financeira", options(dailyAccounts(t.account || t.payment?.account), t.account || t.payment?.account))}
    ${selectField(
      "card",
      "Cartão",
      options(S.cards, t.card, (x) => x.name, "Selecione"),
    )}
    ${field("due", "Vencimento — despesas sem cartão", t.due || t.date, "date")}
    </div>
    <div id="paidBox" class="${old?.past ? "off" : ""}"><label><input name="paid" type="checkbox" onchange="movementFields()" ${!old || old.payment ? "checked" : ""}> ${old ? "Já paga" : "Já paga na data informada — em compra parcelada, só a primeira parcela"}</label></div>
    <div id="paymentFields" class="formgrid">
    ${selectField(
      "method",
      "Meio de pagamento",
      simpleOptions(
        methods.map((m) => [m, m]),
        method,
      ),
    )}
    ${old ? field("payDate", "Data do pagamento", t.payment?.date || today(), "date") + selectField("payAccount", "Conta que pagou", options(dailyAccounts(t.payment?.account || t.account), t.payment?.account || t.account)) + selectField("payPerson", "Quem pagou", options(S.people, t.payment?.person || t.person)) : ""}
    </div>
    ${shareFields(t, shared)}
    <p id="cardHint" class="muted small">Cartão: a saída de dinheiro ocorrerá ao pagar a fatura.</p>
    ${
      !old
        ? `<div class="formgrid">
    ${field("count", "Número de parcelas", 1, "number", 'min="1" max="120"')}
    ${field("first", "Primeira parcela — mês opcional", "", "month")}
    </div><div class="note">Com várias parcelas, o valor informado é o total da compra. Centavos serão distribuídos sem divergência. Sem mês explícito, usa-se o ciclo do cartão ou o mês da data.</div>`
        : t.group
          ? `<div class="note">Edição: ${esc({ single: "somente esta parcela", future: "esta e próximas", all: "todo o parcelamento" }[scope])}. Só o que você mudar será levado às outras parcelas. O pagamento informado vale apenas para esta.</div>`
          : ""
    }
  </div>
  <div id="incomeFields" class="full">${selectField("incomeAccount", "Receber em", options(dailyAccounts(t.account), t.account))}</div>
  <div id="transferFields" class="full"><div class="formgrid">
  ${selectField("from", "Conta de origem", options(S.accounts, t.from))}
  ${selectField("to", "Conta de destino", options(S.accounts, t.to))}
  </div></div>
  </div>`,
    (f) => saveMovement(f, old, scope),
  );
  movementFields();
  updateShares();
  if (old) {
    $("#kind").disabled = true;
    $("#kind").name = "lockedKind";
  }
}

function movementFields() {
  const kind = $("#kind").value,
    credit = $("#mode").value === "credit";
  $("#expenseFields").hidden = kind !== "expense";
  $("#incomeFields").hidden = kind !== "income";
  $("#transferFields").hidden = kind !== "transfer";
  $("#card").parentElement.hidden = !credit;
  $("#account").parentElement.hidden = credit;
  $("#due").parentElement.hidden = credit;
  $("#paidBox").hidden = credit;
  $("#cardHint").hidden = !credit;
  $("#paymentFields").hidden = credit || !$("[name=paid]").checked;
}

function editMovement(tid) {
  const t = S.transactions.find((x) => x.id === tid);
  if (!t) return;
  if (!t.group) {
    movement("", tid);
    return;
  }
  modal(
    "Editar parcelamento",
    selectField(
      "scope",
      "Alcance da alteração",
      simpleOptions(
        [
          ["single", "Somente esta parcela"],
          ["future", "Esta e as próximas"],
          ["all", "Todo o parcelamento"],
        ],
        "single",
      ),
    ),
    (f) => {
      closeModal();
      movement("", tid, f.scope);
    },
    "Continuar",
  );
}

function positiveAmount(f) {
  const n = cents(f.amount);
  if (n <= 0) throw Error("O valor deve ser maior que zero.");
  return n;
}

function saveMovement(f, old, scope) {
  const kind = old?.kind || f.kind,
    amount = positiveAmount(f);
  if (!validDate(f.date)) throw Error("Data inválida.");
  if (!person(f.person)) throw Error("Selecione uma pessoa.");
  const base = { kind, amount, date: f.date, person: f.person, description: (f.description || "").trim() };
  if (kind === "income") {
    if (!account(f.incomeAccount)) throw Error("Selecione a conta de recebimento.");
    base.account = f.incomeAccount;
  }
  if (kind === "transfer") {
    if (!account(f.from) || !account(f.to) || f.from === f.to) throw Error("Selecione duas contas diferentes.");
    base.from = f.from;
    base.to = f.to;
    const ga = S.goals.find((g) => g.account === f.to);
    if (ga) base.goalId = ga.id;
  }
  if (kind === "expense") {
    if (!category(f.cat)) throw Error("Selecione uma categoria.");
    base.cat = f.cat;
    base.shares = readShares(f, amount);
    if (f.mode === "credit") {
      if (!card(f.card)) throw Error("Selecione um cartão.");
      base.card = f.card;
    } else {
      if (!account(f.account)) throw Error("Selecione uma conta.");
      if (!validDate(f.due)) throw Error("Informe um vencimento válido.");
      base.account = f.account;
      base.due = f.due;
    }
  }
  if (old) updateMovement(f, base, old, scope);
  else createMovement(f, base);
}

function createMovement(f, base) {
  const count = base.kind === "expense" ? Number(f.count || 1) : 1,
    amount = base.amount;
  if (!Number.isInteger(count) || count < 1 || count > 120) throw Error("Número de parcelas inválido.");
  if (f.first && !validMY(f.first)) throw Error("Mês inicial inválido.");
  const group = count > 1 ? id() : null,
    q = Math.floor(amount / count),
    rem = amount % count;
  if (q === 0) throw Error("O valor total é insuficiente para a quantidade de parcelas.");
  const first = f.first || monthOf(f.date),
    invoiceMY = base.card ? invoiceMonth(f.date, card(base.card)) : "";
  // O vencimento da primeira parcela nunca fica antes do mês inicial escolhido.
  const firstDue = base.due && f.first && monthOf(base.due) < f.first ? f.first : monthOf(base.due);
  const changes = usedNewDebtors(base.shares || []),
    shares = sharesByInstallment(base.shares || [], count);
  for (let j = 0; j < count; j++) {
    const t = { ...clone(base), id: id(), createdAt: new Date().toISOString(), amount: q + (j < rem ? 1 : 0) };
    if (shares[j].length) t.shares = shares[j];
    else delete t.shares;
    if (base.card) t.invoiceMY = invoiceMY;
    if (count > 1) {
      t.group = group;
      t.installN = j + 1;
      t.installTotal = count;
      t.purchaseDate = f.date;
      t.date = onDay(addMonth(first, j), +f.date.slice(8));
      if (base.card) t.invoiceMY = addMonth(f.first || invoiceMY, j);
      else t.due = onDay(addMonth(firstDue, j), +base.due.slice(8));
    }
    // Só a primeira parcela pode nascer paga; as próximas ficam a vencer.
    if (base.kind === "expense" && !base.card && f.paid && j === 0)
      t.payment = { id: id(), date: t.date, account: f.account, person: f.person, method: f.method, note: "" };
    changes.push(put("transactions", t));
  }
  commit(
    changes,
    count > 1 ? `${count} parcelas criadas; soma exata de ${money(amount)}.` : "Movimentação registrada.",
  );
}

/* Edição: somente o que mudou no formulário é levado às outras parcelas.
   O pagamento informado vale apenas para a parcela aberta. */
function updateMovement(f, base, old, scope) {
  const members = old.group ? S.transactions.filter((t) => t.group === old.group) : [old];
  const targets =
    scope === "single" ? [old] : members.filter((t) => t === old || scope === "all" || t.installN >= old.installN);
  const next =
    base.kind === "expense" ? targets.map((t) => updatedExpense(t, f, base, old, members)) : [{ ...old, ...base }];
  if (base.kind === "expense") {
    if (base.card && targets.some((t) => t.payment && !t.card))
      throw Error("Há parcela ou despesa já paga nesta alteração. Desfaça o pagamento antes de converter para cartão.");
    checkInvoicePayments(targets, next);
    checkReceipts(targets, next);
    const paidOthers = targets.filter((t, j) => t !== old && t.payment && t.amount !== next[j].amount).length;
    if (
      paidOthers &&
      !confirm(
        `${paidOthers} outra(s) parcela(s) já paga(s) também mudarão de valor, alterando o saldo das contas. Continuar?`,
      )
    )
      return;
  }
  const byId = new Map(next.map((t) => [t.id, t]));
  commit(
    [...usedNewDebtors(base.shares || []), ...next.map((t) => put("transactions", t))],
    old.payment && !byId.get(old.id).payment
      ? "Movimentação atualizada; pagamento removido."
      : "Movimentação atualizada.",
  );
}

/* Mudanças que excluem as movimentações; recusa se sobrar pagamento de fatura ou recebimento sem compra. */
/* ignored: pagamentos de fatura que serão excluídos junto com as compras. */
function deleteTransactions(targets, ignored = []) {
  for (const c of S.cards) {
    const months = [...new Set(targets.filter((t) => t.card === c.id && !t.past).map(transactionInvoice))];
    for (const my of months) {
      const inv = invoice(c.id, my),
        removed = sum(targets.filter((t) => !t.past && t.card === c.id && transactionInvoice(t) === my));
      const paid = sum(inv.payments.filter((p) => !ignored.includes(p)));
      if (paid > inv.total - removed) throw Error("Desfaça os pagamentos da fatura antes de excluir estas compras.");
    }
  }
  checkReceipts(targets);
  return targets.map((t) => del("transactions", t.id));
}

/* Tira da seleção o que não existe mais. */
function pruneSelection() {
  if (!ui.selected.size) return;
  const ids = new Set(S.transactions.map((t) => t.id));
  ui.selected.forEach((tid) => {
    if (!ids.has(tid)) ui.selected.delete(tid);
  });
}

function deleteMovement(tid) {
  const t = S.transactions.find((x) => x.id === tid);
  if (!t) return;
  if (t.group) {
    modal(
      "Excluir parcelamento",
      selectField(
        "scope",
        "Excluir",
        simpleOptions(
          [
            ["single", "Somente esta parcela"],
            ["future", "Esta e as próximas"],
            ["all", "Todas as parcelas"],
          ],
          "single",
        ),
      ),
      (f) => {
        if (!confirm("Excluir os itens selecionados? Os efeitos no caixa também serão removidos.")) return;
        const changes = deleteTransactions(
          S.transactions.filter(
            (x) =>
              x.id === tid ||
              (x.group === t.group && (f.scope === "all" || (f.scope === "future" && x.installN >= t.installN))),
          ),
        );
        commit(changes, "Parcelas excluídas.");
      },
      "Excluir",
    );
  } else if (confirm("Excluir esta movimentação e seus efeitos no caixa?")) {
    try {
      save(deleteTransactions([t]), "Excluída.");
    } catch (e) {
      toast(e.message, true);
    }
  }
}

function bulkDelete() {
  const targets = selectedTransactions();
  if (!targets.length) {
    toast("Selecione movimentações.");
    return;
  }
  if (!confirm(`Excluir ${targets.length} movimentações, somando ${money(sum(targets))}, e seus efeitos no caixa?`))
    return;
  try {
    save(deleteTransactions(targets), "Movimentações excluídas.");
  } catch (e) {
    toast(e.message, true);
  }
}

/* Data de cada pagamento: a informada ou a do próprio vencimento. */
const paidOn = (f, due) => (f.when === "due" ? due : f.date);

/* Contas já vencidas podem ter sido pagas no dia. Se são de meses anteriores, a pessoa precisa escolher:
   sugerir hoje jogaria a saída para o mês errado. */
function whenField(dues) {
  if (dues.some((d) => d > today()) || dues.every((d) => d === today())) return "";
  const old = dues.some((d) => monthOf(d) < monthOf(today())),
    list = [
      ["due", dues.length === 1 ? `No vencimento, ${dateBR(dues[0])}` : "Cada uma no seu vencimento"],
      ["date", "Em outra data"],
    ];
  return selectField(
    "when",
    "Quando foi pago",
    simpleOptions(old ? [["", "Escolha…"], ...list] : list, old ? "" : "date"),
    `required onchange="payDateField()"`,
  );
}

function payDateField() {
  const when = $("[name=when]");
  if (when) $("#payDateBox").hidden = when.value !== "date";
}

function paymentForm(amount, callback, dues, title = "Registrar pagamento", allowAmount = false) {
  modal(
    title,
    `<div class="note">Valor: <strong>${money(amount)}</strong>. O pagamento afeta o saldo da conta na data efetiva.</div><div class="formgrid">
  ${selectField("account", "Conta de origem", options(dailyAccounts(), dailyAccounts()[0]?.id))}
  ${selectField("person", "Quem pagou", options(S.people, S.people[0]?.id))}
  ${whenField(dues)}
  <div id="payDateBox">${field("date", "Data efetiva", today(), "date", "required")}</div>
  ${selectField(
    "method",
    "Meio",
    simpleOptions(
      S.methods.map((m) => [m, m]),
      S.methods[0],
    ),
  )}
  ${allowAmount ? field("amount", "Valor (R$)", amtInput(amount), "text", 'required inputmode="decimal"') : ""}
  <div class="full">${field("note", "Observação")}</div></div>`,
    (f) => {
      if (!account(f.account) || !person(f.person) || !validDate(f.date)) throw Error("Preencha conta, pessoa e data.");
      callback(f);
    },
    "Confirmar pagamento",
  );
  payDateField();
}

const newPayment = (f, due) => ({
  id: id(),
  date: paidOn(f, due),
  account: f.account,
  person: f.person,
  method: f.method,
  note: f.note,
});

function payExpense(tid) {
  const t = S.transactions.find((t) => t.id === tid);
  if (!t || t.kind !== "expense" || t.card || t.payment || t.past) return;
  const due = t.due || t.date;
  paymentForm(
    t.amount,
    (f) => commit([put("transactions", { ...t, payment: newPayment(f, due) })], "Pagamento registrado."),
    [due],
  );
}

function undoExpense(tid) {
  const t = S.transactions.find((t) => t.id === tid);
  if (!t?.payment) return;
  if (confirm("Desfazer pagamento? A despesa permanecerá cadastrada.")) {
    const { payment, ...unpaid } = t;
    save([put("transactions", unpaid)], "Pagamento desfeito.");
  }
}

function bulkPay() {
  const targets = selectedTransactions();
  if (!targets.length) {
    toast("Selecione despesas.");
    return;
  }
  if (targets.some((t) => t.kind !== "expense" || t.card || t.payment || t.past)) {
    toast("Selecione apenas despesas pendentes sem cartão. Cartões são pagos por fatura.", true);
    return;
  }
  paymentForm(
    sum(targets),
    (f) => {
      const changes = targets.map((t) => put("transactions", { ...t, payment: newPayment(f, t.due || t.date) }));
      ui.selected.clear();
      commit(changes, `${targets.length} pagamentos registrados.`);
    },
    targets.map((t) => t.due || t.date),
    "Pagamento em lote",
  );
}

/* Corrige de uma vez a data de pagamentos já registrados no mês errado. */
function fixPaymentDates(my, pid = "") {
  const list = paidLater(my, pid);
  if (!list.length) return;
  modal(
    "Corrigir datas de pagamento",
    `<div class="note">Vencimentos de ${esc(labelMY(my))} registrados como pagos em outro mês. Desmarque o que foi pago com atraso de verdade.</div>
  ${selectField(
    "when",
    "Nova data",
    simpleOptions(
      [
        ["due", "Cada uma no seu vencimento"],
        ["date", "Uma data só"],
      ],
      "due",
    ),
    'onchange="payDateField()"',
  )}
  <div id="payDateBox">${field("date", "Data efetiva", onDay(my, 31), "date", "required")}</div>
  ${list
    .map(
      (x, j) =>
        `<div class="row between" style="margin:10px 0"><label><input type="checkbox" name="pay${j}" checked> ${esc(x.label)}<br><small class="muted">Vencia ${dateBR(x.due)} · registrado em ${dateBR(x.date)}</small></label><strong>${money(x.amount)}</strong></div>`,
    )
    .join("")}`,
    (f) => {
      const chosen = list.filter((x, j) => f["pay" + j]);
      if (!chosen.length) throw Error("Marque pelo menos um pagamento.");
      if (!validDate(f.date)) throw Error("Data inválida.");
      commit(
        chosen.map((x) => x.move(paidOn(f, x.due))),
        `${chosen.length} data(s) corrigida(s).`,
      );
    },
    "Corrigir datas",
  );
  payDateField();
}
