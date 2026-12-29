"use strict";
/* Telas de cartões, faturas e contas recorrentes. */

/* Cartões e liquidação parcial de faturas. */
function viewCards() {
  const my = ui.month,
    selected = ui.card ? S.cards.filter((c) => c.id === ui.card) : S.cards;
  return `<div class="row no-print" style="margin-bottom:14px"><select aria-label="Cartão exibido" style="width:240px" onchange="ui.card=this.value;render()">${options(S.cards, ui.card, (x) => x.name, "Todos os cartões")}</select><button onclick="editCard()">＋ Cartão</button></div>
  <div class="note">A fatura usa o fechamento e vencimento cadastrados. O limite comprometido inclui parcelas futuras não liquidadas. Compras feitas no dia do fechamento entram na próxima fatura.</div>
  <div class="grid g3">${
    selected
      .map((c) => {
        const i = invoice(c.id, my),
          available = availableCard(c.id),
          others = sum(i.items, (t) => t.amount - ownPart(t)),
          past = sum(S.transactions.filter((t) => t.past && t.card === c.id && transactionInvoice(t) === my));
        return cardBox(
          c.name,
          `<div class="row between"><span>Fatura ${monthBR(my)}</span>${badge(invoiceStatus(i))}</div>
    <p class="big">${money(i.total)}</p><p>Pago: <strong class="good">${money(i.paid)}</strong><br>Saldo da fatura: <strong class="warn">${money(i.balance)}</strong>${others ? `<br>De outras pessoas: <strong>${money(others)}</strong>` : ""}${past ? `<br>Histórico importado, já quitado: <strong>${money(past)}</strong>` : ""}</p>
    <p class="small">Fecha dia ${c.closeDay} · Vence ${dateBR(i.due)}<br>Limite: ${money(c.limit)} · Disponível: <span class="${available < 0 ? "bad" : "good"}">${money(available)}</span></p>
    <div class="actions no-print"><button onclick="invoiceDetails('${c.id}','${my}')">Detalhar</button><button ${i.balance ? "" : "disabled"} onclick="payInvoice('${c.id}','${my}')">Pagar fatura</button><button onclick="editCard('${c.id}')">Editar</button></div>`,
          "Fatura do cartão",
        );
      })
      .join("") || empty("Cadastre seu cartão em Configurações ou no botão acima.")
  }</div>
  ${cardBox("Próximas seis faturas — a partir do período selecionado", `<div class="scroll"><table><thead><tr><th>Cartão</th>${Array.from({ length: 6 }, (_, j) => `<th>${monthBR(addMonth(my, j))}</th>`).join("")}</tr></thead><tbody>${selected.map((c) => `<tr><td>${esc(c.name)}</td>${Array.from({ length: 6 }, (_, j) => `<td>${money(invoice(c.id, addMonth(my, j)).balance)}</td>`).join("")}</tr>`).join("")}<tr><th>Total a liquidar</th>${Array.from({ length: 6 }, (_, j) => `<th>${money(sum(selected, (c) => invoice(c.id, addMonth(my, j)).balance))}</th>`).join("")}</tr></tbody></table></div>`)}
  ${selected
    .map((c) => {
      const i = invoice(c.id, my);
      return cardBox(
        "Compras — " + c.name,
        `<div class="scroll"><table class="stack"><thead><tr><th>Data</th><th>Descrição</th><th>Parcela</th><th>Valor</th><th><span class="sr-only">Ações</span></th></tr></thead><tbody>${i.items.map((t) => `<tr><td>${dateBR(t.date)}</td><td class="wrap">${esc(t.description)}${sharesNote(t)}</td><td>${t.group ? `${t.installN}/${t.installTotal}` : "—"}</td><td>${money(t.amount)}</td><td><button onclick="editMovement('${t.id}')">Editar</button></td></tr>`).join("") || `<tr><td colspan="5">Sem compras.</td></tr>`}</tbody></table></div>`,
        "Compras do cartão",
      );
    })
    .join("")}`;
}

function invoiceDetails(cid, my) {
  const i = invoice(cid, my);
  modal(
    "Fatura " + cn(cid) + " — " + monthBR(my),
    `<p>Total ${money(i.total)} · Pago ${money(i.paid)} · Restante ${money(i.balance)}</p><h3>Pagamentos</h3>${i.payments.map((p) => `<div class="row between"><span>${dateBR(p.date)} · ${esc(an(p.account))} · ${money(p.amount)}</span><button type="button" onclick="undoInvoicePayment('${p.id}')">Desfazer</button></div>`).join("") || empty("Nenhum pagamento.")}`,
    () => closeModal(),
    "Fechar",
  );
}

function payInvoice(cid, my) {
  const i = invoice(cid, my);
  if (!i.balance) {
    toast("Fatura sem saldo pendente.");
    return;
  }
  paymentForm(
    i.balance,
    (f) => {
      const amount = positiveAmount(f);
      if (amount > invoice(cid, my).balance) throw Error("O pagamento não pode exceder o saldo da fatura.");
      commit(
        [
          put("invoicePayments", {
            id: id(),
            card: cid,
            my,
            amount,
            date: paidOn(f, i.due),
            account: f.account,
            person: f.person,
            method: f.method,
            note: f.note,
          }),
        ],
        "Pagamento da fatura registrado; saldo da conta atualizado.",
      );
    },
    [i.due],
    "Pagar fatura " + cn(cid) + " — " + monthBR(my),
    true,
  );
}

function undoInvoicePayment(pid) {
  if (!confirm("Desfazer este pagamento de fatura?")) return;
  commit([del("invoicePayments", pid)], "Pagamento de fatura desfeito.");
}

/* Contas recorrentes: ocorrência vinculada à transação exata. */
function viewBills() {
  const my = ui.month,
    active = S.bills.filter((b) => activeBill(b, my) || billTx(b.id, my));
  return `<div class="row between no-print" style="margin-bottom:14px"><span>Competência: ${esc(labelMY(my))}</span><button class="primary" onclick="editBill()">＋ Conta recorrente</button></div>
  ${cardBox(
    "Contas do período",
    `<div class="scroll"><table class="stack"><thead><tr><th>Conta</th><th>Previsto</th><th>Vence</th><th>Situação</th><th>Ações</th></tr></thead><tbody>${
      active
        .map((b) => {
          const t = billTx(b.id, my),
            st = billOccurrenceStatus(b, my);
          return `<tr><td>${esc(b.name)}${b.active ? "" : `<br><small class="muted">Pausada</small>`}</td><td>${money(b.amount)}</td><td>${dateBR(onDay(my, b.dueDay))}</td><td>${badge(st)}${t?.card ? `<br>Fatura ${monthBR(transactionInvoice(t))}` : ""}${t ? `<br><small>Real: ${money(t.amount)}</small>` : ""}</td><td><div class="actions">${t ? `${t.card ? `<button onclick="payInvoice('${t.card}','${transactionInvoice(t)}')">Fatura</button>` : !t.payment ? `<button onclick="payExpense('${t.id}')">Pagar</button>` : ""}<button onclick="undoBill('${b.id}','${my}')">Desfazer ocorrência</button>` : `<button onclick="payBill('${b.id}','${my}')">Registrar</button>`}<button onclick="editBill('${b.id}')">Editar conta</button></div></td></tr>`;
        })
        .join("") || `<tr><td colspan="5">Nenhuma conta ativa neste período.</td></tr>`
    }</tbody></table></div>`,
  )}
  ${incomesBox(my)}
  ${cardBox("Todas as contas cadastradas", `<div class="scroll"><table class="stack"><thead><tr><th>Nome</th><th>Valor</th><th>Recorrência</th><th>Início / término</th><th>Ativa</th><th><span class="sr-only">Ações</span></th></tr></thead><tbody>${S.bills.map((b) => `<tr><td>${esc(b.name)}</td><td>${money(b.amount)}</td><td>${{ monthly: "Mensal", quarterly: "Trimestral", annual: "Anual", once: "Uma vez" }[b.recurrence]}</td><td>${monthBR(b.start)} → ${b.end ? monthBR(b.end) : "Sem fim"}${b.count ? ` · ${b.count} ocorrências` : ""}</td><td>${b.active ? "Sim" : "Não"}</td><td><div class="actions"><button onclick="editBill('${b.id}')">Editar</button><button onclick="toggleBill('${b.id}')">${b.active ? "Pausar" : "Ativar"}</button><button class="danger" onclick="deleteBill('${b.id}')">Excluir</button></div></td></tr>`).join("")}</tbody></table></div>`)} `;
}

function editBill(bid = "") {
  const b = S.bills.find((x) => x.id === bid) || {
    name: "",
    amount: 0,
    dueDay: 10,
    start: ui.month,
    end: "",
    count: "",
    recurrence: "monthly",
    cat: S.categories[0]?.id,
    person: S.people[0]?.id,
  };
  modal(
    bid ? "Editar conta recorrente" : "Nova conta recorrente",
    `<div class="formgrid">
  ${field("name", "Nome", b.name, "text", "required")}
  ${field("amount", "Valor previsto (R$)", amtInput(b.amount), "text", "required")}
  ${field("dueDay", "Dia de vencimento", b.dueDay, "number", 'min="1" max="31" required')}
  ${selectField(
    "recurrence",
    "Recorrência",
    simpleOptions(
      [
        ["monthly", "Mensal"],
        ["quarterly", "Trimestral"],
        ["annual", "Anual"],
        ["once", "Uma vez"],
      ],
      b.recurrence,
    ),
    'onchange="calculateBillEnd()"',
  )}
  ${field("start", "Início", b.start, "month", 'required onchange="calculateBillEnd()"')}
  ${field("count", "Quantidade de ocorrências — opcional", b.count || "", "number", 'min="1" max="600" oninput="calculateBillEnd()"')}
  ${field("end", "Término inclusivo — opcional", b.end || "", "month")}
  ${selectField("cat", "Categoria", options(S.categories, b.cat))}
  ${selectField("person", "Responsável", options(S.people, b.person))}
  <div class="full">${field("note", "Observação", b.note || "")}</div></div>`,
    (f) => {
      const amount = positiveAmount(f),
        dueDay = +f.dueDay,
        count = f.count ? +f.count : null;
      if (!f.name.trim() || !validMY(f.start) || dueDay < 1 || dueDay > 31 || !Number.isInteger(dueDay))
        throw Error("Preencha nome, início e vencimento válidos.");
      if (count && (!Number.isInteger(count) || count < 1 || count > 600)) throw Error("Quantidade inválida.");
      if (f.end && (!validMY(f.end) || f.end < f.start)) throw Error("Término anterior ao início.");
      const record = {
        ...b,
        id: bid || id(),
        name: f.name.trim(),
        amount,
        dueDay,
        start: f.start,
        end: f.end,
        count,
        recurrence: f.recurrence,
        cat: f.cat,
        person: f.person,
        note: f.note,
        active: b.active ?? true,
      };
      commit([put("bills", record)], "Conta recorrente salva.");
    },
  );
}

function calculateBillEnd() {
  const start = $("#start").value,
    n = +$("#count").value,
    rec = $("#recurrence").value;
  if (validMY(start) && Number.isInteger(n) && n > 0) $("#end").value = addMonth(start, recurrenceStep(rec) * (n - 1));
}

function toggleBill(bid) {
  const b = S.bills.find((x) => x.id === bid);
  save([put("bills", { ...b, active: !b.active })]);
}

function deleteBill(bid) {
  if (!confirm("Excluir o cadastro recorrente? Movimentações anteriores serão mantidas.")) return;
  save([del("bills", bid)]);
}

function payBill(bid, my) {
  const b = S.bills.find((x) => x.id === bid);
  if (!b || billTx(bid, my)) {
    toast("Esta ocorrência já foi registrada.");
    return;
  }
  modal(
    "Registrar ocorrência — " + b.name,
    `<div class="note">Competência ${monthBR(my)}. Uma cobrança no cartão será liquidada pela fatura, sem saída imediata de caixa.</div><div class="formgrid">
  ${field("amount", "Valor real (R$)", amtInput(b.amount), "text", "required")}
  ${field("date", "Data da cobrança / pagamento", today(), "date", "required")}
  ${selectField("person", "Quem realizou / pagou", options(S.people, b.person))}
  ${selectField(
    "mode",
    "Forma",
    simpleOptions(
      [
        ["direct", "Pagar com conta financeira"],
        ["credit", "Cobrar no cartão"],
      ],
      "direct",
    ),
  )}
  ${selectField("account", "Conta de origem", options(dailyAccounts(), dailyAccounts()[0]?.id))}
  ${selectField(
    "card",
    "Cartão — se selecionado",
    options(S.cards, "", (x) => x.name, "Selecione"),
  )}
  ${selectField(
    "method",
    "Meio de pagamento",
    simpleOptions(
      S.methods.map((m) => [m, m]),
      S.methods[0],
    ),
  )}
  ${field("note", "Observação")}
  </div>`,
    (f) => {
      const amount = positiveAmount(f);
      if (!validDate(f.date) || !person(f.person)) throw Error("Data ou pessoa inválida.");
      if (billTx(bid, my)) throw Error("A ocorrência já existe.");
      const t = {
        id: id(),
        kind: "expense",
        amount,
        date: onDay(my, b.dueDay),
        due: onDay(my, b.dueDay),
        person: f.person,
        cat: b.cat,
        description: b.name,
        billId: bid,
        billMY: my,
        planned: b.amount,
        createdAt: new Date().toISOString(),
      };
      if (f.mode === "credit") {
        if (!card(f.card)) throw Error("Selecione um cartão.");
        t.card = f.card;
        t.purchaseDate = f.date;
        t.invoiceMY = invoiceMonth(f.date, card(f.card));
      } else {
        if (!account(f.account)) throw Error("Selecione uma conta.");
        t.account = f.account;
        t.payment = newPayment(f);
      }
      commit([put("transactions", t)], "Ocorrência registrada com vínculo único.");
    },
    "Registrar",
  );
}

function undoBill(bid, my) {
  const t = billTx(bid, my);
  if (!t) return;
  if (!confirm("Remover esta ocorrência e desfazer seu efeito no caixa?")) return;
  try {
    save(deleteTransactions([t]), "Ocorrência desfeita, independentemente do mês do pagamento.");
  } catch (e) {
    toast(e.message, true);
  }
}
