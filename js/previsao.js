"use strict";
/* Receitas recorrentes e comparação entre o previsto e o realizado. */

/* ---- Receitas recorrentes ---- */

function incomesBox(my) {
  const active = S.incomes.filter((r) => activeBill(r, my) || incomeTx(r, my));
  return `${cardBox(
    "Receitas do período",
    `<div class="row no-print" style="margin-bottom:12px"><button class="primary" onclick="editIncome()">＋ Receita recorrente</button></div>
  <div class="scroll"><table class="stack"><thead><tr><th>Receita</th><th>Previsto</th><th>Dia</th><th>Situação</th><th>Ações</th></tr></thead><tbody>${
    active
      .map((r) => {
        const t = incomeTx(r, my);
        return `<tr><td>${esc(r.name)}${occurrenceLabel(r, my)}<br><small class="muted">${esc(pn(r.person))} · ${esc(an(r.account))}</small></td><td>${money(r.amount)}</td><td>${dateBR(onDay(my, r.day))}</td><td>${t ? `<span class="good">Registrada: ${money(t.amount)}</span>` : `<span class="warn">Falta registrar</span>`}</td><td><div class="actions">${t ? "" : `<button onclick="receiveIncome('${r.id}','${my}')">Registrar</button>`}<button onclick="editIncome('${r.id}')">Editar receita</button></div></td></tr>`;
      })
      .join("") ||
    `<tr><td colspan="5">Nenhuma receita prevista neste mês. Cadastre salários e outras entradas que se repetem.</td></tr>`
  }</tbody></table></div>`,
  )}
  ${
    S.incomes.length
      ? cardBox(
          "Todas as receitas recorrentes",
          S.incomes
            .map(
              (r) =>
                `<div class="row between" style="margin:10px 0"><span>${esc(r.name)} · ${money(r.amount)}<br><small class="muted">${RECURRENCES[r.recurrence]} · ${monthBR(r.start)} → ${r.end ? monthBR(r.end) : "Sem fim"}${r.active ? "" : " · Pausada"}</small></span><div class="actions"><button onclick="editIncome('${r.id}')">Editar</button><button onclick="toggleIncome('${r.id}')">${r.active ? "Pausar" : "Ativar"}</button><button class="danger" onclick="deleteIncome('${r.id}')">Excluir</button></div></div>`,
            )
            .join(""),
        )
      : ""
  }`;
}

const RECURRENCES = { monthly: "Mensal", quarterly: "Trimestral", annual: "Anual", once: "Uma vez" };

/* Com término definido, mostra em que recebimento está: 8/15. */
function occurrenceLabel(r, my) {
  const step = recurrenceStep(r.recurrence);
  if (!r.end || !step || r.end === r.start) return "";
  return ` ${monthDiff(r.start, my) / step + 1}/${Math.floor(monthDiff(r.start, r.end) / step) + 1}`;
}

function editIncome(rid = "") {
  const r = S.incomes.find((x) => x.id === rid) || {
    name: "",
    amount: 0,
    day: 5,
    start: ui.month,
    end: "",
    recurrence: "monthly",
    person: S.people[0].id,
    account: dailyAccounts()[0]?.id,
    active: true,
  };
  modal(
    rid ? "Editar receita recorrente" : "Nova receita recorrente",
    `<div class="formgrid">
  ${field("name", "Nome", r.name, "text", 'required placeholder="Ex.: Salário"')}
  ${field("amount", "Valor previsto (R$)", r.amount ? amtInput(r.amount) : "", "text", 'required inputmode="decimal"')}
  ${field("day", "Dia em que costuma cair", r.day, "number", 'min="1" max="31" required')}
  ${selectField("recurrence", "Recorrência", simpleOptions(Object.entries(RECURRENCES), r.recurrence))}
  ${field("start", "Início", r.start, "month", "required")}
  ${field("end", "Término inclusivo — opcional", r.end || "", "month")}
  ${selectField("person", "Quem recebe", options(S.people, r.person))}
  ${selectField("account", "Conta em que entra", options(dailyAccounts(r.account), r.account))}</div>`,
    (f) => {
      const day = +f.day;
      if (!f.name.trim() || !validMY(f.start) || !Number.isInteger(day) || day < 1 || day > 31)
        throw Error("Preencha nome, início e dia válidos.");
      if (f.end && (!validMY(f.end) || f.end < f.start)) throw Error("Término anterior ao início.");
      if (!person(f.person) || !account(f.account)) throw Error("Selecione pessoa e conta.");
      commit(
        [
          put("incomes", {
            ...r,
            id: rid || id(),
            name: f.name.trim().slice(0, 160),
            amount: positiveAmount(f),
            day,
            recurrence: f.recurrence,
            start: f.start,
            end: f.end || "",
            person: f.person,
            account: f.account,
          }),
        ],
        "Receita recorrente salva.",
      );
    },
  );
}

function toggleIncome(rid) {
  const r = S.incomes.find((x) => x.id === rid);
  save([put("incomes", { ...r, active: !r.active })]);
}

function deleteIncome(rid) {
  if (!confirm("Excluir esta receita recorrente? O que já foi recebido continua lançado.")) return;
  save([del("incomes", rid)]);
}

function receiveIncome(rid, my) {
  const r = S.incomes.find((x) => x.id === rid);
  if (!r || incomeTx(r, my)) {
    toast("Esta receita já foi registrada.");
    return;
  }
  const expected = onDay(my, r.day);
  modal(
    "Registrar receita — " + r.name,
    `<div class="note">Previsto para ${dateBR(expected)}: <strong>${money(r.amount)}</strong>.</div><div class="formgrid">
  ${field("amount", "Valor recebido (R$)", amtInput(r.amount), "text", 'required inputmode="decimal"')}
  ${field("date", "Data do recebimento", expected < today() ? expected : today(), "date", "required")}
  ${selectField("person", "Quem recebeu", options(S.people, r.person))}
  ${selectField("account", "Conta em que entrou", options(dailyAccounts(r.account), r.account))}</div>`,
    (f) => {
      if (!validDate(f.date) || !person(f.person) || !account(f.account)) throw Error("Preencha data, pessoa e conta.");
      if (incomeTx(r, my)) throw Error("Esta receita já foi registrada.");
      commit(
        [
          put("transactions", {
            id: id(),
            kind: "income",
            amount: positiveAmount(f),
            date: f.date,
            person: f.person,
            account: f.account,
            description: r.name,
            incomeId: r.id,
            incomeMY: my,
          }),
        ],
        "Receita registrada.",
      );
    },
    "Registrar",
  );
}

/* ---- Previsto × realizado ---- */

function planBox(my, always = false, pid = "") {
  const rows = monthPlan(my).filter(ofPerson(pid)),
    planned = rows.filter((r) => r.planned !== null);
  if (!planned.length && !always) return "";
  const compare = (a, b) => {
      const diff = b - a;
      return `<span class="${diff > 0 ? "bad" : "good"}">${diff > 0 ? `${money(diff)} acima` : diff ? `${money(-diff)} abaixo` : "Igual"}${a && diff ? ` (${percent((Math.abs(diff) / a) * 100)})` : ""}</span>`;
    },
    ids = new Set(planned.map((r) => r.person)),
    over = overPlan(my).filter((x) => ids.has(x.person));
  return cardBox(
    "Previsto × realizado",
    `${
      planned.length
        ? `<div class="scroll"><table class="stack"><thead><tr><th>Pessoa</th><th>Previsto</th><th>Realizado</th><th>Diferença</th></tr></thead><tbody>${rows
            .map((r) =>
              r.planned === null
                ? `<tr><td>${who(person(r.person))}</td><td>Sem previsão</td><td>${money(r.actual)}</td><td>—</td></tr>`
                : `<tr><td>${who(person(r.person))}${r.auto ? `<br><small class="muted">Automático</small>` : ""}</td><td>${money(r.planned)}</td><td>${money(r.actual)}</td><td>${compare(r.planned, r.actual)}</td></tr>`,
            )
            .join("")}</tbody></table></div>
  ${
    over.length
      ? `<h3>O que mais passou do previsto</h3>${over
          .slice(0, 5)
          .map(
            (x) =>
              `<div class="row between" style="margin:10px 0"><span>${esc(x.label)}<br><small class="muted">${x.planned ? `Previsto ${money(x.planned)}, veio ${money(x.actual)}` : "Não estava previsto"}</small></span><strong class="bad">+ ${money(x.actual - x.planned)}</strong></div>`,
          )
          .join("")}`
      : ""
  }`
        : `<p class="muted">Defina quanto cada pessoa pretende gastar no mês, ou cadastre contas recorrentes para o programa calcular.</p>`
    }
  <div class="row no-print" style="margin-top:14px"><button onclick="editPlan('${my}')">Definir previsto</button></div>`,
  );
}

function editPlan(my) {
  const plans = S.plans.filter((p) => p.my === my);
  modal(
    "Definir previsto",
    `<div class="note">Quanto cada pessoa prevê gastar em ${esc(labelMY(my))}. Deixe vazio para o programa calcular pelas contas recorrentes e parcelas.</div><div class="formgrid">${S.people
      .map((p, j) => {
        const plan = plans.find((x) => x.person === p.id);
        return field(
          "plan" + j,
          p.name,
          plan ? amtInput(plan.amount) : "",
          "text",
          'inputmode="decimal" placeholder="Automático"',
        );
      })
      .join("")}</div>`,
    (f) => {
      const changes = [];
      S.people.forEach((p, j) => {
        const old = plans.find((x) => x.person === p.id),
          text = f["plan" + j].trim();
        if (text) changes.push(put("plans", { ...old, id: old?.id || id(), my, person: p.id, amount: cents(text) }));
        else if (old) changes.push(del("plans", old.id));
      });
      commit(changes, "Previsto salvo.");
    },
  );
}
