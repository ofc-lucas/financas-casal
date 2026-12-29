"use strict";
/* Telas de orçamento, projeção, metas, patrimônio e projetos. */

/* Orçamento e projeções: função única para tabela e gráfico. */
function viewBudget() {
  const expenses = spentIn(ui.month),
    total = sum(expenses),
    budget = sum(S.categories, (c) => c.budget);
  return `<div class="grid g3">${kpi("Orçamento", money(budget))}${kpi("Gastos por competência", money(total))}${kpi("Disponível", money(budget - total), total > budget ? "bad" : "good")}</div>
  ${planBox(ui.month, true)}
  ${cardBox(
    "Orçamento por categoria",
    S.categories
      .map((c) => {
        const used = spentOn(c.id, expenses),
          pct = c.budget ? (used / c.budget) * 100 : null,
          color = pct > 100 ? "var(--bad)" : pct > 80 ? "var(--warn)" : "var(--good)";
        return `<div style="padding:12px 0;border-bottom:1px solid var(--border)"><div class="row between"><strong>${esc(c.name)}</strong><span>${money(used)} / ${money(c.budget)} <button class="no-print" onclick="editCategory('${c.id}')">Editar</button></span></div><div class="progress"><div style="width:${pct === null ? (used ? 100 : 0) : Math.min(100, pct)}%;background:${pct === null && used ? "var(--warn)" : color}"></div></div><div class="row between small"><span class="${pct > 100 ? "bad" : ""}">${pct === null ? (used ? "⚠️ Gasto sem orçamento" : "Sem orçamento") : percent(pct) + " utilizado"}</span><span>${used > c.budget ? "Excedido em " + money(used - c.budget) : money(c.budget - used) + " restante"}</span></div></div>`;
      })
      .join(""),
  )}
  ${cardBox(
    "Comparativo",
    barChart(
      S.categories.map((c) => ({ label: c.name, a: spentOn(c.id, expenses), b: c.budget })),
      ["Gasto", "Orçamento"],
    ),
  )}`;
}

function viewProjection() {
  const year = +ui.month.slice(0, 4),
    rows = annualProjection(year);
  return `<div class="note">Projeção de ${year}. Meses anteriores ao atual usam os valores registrados; do mês atual em diante são estimativas. Despesas variáveis usam a média dos três meses anteriores, incluindo meses sem registros. Receitas usam as recorrentes cadastradas; sem nenhuma, também usam essa média. Projetos são estimativas adicionais: não os inclua se já estiverem integralmente lançados.</div>
  <div class="grid g4">${kpi("Gastos registrados no ano", money(sum(rows, (r) => r.actual)))}${kpi("Gastos projetados", money(sum(rows, (r) => r.projected)))}${kpi("Receitas projetadas", money(sum(rows, (r) => r.income)))}${kpi("Saldo projetado", money(sum(rows, (r) => r.balance)))}</div>
  ${cardBox(
    "Projeção anual",
    barChart(
      rows.map((r) => ({ label: r.my.slice(5), a: r.projected, b: r.income })),
      ["Gastos projetados", "Receitas projetadas"],
    ),
  )}
  ${cardBox("Detalhamento — mesma fonte do gráfico", `<div class="scroll"><table><thead><tr><th>Mês</th><th>Registrado</th><th>Fixos / parcelas</th><th>Recorrentes adicionais</th><th>Variáveis estimadas</th><th>Projetos adicionais</th><th>Projetado</th><th>Receitas</th><th>Saldo</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${monthBR(r.my)}</td><td>${money(r.actual)}</td><td>${money(r.knownFixed)}</td><td>${r.past ? "—" : money(r.recurring)}</td><td>${money(r.estimatedVariable)}</td><td>${r.past ? "—" : money(r.projects)}</td><td>${money(r.projected)}</td><td>${money(r.income)}</td><td class="${r.balance < 0 ? "bad" : "good"}">${money(r.balance)}</td></tr>`).join("")}</tbody></table></div>`)}`;
}

function viewGoals() {
  return `<div class="row no-print" style="margin-bottom:14px"><button class="primary" onclick="editGoal()">＋ Meta</button></div><div class="note">Cada meta usa uma conta de reserva. Aportes e retiradas são transferências, não despesas. O saldo considera o fim do período selecionado.</div><div class="grid g3">${
    S.goals
      .map((g) => {
        const current = goalCurrent(g),
          pct = g.target ? (current / g.target) * 100 : 0;
        const history = S.transactions
          .filter((t) => t.kind === "transfer" && (t.to === g.account || t.from === g.account))
          .sort((a, b) => b.date.localeCompare(a.date));
        return cardBox(
          g.name,
          `<strong>${money(current)} / ${money(g.target)}</strong><div class="progress"><div style="width:${Math.max(0, Math.min(100, pct))}%"></div></div><p class="small">${percent(pct)} · Prazo: ${dateBR(g.deadline)}<br>Conta: ${esc(an(g.account))}</p><div class="actions no-print"><button onclick="goalTransfer('${g.id}',false)">Aportar</button><button onclick="goalTransfer('${g.id}',true)">Retirar</button><button onclick="editGoal('${g.id}')">Editar</button><button class="danger" onclick="deleteGoal('${g.id}')">Excluir</button></div><h3>Histórico</h3>${
            history
              .slice(0, 8)
              .map(
                (t) =>
                  `<div class="row between small"><span>${dateBR(t.date)} · ${t.to === g.account ? "Aporte" : "Retirada"}</span><span>${money(t.amount)} <button class="no-print" onclick="deleteMovement('${t.id}')">Desfazer</button></span></div>`,
              )
              .join("") || empty("Sem transferências.")
          }`,
          "Meta",
        );
      })
      .join("") || empty("Cadastre sua primeira meta.")
  }</div>`;
}

function editGoal(gid = "") {
  const g = S.goals.find((x) => x.id === gid) || { name: "", target: 0, deadline: "", account: "" };
  modal(
    gid ? "Editar meta" : "Nova meta",
    `<div class="formgrid">
  ${field("name", "Nome", g.name, "text", "required")}
  ${field("target", "Valor-alvo (R$)", amtInput(g.target), "text", "required")}
  ${field("deadline", "Prazo opcional", g.deadline || "", "date")}
  ${selectField(
    "account",
    "Conta exclusiva da reserva",
    options(
      S.accounts.filter((a) => !S.goals.some((x) => x.account === a.id && x.id !== gid)),
      g.account,
      (x) => x.name,
      "Criar conta de reserva automaticamente",
    ),
  )}
  ${selectField("person", "Titular da reserva", options(S.people, account(g.account)?.person || S.people[0]?.id))}
  </div>`,
    (f) => {
      const target = cents(f.target);
      if (!f.name.trim() || target <= 0) throw Error("Nome e valor-alvo são obrigatórios.");
      const changes = [];
      let aid = f.account;
      if (!aid) {
        aid = id();
        changes.push(
          put("accounts", { id: aid, name: "Reserva — " + f.name.trim(), person: f.person, opening: 0, reserve: true }),
        );
      }
      const record = { ...g, id: gid || id(), name: f.name.trim(), target, deadline: f.deadline, account: aid };
      commit([...changes, put("goals", record)], "Meta salva.");
    },
  );
}

function goalTransfer(gid, withdraw) {
  const g = S.goals.find((x) => x.id === gid);
  if (!g) return;
  modal(
    withdraw ? "Retirar da meta" : "Aportar na meta",
    `<div class="formgrid">
  ${field("amount", "Valor (R$)", "", "text", "required")}
  ${field("date", "Data", today(), "date", "required")}
  ${selectField(
    "other",
    withdraw ? "Conta de destino" : "Conta de origem",
    options(
      S.accounts.filter((a) => a.id !== g.account),
      S.accounts.find((a) => a.id !== g.account)?.id,
    ),
  )}
  ${field("note", "Observação")}
  </div>`,
    (f) => {
      const amount = positiveAmount(f);
      if (!account(f.other) || !validDate(f.date)) throw Error("Selecione a conta e a data.");
      commit(
        [
          put("transactions", {
            id: id(),
            kind: "transfer",
            amount,
            date: f.date,
            person: account(g.account)?.person,
            from: withdraw ? g.account : f.other,
            to: withdraw ? f.other : g.account,
            goalId: gid,
            description: (withdraw ? "Retirada: " : "Aporte: ") + g.name + (f.note ? " — " + f.note : ""),
            createdAt: new Date().toISOString(),
          }),
        ],
        "Transferência registrada.",
      );
    },
  );
}

function deleteGoal(gid) {
  if (!confirm("Excluir a meta? A conta de reserva e o histórico serão mantidos.")) return;
  save([del("goals", gid)]);
}

/* Patrimônio e projetos. */
function viewAssets() {
  const assets = sum(S.assets.filter((a) => a.kind === "asset")),
    debts = sum(S.assets.filter((a) => a.kind === "debt"));
  return `<div class="grid g3">${kpi("Ativos cadastrados", money(assets))}${kpi("Passivos cadastrados", money(debts))}${kpi("Patrimônio líquido cadastrado", money(assets - debts), assets >= debts ? "good" : "bad")}</div><div class="note">Este inventário é separado dos saldos financeiros. Não cadastre novamente uma conta se for consolidar os dois manualmente.</div><button class="primary no-print" onclick="editAsset()">＋ Item</button>
  ${cardBox("Inventário", `<div class="scroll"><table class="stack"><thead><tr><th>Nome</th><th>Tipo</th><th>Categoria</th><th>Valor</th><th>Referência</th><th><span class="sr-only">Ações</span></th></tr></thead><tbody>${S.assets.map((a) => `<tr><td class="wrap">${esc(a.name)}</td><td>${a.kind === "asset" ? "Ativo" : "Passivo"}</td><td>${esc(a.type)}</td><td>${money(a.amount)}</td><td>${dateBR(a.date)}</td><td><button onclick="editAsset('${a.id}')">Editar</button><button class="danger" onclick="deleteRecord('assets','${a.id}')">Excluir</button></td></tr>`).join("")}</tbody></table></div>`)}`;
}

function editAsset(aid = "") {
  const a = S.assets.find((x) => x.id === aid) || {
    name: "",
    kind: "asset",
    type: "Investimento",
    amount: 0,
    date: today(),
    note: "",
  };
  modal(
    aid ? "Editar patrimônio" : "Novo item",
    `<div class="formgrid">${field("name", "Nome", a.name, "text", "required")}${selectField(
      "kind",
      "Tipo",
      simpleOptions(
        [
          ["asset", "Ativo"],
          ["debt", "Passivo"],
        ],
        a.kind,
      ),
    )}${field("type", "Categoria", a.type)}${field("amount", "Valor (R$)", amtInput(a.amount), "text", "required")}${field("date", "Referência", a.date, "date", "required")}${field("note", "Observação", a.note || "")}</div>`,
    (f) => {
      const amount = positiveAmount(f);
      if (!f.name.trim() || !validDate(f.date)) throw Error("Nome e data são obrigatórios.");
      const record = {
        ...a,
        id: aid || id(),
        name: f.name.trim(),
        kind: f.kind,
        type: f.type,
        amount,
        date: f.date,
        note: f.note,
      };
      commit([put("assets", record)]);
    },
  );
}

function viewProjects() {
  return `<button class="primary no-print" onclick="editProject()">＋ Projeto</button><div class="grid g3" style="margin-top:14px">${S.projects.map((p) => cardBox(p.name, `<p>${esc(p.note || "")}</p><strong>${money(p.amount)}</strong><p class="small">${{ planning: "Planejamento", active: "Ativo", completed: "Concluído", cancelled: "Cancelado" }[p.status] || "—"} · ${p.count || 1} parcela(s)<br>${dateBR(p.start)} → ${dateBR(p.end)}<br>${p.enabled ? "📈 Incluído na projeção" : "Fora da projeção"}</p><div class="progress"><div style="width:${p.milestones?.length ? (p.milestones.filter((m) => m.done).length / p.milestones.length) * 100 : 0}%"></div></div>${(p.milestones || []).map((m, j) => `<label class="small"><input type="checkbox" ${m.done ? "checked" : ""} onchange="toggleMilestone('${p.id}',${j},this.checked)"> ${esc(m.name)}</label>`).join("")}<div class="actions no-print"><button onclick="editProject('${p.id}')">Editar</button><button class="danger" onclick="deleteRecord('projects','${p.id}')">Excluir</button></div>`, "Projeto")).join("") || empty("Nenhum projeto.")}</div>`;
}

function editProject(pid = "") {
  const p = S.projects.find((x) => x.id === pid) || {
    name: "",
    amount: 0,
    count: 1,
    start: today(),
    end: "",
    status: "planning",
    enabled: false,
    milestones: [],
    note: "",
  };
  modal(
    pid ? "Editar projeto" : "Novo projeto",
    `<div class="formgrid">
  ${field("name", "Nome", p.name, "text", "required")}${field("amount", "Valor total (R$)", amtInput(p.amount), "text", "required")}
  ${field("count", "Quantidade de parcelas", p.count || 1, "number", 'min="1" max="120" required')}
  ${selectField(
    "status",
    "Status",
    simpleOptions(
      [
        ["planning", "Planejamento"],
        ["active", "Ativo"],
        ["completed", "Concluído"],
        ["cancelled", "Cancelado"],
      ],
      p.status,
    ),
  )}
  ${field("start", "Início", p.start, "date", "required")}${field("end", "Fim opcional", p.end || "", "date")}
  <div class="full">${field("note", "Descrição", p.note || "")}<label><input type="checkbox" name="enabled" ${p.enabled ? "checked" : ""}> Incluir como estimativa adicional na projeção</label>
  <div class="note">Não ative se este projeto já estiver representado integralmente nos lançamentos. O cálculo respeita a quantidade de parcelas e o término.</div>
  <label for="milestones">Etapas — uma por linha</label><textarea id="milestones" name="milestones">${esc((p.milestones || []).map((m) => m.name).join("\n"))}</textarea></div></div>`,
    (f) => {
      const amount = positiveAmount(f),
        count = +f.count;
      if (!f.name.trim() || !validDate(f.start) || !Number.isInteger(count) || count < 1 || count > 120)
        throw Error("Preencha nome, data e parcelas válidas.");
      if (f.end && (!validDate(f.end) || f.end < f.start)) throw Error("Término inválido.");
      const milestones = f.milestones
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name) => p.milestones.find((m) => m.name === name) || { id: id(), name, done: false });
      commit([
        put("projects", {
          ...p,
          id: pid || id(),
          name: f.name.trim(),
          amount,
          count,
          start: f.start,
          end: f.end,
          status: f.status,
          enabled: !!f.enabled,
          milestones,
          note: f.note,
        }),
      ]);
    },
  );
}

function toggleMilestone(pid, j, done) {
  const p = S.projects.find((x) => x.id === pid);
  save([put("projects", { ...p, milestones: p.milestones.map((m, i) => (i === j ? { ...m, done } : m)) })]);
}
