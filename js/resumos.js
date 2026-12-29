"use strict";
/* Previsão de saldo e telas de consulta: Dashboard, calendário, relatório e exportação CSV. */

/* Página inicial: saldo de hoje, o que falta pagar e o que deve sobrar. */
function forecastCards(pid = "") {
  const f = cashForecast(ui.month, pid),
    tone = (v) => (v < 0 ? "bad" : "good"),
    notes = [];
  if (f.transfers)
    notes.push(
      `A sobra já considera <strong>${money(Math.abs(f.transfers))}</strong> em transferências agendadas ${f.transfers < 0 ? "para" : "vindas de"} ${pid ? "outras contas" : "dinheiro guardado"}.`,
    );
  if (f.income || f.owed) {
    const coming = [
      f.income ? `${money(f.income)} de receitas previstas` : "",
      f.owed ? `${money(f.owed)} que outras pessoas devem` : "",
    ].filter(Boolean);
    notes.push(
      `Ainda devem entrar ${coming.join(" e ")}. Se tudo entrar, sobram <strong class="${tone(f.expected)}">${money(f.expected)}</strong>.`,
    );
  }
  return `<div class="grid g3 forecast">${kpi("Saldo em conta hoje", money(f.balanceNow), tone(f.balanceNow))}${kpi("Falta pagar até " + dateBR(f.end), money(f.toPay), "warn")}${kpi("Previsto sobrar após pagar tudo", money(f.left), tone(f.left))}</div>
  ${notes.length ? `<div class="note">${notes.join("<br>")}</div>` : ""}`;
}

/* Fechamento do mês em três partes: o valor que ficou, uma frase de contexto e a conta que leva até ele.
   Histórico não passa pelas contas: se o mês só tem isso, a conta mostrada é receitas menos gastos. */
function closingBox(my, pid = "") {
  const c = monthClosing(my, pid),
    later = paidLater(my, pid),
    // Na visão individual, o dinheiro também pode ir para a conta da outra pessoa.
    [sent, received] = pid ? ["Transferido", "Recebido por transferência"] : ["Guardado", "Retirado do guardado"],
    history = c.pastIncome || c.pastExpenses,
    onlyHistory = history && !c.cashIn && !c.cashOut && !c.moved,
    left = onlyHistory ? c.result : c.end - c.toPay,
    tone = left < 0 ? "bad" : "good",
    result =
      c.result < 0
        ? `os gastos passaram as receitas em ${money(-c.result)}`
        : c.result
          ? `as receitas passaram os gastos em ${money(c.result)}`
          : "receitas e gastos ficaram iguais";
  if (!c.income && !c.expenses && !c.cashIn && !c.cashOut && !c.moved && !c.toPay && !later.length)
    return cardBox("Fechamento do mês", empty("Nenhum movimento neste mês."));
  const steps = onlyHistory
    ? [
        ["", "Receitas", c.income],
        ["−", "Gastos", c.expenses],
      ]
    : [
        ["", "Saldo anterior", c.start],
        ["+", "Entrou", c.cashIn],
        ["−", "Saiu", c.cashOut],
        ...(c.moved ? [c.moved < 0 ? ["−", sent, -c.moved] : ["+", received, c.moved]] : []),
        ...(c.toPay ? [["−", "Falta pagar", c.toPay]] : []),
      ];
  return cardBox(
    "Fechamento do mês",
    `<div class="closing-top"><span class="closing-tag ${tone}">${left < 0 ? "Mês negativo" : "Mês positivo"}</span>
  <strong class="closing-value ${tone}">${money(left)}</strong>
  <span class="muted">${onlyHistory ? "Receitas menos gastos do mês" : c.toPay ? "Fica nas contas depois de pagar o que falta deste mês" : "Ficou nas contas no fim do mês"}</span></div>
  <dl class="closing-steps">${steps
    .map(
      ([sign, label, value]) =>
        `<div><dt>${sign ? `<span class="closing-sign">${sign}</span>` : ""}${label}</dt><dd class="${value < 0 ? "bad" : ""}">${money(value)}</dd></div>`,
    )
    .join("")}</dl>
  ${onlyHistory ? "" : `<p class="muted closing-note">Só neste mês, sem o saldo anterior, ${result}.</p>`}
  ${history ? `<div class="note"><strong>O saldo das contas não inclui o histórico importado:</strong> ${money(c.pastIncome)} de receitas e ${money(c.pastExpenses)} de gastos.<br>Para incluir, desfaça a importação e importe de novo com a opção “Sim, lançar entradas e saídas nas contas”.</div>` : ""}
  ${later.length ? `<div class="note"><strong>${money(sum(later))} deste mês constam como pagos em outro mês.</strong> Por isso não aparecem em “Saiu”.<br><button class="no-print" style="margin-top:8px" onclick="fixPaymentDates('${my}','${pid}')">Corrigir datas</button></div>` : ""}`,
  );
}

function viewDashboard() {
  const my = ui.month,
    pid = viewPerson(),
    mine = ofPerson(pid),
    earned = (m) => sum(S.transactions.filter((t) => t.kind === "income" && monthOf(t.date) === m).filter(mine)),
    couple = spentIn(my),
    expenses = couple.filter(mine),
    cash = realCash(my).filter((e) => mine(account(e.account))),
    income = earned(my);
  const out = -sum(
    cash.filter((e) => e.delta < 0),
    (e) => e.delta,
  );
  const obs = obligations(my).filter(mine),
    earlier = overdueBefore(my).filter(mine),
    late = [...earlier, ...obs.filter((o) => o.status === "overdue")];
  const categories = S.categories
    .map((c) => ({ label: c.name, a: spentOn(c.id, expenses), b: pid ? spentOn(c.id, couple) : c.budget }))
    .filter((r) => r.a || r.b);
  const history = Array.from({ length: 6 }, (_, j) => {
    const m = addMonth(my, j - 5);
    return {
      label: m.slice(5),
      a: sum(spentIn(m).filter(mine)),
      b: earned(m),
    };
  });
  return `${personFilter()}<div class="note">📅 ${esc(labelMY(my))}. Gastos seguem a competência dos lançamentos; fluxo de caixa segue a data efetiva dos pagamentos. Transferências não são despesas.</div>
  ${late.length ? `<div class="card warn"><strong>⚠️ ${late.length} obrigação(ões) vencida(s): ${money(sum(late))}</strong></div>` : ""}
  ${earlier.length ? cardBox("Vencidas de meses anteriores", obligationTable(earlier)) : ""}
  ${closingBox(my, pid)}
  ${planBox(my, false, pid)}
  <div class="grid g4">${kpi("Gastos por competência", money(sum(expenses)))}${kpi("Receitas do mês", money(income), "good")}${kpi("Saídas efetivas do mês", money(out), "bad")}${kpi("Ainda a pagar no período", money(sum(obs)), "warn")}</div>
  <div class="grid g2">
  ${cardBox(
    "Contas financeiras — saldo no fim do período",
    dailyAccounts()
      .filter(mine)
      .map(
        (a) =>
          `<div class="row between"><span>${esc(a.name)} · ${esc(pn(a.person))}</span><strong class="${balance(a.id, onDay(my, 31)) < 0 ? "bad" : "good"}">${money(balance(a.id, onDay(my, 31)))}</strong></div><hr style="border:0;border-top:1px solid var(--border)">`,
      )
      .join("") || empty(pid ? "Nenhuma conta em nome desta pessoa." : "Cadastre uma conta."),
  )}
  ${cardBox("Obrigações do período", obligationTable(obs))}
  </div>
  ${receivablesSummary(pid)}
  <div class="grid g2">${cardBox("Gastos e receitas — últimos seis meses", barChart(history, ["Gastos", "Receitas"], 420))}
  ${pid ? cardBox("Gastos por categoria, comparados aos do casal", barChart(categories, [pn(pid), "Casal"], 420)) : cardBox("Gastos por categoria e orçamento", barChart(categories, ["Gastos", "Orçamento"], 420))}</div>
  ${
    pid
      ? ""
      : cardBox(
          "Fluxo de caixa por pessoa",
          `<div class="scroll"><table><thead><tr><th>Pessoa</th><th>Entradas</th><th>Saídas</th><th>Fluxo líquido</th></tr></thead><tbody>${S.people
            .map((p) => {
              const ev = cash.filter((e) => e.person === p.id);
              return `<tr><td>${who(p)}</td><td>${money(
                sum(
                  ev.filter((e) => e.delta > 0),
                  (e) => e.delta,
                ),
              )}</td><td>${money(
                -sum(
                  ev.filter((e) => e.delta < 0),
                  (e) => e.delta,
                ),
              )}</td><td>${money(sum(ev, (e) => e.delta))}</td></tr>`;
            })
            .join("")}</tbody></table></div>`,
        )
  }
  <div class="row no-print"><button onclick="movement('income')">＋ Receita</button><button onclick="movement('expense')">＋ Despesa</button><button onclick="movement('transfer')">⇄ Transferência</button></div>`;
}

/* Calendário com datas reais de vencimento e caixa. */
function viewCalendar() {
  const [y, m] = ui.month.split("-").map(Number),
    days = new Date(y, m, 0).getDate(),
    offset = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const obs = obligations(ui.month),
    cash = monthCash(ui.month);
  let cells = Array.from({ length: offset }, () => `<div></div>`).join("");
  for (let n = 1; n <= days; n++) {
    const date = onDay(ui.month, n),
      due = obs.filter((o) => o.due === date),
      events = cash.filter((e) => e.date === date);
    cells += `<div class="day ${date === today() ? "today" : ""}"><b>${n}</b>${due.map((o) => `<button class="${o.status === "overdue" ? "danger" : ""}" onclick="${obligationAction(o)}">${esc(o.label)}</button>`).join("")}<div class="detail">${events
      .slice(0, 3)
      .map((e) => `<div class="${e.delta < 0 ? "bad" : "good"}">${money(e.delta)}</div>`)
      .join(
        "",
      )}${events.length > 3 ? `+${events.length - 3} eventos` : ""}</div><small>${due.length ? "⏰ " + due.length : ""}</small></div>`;
  }
  return (
    cardBox(
      labelMY(ui.month),
      `<div class="calendar">${["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((s) => `<b class="small">${s}</b>`).join("")}${cells}</div>`,
      "Calendário do mês",
    ) + cardBox("Agenda de vencimentos", obligationTable(obs))
  );
}

/* Relatórios e CSV com proteção contra fórmulas. */
function viewReport() {
  const my = ui.month,
    expenses = spentIn(my),
    real = realCash(my);
  return `<div class="row between no-print" style="margin-bottom:14px"><span>Relatório ${esc(labelMY(my))}</span><div class="row"><button onclick="window.print()">Imprimir / PDF</button><button onclick="exportCSV(false)">CSV</button></div></div>
  ${closingBox(my)}
  <div class="grid g4">${kpi("Gastos por competência", money(sum(expenses)))}${kpi(
    "Entradas de caixa",
    money(
      sum(
        real.filter((e) => e.delta > 0),
        (e) => e.delta,
      ),
    ),
  )}${kpi(
    "Saídas de caixa",
    money(
      -sum(
        real.filter((e) => e.delta < 0),
        (e) => e.delta,
      ),
    ),
  )}${kpi("Fluxo líquido", money(sum(real, (e) => e.delta)))}</div>
  ${cardBox(
    "Competência por categoria",
    `<div class="scroll"><table><thead><tr><th>Categoria</th><th>Gasto</th><th>Orçamento</th><th>Utilização</th></tr></thead><tbody>${S.categories
      .map((c) => {
        const used = spentOn(c.id, expenses);
        return `<tr><td>${esc(c.name)}</td><td>${money(used)}</td><td>${money(c.budget)}</td><td>${c.budget ? percent((used / c.budget) * 100) : used ? "Sem orçamento" : "—"}</td></tr>`;
      })
      .join("")}</tbody></table></div>`,
  )}
  ${cardBox(
    "Fluxo efetivo — inclui pagamentos de fatura sem duplicar compras",
    `<div class="scroll"><table class="stack"><thead><tr><th>Data</th><th>Descrição</th><th>Conta</th><th>Pessoa</th><th>Valor</th></tr></thead><tbody>${real
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(
        (e) =>
          `<tr><td>${dateBR(e.date)}</td><td class="wrap">${esc(e.label)}</td><td>${esc(an(e.account))}</td><td>${esc(pn(e.person))}</td><td class="${e.delta < 0 ? "bad" : "good"}">${money(e.delta)}</td></tr>`,
      )
      .join("")}</tbody></table></div>`,
  )}
  ${cardBox("Pendências do período", obligationTable(obligations(my)))}
  <p class="small muted">Gerado em ${new Date().toLocaleString("pt-BR")} · Finanças Pro 5. Valores em centavos inteiros.</p>`;
}

function csvCell(v) {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

function exportCSV(filtered) {
  const rows = filtered ? filteredTransactions() : S.transactions;
  const header = [
    "ID",
    "Tipo",
    "Competência",
    "Descrição",
    "Pessoa",
    "Categoria",
    "Conta",
    "Cartão",
    "Fatura",
    "Valor",
    "Parcela",
    "Status",
    "Data pagamento",
    "Conta pagamento",
    "Quem pagou",
    "Conta origem",
    "Conta destino",
    "Parte do casal",
    "Parte de outras pessoas",
  ];
  const totals = invoiceTotals();
  const data = rows.map((t) => [
    t.id,
    t.kind,
    t.date,
    t.description,
    pn(t.person),
    t.cat ? catn(t.cat) : "",
    t.account ? an(t.account) : "",
    t.card ? cn(t.card) : "",
    t.card ? transactionInvoice(t) : "",
    amtInput(t.amount),
    t.installTotal > 1 ? `${t.installN}/${t.installTotal}` : "",
    t.past ? "histórico" : status(t, totals),
    t.payment?.date || "",
    t.payment ? an(t.payment.account) : "",
    t.payment ? pn(t.payment.person) : "",
    t.from ? an(t.from) : "",
    t.to ? an(t.to) : "",
    t.kind === "expense" ? amtInput(ownPart(t)) : "",
    (t.shares || []).map((x) => `${debtorName(x.debtor)}: ${amtInput(x.amount)}`).join(" | "),
  ]);
  download(
    "\uFEFF" + [header, ...data].map((r) => r.map(csvCell).join(";")).join("\r\n"),
    `financas_${filtered ? "filtrado" : "completo"}_${today()}.csv`,
    "text/csv;charset=utf-8",
  );
}
