"use strict";
/* Página inicial: todo o dinheiro do casal hoje, separado por lugar, e o painel de investimentos.
   Cada lugar é uma conta. O campo kind diz o tipo; sem ele, é uma conta do dia a dia. */

const ACCOUNT_KINDS = {
  "": "Conta do dia a dia (banco ou carteira)",
  saved: "Dinheiro guardado (espécie ou reserva)",
  investment: "Investimento",
  currency: "Dólar ou outra moeda",
};

const MONEY_GROUPS = [
  ["", "Contas do dia a dia"],
  ["saved", "Guardado"],
  ["investment", "Investimentos"],
  ["currency", "Dólar e outras moedas"],
];

const CURRENCIES = { USD: "Dólar (US$)", EUR: "Euro (€)", GBP: "Libra (£)" };

const foreign = (n, code) => (n / 100).toLocaleString("pt-BR", { style: "currency", currency: code });

const moneyGroup = (a) => a.kind || (isReserve(a) ? "saved" : "");

function viewHome() {
  const pid = viewPerson(),
    list = S.accounts.filter(ofPerson(pid)).map((a) => ({ ...a, group: moneyGroup(a), value: balance(a.id) })),
    total = sum(list, (a) => a.value),
    owners = S.people
      .map((p) => ({
        p,
        value: sum(
          list.filter((a) => a.person === p.id),
          (a) => a.value,
        ),
      }))
      .filter((x) => x.value);
  return `${personFilter()}${cardBox(
    pid ? `Dinheiro de ${pn(pid)} hoje` : "Todo o dinheiro de vocês hoje",
    `<strong class="home-total ${total < 0 ? "bad" : "good"}">${money(total)}</strong>
  ${owners.length > 1 ? `<div class="home-owners">${owners.map((x) => `<div>${who(x.p)}<strong>${money(x.value)}</strong></div>`).join("")}</div>` : ""}`,
    "Todo o dinheiro de vocês hoje",
  )}
  ${forecastCards(pid)}
  ${cardBox(
    "Onde está o dinheiro",
    `${list.length ? "" : empty("Nenhuma conta em nome desta pessoa.")}${MONEY_GROUPS.map(([key, title]) => {
      const items = list.filter((a) => a.group === key);
      return items.length
        ? `<h3 class="home-group"><span>${title}</span>${items.length > 1 ? `<span>${money(sum(items, (a) => a.value))}</span>` : ""}</h3>${items.map(placeRow).join("")}`
        : "";
    }).join("")}
  <div class="row no-print" style="margin-top:16px"><button class="primary" onclick="editAccount()">＋ Lugar onde há dinheiro</button><button onclick="movement('transfer')">⇄ Transferência</button></div>`,
  )}
  ${investmentPanel(pid)}`;
}

function placeRow(a) {
  const units =
      a.kind === "currency" ? `${foreign(a.units, a.code)}${a.units ? ` a ${rateBR(a.value / a.units)}` : ""} · ` : "",
    buttons = a.kind
      ? `<button onclick="moveMoney('${a.id}')">Colocar</button><button onclick="moveMoney('${a.id}',true)">Retirar</button>${a.kind === "currency" ? `<button onclick="updateQuote('${a.id}')">Atualizar cotação</button>` : ""}`
      : a.group
        ? `<button onclick="go('goals')">Ver metas</button>`
        : "";
  return `<div class="home-place"><div><span>${esc(a.name)}</span><br><small class="muted">${units}${esc(pn(a.person))}</small></div>
  <strong class="${a.value < 0 ? "bad" : ""}">${money(a.value)}</strong>
  <div class="actions no-print">${buttons}<button onclick="editAccount('${a.id}')" aria-label="Editar ${esc(a.name)}">Editar</button></div></div>`;
}

const rateBR = (n) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 4 });

/* ---- Investimentos ---- */

const signed = (n) => `<span class="${n < 0 ? "bad" : n ? "good" : ""}">${n > 0 ? "+ " : ""}${money(n)}</span>`;

function investmentPanel(pid = "") {
  const all = S.accounts.filter(ofPerson(pid)).filter((a) => a.kind === "investment"),
    add = `<button class="primary" onclick="editAccount('','investment')">＋ Investimento</button>`;
  if (!all.length)
    return cardBox(
      "Acompanhar investimentos",
      `<p class="muted">Cadastre cada investimento com o valor de hoje. Depois, registre todo mês quanto rendeu ou perdeu.</p><div class="row no-print">${add}</div>`,
    );
  const chosen = all.filter((a) => a.id === ui.investment),
    list = chosen.length ? chosen : all,
    rows = investmentMonths(list),
    last = rows.at(-1),
    applied = last.applied,
    result = last.end - applied,
    recent = rows.slice(-12);
  return cardBox(
    "Acompanhar investimentos",
    `<div class="row between no-print" style="margin-bottom:14px"><div class="row"><label for="investment">Ver</label><select id="investment" onchange="ui.investment=this.value;render()">${options(all, chosen[0]?.id, (a) => a.name, "Todos os investimentos")}</select></div>${add}</div>
  <dl class="closing-steps"><div><dt>Valor atual</dt><dd>${money(last.end)}</dd></div><div><dt>Você aplicou</dt><dd>${money(applied)}</dd></div><div><dt>Resultado até hoje</dt><dd>${signed(result)}</dd></div><div><dt>Resultado deste mês</dt><dd>${signed(last.result)}</dd></div></dl>
  <h3>Registrar o mês</h3>
  ${list
    .map((a) => {
      const done = S.yields.find((y) => y.account === a.id && monthOf(y.date) === monthOf(today()));
      return `<div class="home-place"><div><span>${esc(a.name)}</span><br><small class="muted">${done ? "Mês atual já registrado" : "Falta registrar o mês atual"}</small></div><strong>${done ? signed(done.amount) : "—"}</strong><div class="actions no-print"><button onclick="editYield('${a.id}')">Rendeu ou perdeu</button></div></div>`;
    })
    .join("")}
  ${
    recent.length > 1
      ? `<h3>Aplicado e valor no fim de cada mês</h3>${barChart(
          recent.map((r) => ({ label: r.my.slice(5), a: Math.max(0, r.applied), b: Math.max(0, r.end) })),
          ["Aplicado", "Valor"],
        )}`
      : ""
  }
  <h3>Mês a mês${rows.length > 12 ? " — últimos 12 meses" : ""}</h3>
  <div class="scroll"><table class="stack"><thead><tr><th>Mês</th><th>Aplicado ou retirado</th><th>Rendeu ou perdeu</th><th>No mês</th><th>Valor no fim</th>${chosen.length ? "<th>Ações</th>" : ""}</tr></thead><tbody>${[
    ...recent,
  ]
    .reverse()
    .map(
      (r) =>
        `<tr><td>${esc(labelMY(r.my))}</td><td>${r.moved ? signedPlain(r.moved) : "—"}</td><td>${r.registered ? signed(r.result) : "Sem registro"}</td><td>${r.registered && r.base > 0 ? percent((r.result / r.base) * 100) : "—"}</td><td>${money(r.end)}</td>${chosen.length ? `<td><button onclick="editYield('${chosen[0].id}','${r.my}')">${r.registered ? "Corrigir" : "Registrar"}</button>${r.registered ? `<button class="danger" onclick="deleteRecord('yields','${S.yields.find((y) => y.account === chosen[0].id && monthOf(y.date) === r.my).id}')">Excluir</button>` : ""}</td>` : ""}</tr>`,
    )
    .join("")}</tbody></table></div>
  ${chosen.length || all.length < 2 ? "" : `<p class="muted no-print">Para corrigir um mês anterior, escolha o investimento em “Ver”.</p>`}`,
  );
}

const signedPlain = (n) => (n > 0 ? "+ " : "") + money(n);

/* Rendimento do mês: digitado como ganho, perda ou valor atual. Um registro por investimento e mês. */
function editYield(aid, my = monthOf(today())) {
  const a = account(aid),
    old = S.yields.find((y) => y.account === aid && monthOf(y.date) === my);
  if (!a) return;
  modal(
    "Rendimento do mês — " + a.name,
    `<div class="formgrid">
  ${field("my", "Mês", my, "month", `required min="${investmentStart(a)}" max="${monthOf(today())}"`)}
  ${selectField(
    "mode",
    "Como informar",
    simpleOptions(
      [
        ["gain", "Rendeu"],
        ["loss", "Perdeu"],
        ["value", "Digitar o valor total que o banco mostra"],
      ],
      old?.amount < 0 ? "loss" : "gain",
    ),
  )}
  ${field("amount", "Valor (R$)", old ? amtInput(Math.abs(old.amount)) : "", "text", 'required inputmode="decimal"')}</div>
  <div class="note">Se o mês já tiver um registro, ele será substituído. Dinheiro que vocês colocaram ou retiraram não é rendimento.</div>`,
    (f) => {
      if (!validMY(f.my) || f.my > monthOf(today())) throw Error("Escolha o mês atual ou um anterior.");
      if (f.my < investmentStart(a)) throw Error(`Este investimento começa em ${labelMY(investmentStart(a))}.`);
      const n = cents(f.amount);
      commit(
        [yieldChange(a, f.my, f.mode === "value" ? { value: n } : { result: f.mode === "loss" ? -n : n })],
        "Rendimento registrado.",
      );
    },
  );
}

/* Com value, o resultado é a diferença entre o valor informado e o que o app calculava sem o registro do mês. */
function yieldChange(a, my, { value, result }) {
  const old = S.yields.find((y) => y.account === a.id && monthOf(y.date) === my),
    date = my < monthOf(today()) ? onDay(my, 31) : today(),
    amount = value === undefined ? result : value - (balance(a.id, date) - (old?.amount || 0));
  return put("yields", { id: old?.id || id(), account: a.id, date, amount });
}

/* ---- Colocar e retirar ---- */

/* Transferência entre uma conta do dia a dia e o dinheiro guardado: não é gasto nem receita. */
function moveMoney(aid, withdraw = false) {
  const a = account(aid),
    others = dailyAccounts();
  if (!a) return;
  if (!others.length) return toast("Cadastre antes uma conta do dia a dia.", true);
  modal(
    (withdraw ? "Retirar dinheiro — " : "Colocar dinheiro — ") + a.name,
    `<div class="formgrid">
  ${field("amount", "Valor (R$)", "", "text", 'required inputmode="decimal"')}
  ${a.kind === "currency" ? field("units", `Quantidade em ${CURRENCIES[a.code]}`, "", "text", 'required inputmode="decimal"') : ""}
  ${field("date", "Data", today(), "date", `required max="${today()}"`)}
  ${selectField("other", withdraw ? "Conta de destino" : "Conta de origem", options(others, others[0].id))}
  ${field("note", "Observação")}</div>
  <div class="note">${withdraw ? "O valor entra na conta escolhida." : "O valor sai da conta escolhida. Se este dinheiro já existia fora do app, use “Editar” e o saldo inicial."}</div>`,
    (f) => {
      const amount = positiveAmount(f);
      if (!account(f.other) || !validDate(f.date) || f.date > today())
        throw Error("Escolha a conta e uma data até hoje.");
      if (withdraw && amount > balance(aid))
        throw Error(
          a.kind === "investment"
            ? "O valor é maior que o saldo registrado. Registre antes o rendimento."
            : a.kind === "currency"
              ? "O valor é maior que o registrado. Atualize antes a cotação."
              : "O valor é maior que o saldo.",
        );
      const changes = [
        put("transactions", {
          id: id(),
          kind: "transfer",
          amount,
          date: f.date,
          person: a.person,
          from: withdraw ? aid : f.other,
          to: withdraw ? f.other : aid,
          description: `${withdraw ? "Retirada" : "Guardado"}: ${a.name}${f.note ? " — " + f.note : ""}`,
          createdAt: new Date().toISOString(),
        }),
      ];
      if (a.kind === "currency") {
        const units = a.units + cents(f.units) * (withdraw ? -1 : 1);
        if (units < 0) throw Error(`Só há ${foreign(a.units, a.code)} registrados.`);
        changes.push(put("accounts", { ...a, units }));
      }
      commit(changes, "Transferência registrada.");
    },
  );
}

/* ---- Moeda estrangeira ---- */

/* Aceita até quatro casas, como 5,4321. */
function readRate(text) {
  const s = String(text ?? "").trim();
  if (!/^\d{1,4}([.,]\d{1,4})?$/.test(s) || !Number(s.replace(",", ".")))
    throw Error("Cotação inválida. Use, por exemplo, 5,43.");
  return Number(s.replace(",", "."));
}

function updateQuote(aid) {
  const a = account(aid);
  modal(
    "Atualizar cotação — " + a.name,
    `<div class="formgrid">
  ${field("units", `Quantidade em ${CURRENCIES[a.code]}`, amtInput(a.units), "text", 'required inputmode="decimal"')}
  ${field("rate", "Cotação de hoje (R$)", "", "text", 'required inputmode="decimal" placeholder="Ex.: 5,43"')}</div>
  <div class="note">O app não busca a cotação. Consulte no seu banco ou no site do Banco Central.</div>`,
    (f) => {
      const units = cents(f.units),
        value = Math.round(units * readRate(f.rate));
      commit([put("accounts", { ...a, units }), yieldChange(a, monthOf(today()), { value })], "Cotação atualizada.");
    },
  );
}

/* Mostra no cadastro só os campos do tipo escolhido. */
function accountFields() {
  const currency = $("#kind").value === "currency";
  document.querySelectorAll("[data-currency]").forEach((x) => (x.hidden = (x.dataset.currency === "yes") !== currency));
}
