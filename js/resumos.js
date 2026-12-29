"use strict";
/* Telas de consulta: Dashboard, calendário, relatório e exportação CSV. */

/* Topo do Dashboard: saldo de hoje, o que falta pagar e o que deve sobrar. */
function forecastCards() {
  const f = cashForecast(ui.month),
    tone = (v) => (v < 0 ? "bad" : "good"),
    notes = [];
  if (f.reserved) notes.push(`Guardado em metas, fora desta conta: <strong>${money(f.reserved)}</strong>.`);
  if (f.transfers)
    notes.push(
      `A sobra já considera <strong>${money(Math.abs(f.transfers))}</strong> em transferências agendadas ${f.transfers < 0 ? "para" : "vindas de"} metas.`,
    );
  if (f.income || f.owed) {
    const coming = [
      f.income ? `${money(f.income)} de entradas já lançadas` : "",
      f.owed ? `${money(f.owed)} que outras pessoas devem` : "",
    ].filter(Boolean);
    notes.push(
      `Ainda devem entrar ${coming.join(" e ")}. Se tudo entrar, sobram <strong class="${tone(f.expected)}">${money(f.expected)}</strong>.`,
    );
  }
  return `<div class="grid g3 forecast">${kpi("Saldo em conta hoje", money(f.balanceNow), tone(f.balanceNow))}${kpi("Falta pagar até " + dateBR(f.end), money(f.toPay), "warn")}${kpi("Previsto sobrar após pagar tudo", money(f.left), tone(f.left))}</div>
  ${notes.length ? `<div class="note">${notes.join("<br>")}</div>` : ""}`;
}

/* A frase principal é o que ficou nas contas, já com o saldo que veio do mês anterior.
   Se há histórico, que não passa pelas contas, só dá para falar de receitas e gastos. */
function closingText(c) {
  const left = c.end - c.toPay,
    after = c.toPay ? " depois de pagar o que falta" : "",
    result =
      c.result < 0
        ? `os gastos passaram as receitas em ${money(-c.result)}`
        : c.result
          ? `as receitas passaram os gastos em ${money(c.result)}`
          : "receitas e gastos ficaram iguais";
  if (!c.income && !c.expenses && !c.cashIn && !c.cashOut && !c.toPay) return "<p>Nenhum movimento neste mês.</p>";
  if (c.pastIncome || c.pastExpenses)
    return `<p><strong class="${c.result < 0 ? "bad" : "good"}">Neste mês, ${result}.</strong></p>`;
  return `<p><strong class="${left < 0 ? "bad" : "good"}">${
    left < 0
      ? `Mês negativo: faltam ${money(-left)} nas contas${after}.`
      : left
        ? `Mês positivo: sobram ${money(left)} nas contas${after}.`
        : `As contas ficam zeradas${after}.`
  }</strong></p>
  <p>Só neste mês, ${result}.${c.start ? ` Do mês anterior, ${c.start < 0 ? "faltavam" : "sobraram"} ${money(Math.abs(c.start))}.` : ""}</p>`;
}

/* Responde se o mês fechou no azul e mostra o caminho do dinheiro nas contas. */
function closingBox(my) {
  const c = monthClosing(my),
    later = paidLater(my),
    line = (label, value, cls = "") =>
      `<div class="row between" style="margin:8px 0"><span>${label}</span><strong class="${cls}">${money(value)}</strong></div>`,
    sign = (v) => (v < 0 ? "bad" : "good");
  return cardBox(
    "Fechamento do mês",
    `${closingText(c)}
  <div class="grid g2"><div><h3>O que foi lançado</h3>${line("Receitas", c.income)}${line("− Gastos", c.expenses)}${line("= Resultado só do mês", c.result, sign(c.result))}</div>
  <div><h3>O que passou pelas contas</h3>${line("Saldo no começo do mês", c.start)}${line("+ Entrou", c.cashIn)}${line("− Saiu", c.cashOut)}${line("= Saldo no fim do mês", c.end, sign(c.end))}</div></div>
  ${c.toPay ? `<p class="warn">Falta registrar o pagamento de ${money(c.toPay)}. Esse valor ainda não saiu das contas.</p>` : ""}
  ${c.pastIncome || c.pastExpenses ? `<div class="note"><strong>O saldo das contas não inclui o histórico importado:</strong> ${money(c.pastIncome)} de receitas e ${money(c.pastExpenses)} de gastos.<br>Para incluir, desfaça a importação e importe de novo com a opção “Sim, lançar entradas e saídas nas contas”.</div>` : ""}
  ${later.length ? `<div class="note"><strong>${money(sum(later))} deste mês constam como pagos em outro mês.</strong> Por isso não aparecem em “Saiu”.<br><button class="no-print" style="margin-top:8px" onclick="fixPaymentDates('${my}')">Corrigir datas</button></div>` : ""}`,
  );
}

function viewDashboard() {
  const my = ui.month,
    expenses = spentIn(my),
    cash = realCash(my),
    income = sum(S.transactions.filter((t) => t.kind === "income" && monthOf(t.date) === my));
  const out = -sum(
    cash.filter((e) => e.delta < 0),
    (e) => e.delta,
  );
  const obs = obligations(my),
    earlier = overdueBefore(my),
    late = [...earlier, ...obs.filter((o) => o.status === "overdue")];
  const categories = S.categories
    .map((c) => ({ label: c.name, a: spentOn(c.id, expenses), b: c.budget }))
    .filter((r) => r.a || r.b);
  const history = Array.from({ length: 6 }, (_, j) => {
    const m = addMonth(my, j - 5);
    return {
      label: m.slice(5),
      a: sum(spentIn(m)),
      b: sum(S.transactions.filter((t) => t.kind === "income" && monthOf(t.date) === m)),
    };
  });
  return `${forecastCards()}<div class="note">📅 ${esc(labelMY(my))}. Gastos seguem a competência dos lançamentos; fluxo de caixa segue a data efetiva dos pagamentos. Transferências não são despesas.</div>
  ${late.length ? `<div class="card warn"><strong>⚠️ ${late.length} obrigação(ões) vencida(s): ${money(sum(late))}</strong></div>` : ""}
  ${earlier.length ? cardBox("Vencidas de meses anteriores", obligationTable(earlier)) : ""}
  ${closingBox(my)}
  <div class="grid g4">${kpi("Gastos por competência", money(sum(expenses)))}${kpi("Receitas do mês", money(income), "good")}${kpi("Saídas efetivas do mês", money(out), "bad")}${kpi("Ainda a pagar no período", money(sum(obs)), "warn")}</div>
  <div class="grid g2">
  ${cardBox("Contas financeiras — saldo no fim do período", S.accounts.map((a) => `<div class="row between"><span>${esc(a.name)} · ${esc(pn(a.person))}</span><strong class="${balance(a.id, onDay(my, 31)) < 0 ? "bad" : "good"}">${money(balance(a.id, onDay(my, 31)))}</strong></div><hr style="border:0;border-top:1px solid var(--border)">`).join("") || empty("Cadastre uma conta."))}
  ${cardBox("Obrigações do período", obligationTable(obs))}
  </div>
  ${receivablesSummary()}
  <div class="grid g2">${cardBox("Gastos e receitas — últimos seis meses", barChart(history, ["Gastos", "Receitas"], 420))}
  ${cardBox("Gastos por categoria e orçamento", barChart(categories, ["Gastos", "Orçamento"], 420))}</div>
  ${cardBox(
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
  )}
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
