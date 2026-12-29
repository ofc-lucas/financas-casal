"use strict";
/* Vales e benefícios (VR, VA, Flash...): saldo próprio, separado das contas, dos gastos e dos relatórios. */

const VOUCHER_KINDS = {
  meal: "🍽️ Vale-refeição (VR)",
  food: "🛒 Vale-alimentação (VA)",
  fuel: "⛽ Combustível ou transporte",
  other: "🎁 Outro benefício",
};

const voucher = (vid) => S.vouchers.find((v) => v.id === vid);

/* Depósito é positivo; gasto é negativo. */
const voucherDelta = (m) => (m.kind === "in" ? m.amount : -m.amount);

const voucherBalance = (v) =>
  v.opening +
  sum(
    S.voucherMoves.filter((m) => m.voucher === v.id),
    voucherDelta,
  );

function viewVouchers() {
  const my = ui.month,
    chosen = voucher(ui.voucher),
    list = chosen ? [chosen] : S.vouchers;
  if (!S.vouchers.length)
    return cardBox(
      "Vales e benefícios",
      `<p class="muted">Cadastre cada cartão de benefício, como VR, VA, Ticket ou Flash, com o saldo de hoje. Depois, registre os depósitos e os gastos.</p><div class="row no-print"><button class="primary" onclick="editVoucher()">＋ Vale</button></div>`,
    );
  const moves = S.voucherMoves
      .filter((m) => monthOf(m.date) === my && list.some((v) => v.id === m.voucher))
      .sort((a, b) => b.date.localeCompare(a.date)),
    total = (kind) => sum(moves.filter((m) => m.kind === kind)),
    now = sum(list, voucherBalance);
  return `<div class="row between no-print" style="margin-bottom:14px"><select aria-label="Vale exibido" style="width:240px" onchange="ui.voucher=this.value;render()">${options(S.vouchers, chosen?.id, (v) => `${v.name} · ${pn(v.person)}`, "Todos os vales")}</select><button onclick="editVoucher()">＋ Vale</button></div>
  <div class="grid g3">${kpi("Saldo nos vales hoje", money(now), now < 0 ? "bad" : "good")}${kpi("Depositado no mês", money(total("in")))}${kpi("Gasto no mês com vales", money(total("out")), "warn")}</div>
  <div class="note">Este controle é separado: não muda o saldo das contas, os gastos nem os relatórios.</div>
  <div class="grid g2">${list.map((v) => voucherCard(v, my)).join("")}</div>
  ${cardBox(
    "Extrato dos vales",
    moves.length
      ? `<div class="scroll"><table class="stack"><thead><tr><th>Data</th><th>Descrição</th><th>Vale</th><th>Quem</th><th>Valor</th><th>Ações</th></tr></thead><tbody>${moves
          .map(
            (m) =>
              `<tr><td>${dateBR(m.date)}</td><td class="wrap">${esc(m.description || (m.kind === "in" ? "Depósito" : "Gasto"))}</td><td>${esc(voucher(m.voucher).name)}</td><td>${esc(pn(m.person))}</td><td class="${m.kind === "in" ? "good" : "bad"}">${m.kind === "in" ? "+ " : ""}${money(voucherDelta(m))}</td><td><button onclick="editVoucherMove('${m.voucher}','${m.kind}','${m.id}')">Editar</button><button class="danger" onclick="deleteRecord('voucherMoves','${m.id}')">Excluir</button></td></tr>`,
          )
          .join("")}</tbody></table></div>`
      : empty(`Nenhum depósito ou gasto em ${labelMY(my)}.`),
  )}`;
}

function voucherCard(v, my) {
  const value = voucherBalance(v),
    month = S.voucherMoves.filter((m) => m.voucher === v.id && monthOf(m.date) === my),
    of = (kind) => sum(month.filter((m) => m.kind === kind));
  return cardBox(
    v.name,
    `<div class="row between"><small class="muted">${VOUCHER_KINDS[v.kind]}</small>${who(person(v.person))}</div>
  <div class="big ${value < 0 ? "bad" : "good"}">${money(value)}</div>
  <p class="small muted">Em ${esc(labelMY(my))}: ${money(of("in"))} depositados e ${money(of("out"))} gastos.</p>
  ${value < 0 ? `<p class="small warn">⚠️ Saldo negativo: talvez falte registrar um depósito.</p>` : ""}
  <div class="actions no-print"><button class="primary" onclick="editVoucherMove('${v.id}','out')">− Gasto</button><button onclick="editVoucherMove('${v.id}','in')">＋ Depósito</button><button onclick="editVoucher('${v.id}')">Editar</button><button class="danger" onclick="deleteVoucher('${v.id}')">Excluir</button></div>`,
    "Cartão de vale",
  );
}

function editVoucher(vid = "") {
  const v = voucher(vid) || { name: "", kind: "meal", person: S.people[0].id, opening: 0, monthly: 0 };
  modal(
    vid ? "Editar vale" : "Novo vale",
    `<div class="formgrid">
  ${field("name", "Nome", v.name, "text", 'required placeholder="Ex.: Flash, Ticket, Alelo"')}
  ${selectField("kind", "Benefício", simpleOptions(Object.entries(VOUCHER_KINDS), v.kind))}
  ${selectField("person", "De quem é", options(S.people, v.person))}
  ${field("opening", vid ? "Saldo antes dos lançamentos (R$)" : "Saldo de hoje (R$)", amtInput(v.opening), "text", 'required inputmode="decimal"')}
  ${field("monthly", "Depósito mensal — opcional", v.monthly ? amtInput(v.monthly) : "", "text", 'inputmode="decimal"')}</div>`,
    (f) => {
      if (!f.name.trim() || !person(f.person) || !VOUCHER_KINDS[f.kind])
        throw Error("Preencha nome, benefício e pessoa.");
      commit(
        [
          put("vouchers", {
            ...v,
            id: vid || id(),
            name: f.name.trim().slice(0, 60),
            kind: f.kind,
            person: f.person,
            opening: cents(f.opening),
            monthly: f.monthly.trim() ? cents(f.monthly) : 0,
          }),
        ],
        "Vale salvo.",
      );
    },
  );
}

function editVoucherMove(vid, kind, mid = "") {
  const v = voucher(vid),
    deposit = kind === "in",
    old = S.voucherMoves.find((m) => m.id === mid);
  if (!v) return;
  const m = old || { amount: deposit ? v.monthly : 0, date: today(), person: v.person, description: "" };
  modal(
    `${deposit ? "Depósito no vale" : "Gasto com vale"} — ${v.name}`,
    `<div class="formgrid">
  ${field("amount", "Valor (R$)", m.amount ? amtInput(m.amount) : "", "text", 'required inputmode="decimal"')}
  ${field("date", "Data", m.date, "date", `required max="${today()}"`)}
  ${field("description", "Descrição", m.description, "text", `placeholder="${deposit ? "Ex.: Crédito do mês" : "Ex.: Almoço"}"`)}
  ${deposit ? "" : selectField("person", "Quem usou", options(S.people, m.person))}</div>`,
    (f) => {
      if (!validDate(f.date) || f.date > today()) throw Error("Escolha uma data até hoje.");
      const by = deposit ? v.person : f.person;
      if (!person(by)) throw Error("Selecione quem usou.");
      commit(
        [
          put("voucherMoves", {
            id: mid || id(),
            voucher: vid,
            kind,
            amount: positiveAmount(f),
            date: f.date,
            person: by,
            description: f.description.trim().slice(0, 160),
          }),
        ],
        deposit ? "Depósito registrado." : "Gasto registrado.",
      );
    },
  );
}

function deleteVoucher(vid) {
  const moves = S.voucherMoves.filter((m) => m.voucher === vid);
  if (!confirm(`Excluir este vale${moves.length ? ` e os ${moves.length} lançamento(s) dele` : ""}?`)) return;
  if (ui.voucher === vid) ui.voucher = "";
  save([...moves.map((m) => del("voucherMoves", m.id)), del("vouchers", vid)]);
}
