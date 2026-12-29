"use strict";
/* Compras feitas para outras pessoas: divisão no cadastro, tela "A receber" e recebimentos. */

/* Pessoas criadas no formulário aberto; só são gravadas se a movimentação for salva. */
let newDebtors = [];

function shareRow(d, amount = 0) {
  return `<div class="share"><label><input type="checkbox" data-share="${d.id}" ${amount ? "checked" : ""} onchange="updateShares()"> ${who(d)}</label><input name="share_${d.id}" value="${amount ? amtInput(amount) : ""}" aria-label="${esc("Valor de " + d.name)}" placeholder="0,00" inputmode="decimal" oninput="$('#shareMode').value='manual';updateShares()"></div>`;
}

/* Parte do formulário de despesa. shares: divisão já salva; start: abre marcado. */
function shareFields(t, start) {
  newDebtors = [];
  const shares = t.shares || [];
  return `<div class="sharebox"><label><input type="checkbox" name="shared" ${shares.length || start ? "checked" : ""} onchange="updateShares()"> 🤝 Parte desta compra é de outra pessoa</label>
  <div id="shareFields">
  ${selectField(
    "shareMode",
    "Como dividir",
    simpleOptions(
      [
        ["with", "Igualmente — vocês contam como uma parte"],
        ["without", "Tudo é das pessoas marcadas"],
        ["manual", "Digitar o valor de cada pessoa"],
      ],
      shares.length ? "manual" : "with",
    ),
    'onchange="updateShares()"',
  )}
  <p class="small muted">Marque quem vai pagar a vocês. ${t.group ? "Os valores são desta parcela." : "Em compra parcelada, informe o total de cada pessoa; o programa divide entre as parcelas."}</p>
  <div id="shareRows">${S.debtors.map((d) => shareRow(d, shares.find((x) => x.debtor === d.id)?.amount)).join("")}</div>
  <div class="row"><input id="newDebtor" aria-label="Nome de outra pessoa" placeholder="Nome de outra pessoa" onkeydown="if(event.key==='Enter'){event.preventDefault();addDebtorRow()}"><button type="button" onclick="addDebtorRow()">＋ Adicionar pessoa</button></div>
  <p id="shareSummary" class="note" role="status"></p></div></div>`;
}

function addDebtorRow() {
  const input = $("#newDebtor"),
    name = input.value.trim();
  if (!name) {
    input.focus();
    return;
  }
  const known = [...S.debtors, ...newDebtors].find((d) => d.name.toLowerCase() === name.toLowerCase());
  const d = known || {
    id: id(),
    name,
    avatar: "",
    color: AVATAR_COLORS[(S.debtors.length + newDebtors.length) % 8][0],
  };
  if (!known) {
    newDebtors.push(d);
    $("#shareRows").insertAdjacentHTML("beforeend", shareRow(d));
  }
  $(`[data-share="${d.id}"]`).checked = true;
  input.value = "";
  updateShares();
  input.focus();
}

/* Recalcula a divisão quando muda o valor, a forma de dividir ou quem participa. */
function updateShares() {
  const read = (text) => {
    try {
      return cents(text);
    } catch (e) {
      return 0;
    }
  };
  $("#shareFields").hidden = !$("[name=shared]").checked;
  const total = read($("#amount").value),
    mode = $("#shareMode").value,
    boxes = [...document.querySelectorAll("[data-share]")],
    inputs = boxes.map((b) => $(`[name="share_${b.dataset.share}"]`));
  boxes.forEach((b, j) => {
    // Campo desligado não é enviado com o formulário.
    inputs[j].disabled = inputs[j].hidden = !b.checked;
  });
  const active = inputs.filter((x) => !x.disabled);
  if (mode !== "manual" && active.length) {
    const parts = splitEqual(total, active.length + (mode === "with" ? 1 : 0));
    active.forEach((x, j) => (x.value = amtInput(parts[j])));
  }
  const others = sum(active, (x) => read(x.value));
  $("#shareSummary").textContent = !active.length
    ? "Ninguém marcado ainda."
    : others > total
      ? "A soma das partes passa do valor da compra."
      : `Outras pessoas devem ${money(others)}. Fica com vocês: ${money(total - others)}.`;
}

/* Lê a divisão do formulário: [{debtor, amount}]. */
function readShares(f, amount) {
  if (!f.shared) return [];
  const shares = [...S.debtors, ...newDebtors]
    .filter((d) => f["share_" + d.id] !== undefined)
    .map((d) => ({ debtor: d.id, amount: cents(f["share_" + d.id] || "0") }))
    .filter((x) => x.amount > 0);
  if (!shares.length) throw Error("Marque quem deve e informe o valor, ou desmarque a divisão da compra.");
  if (sum(shares) > amount) throw Error("A soma das partes não pode passar do valor da compra.");
  return shares;
}

/* Pessoas novas que ficaram com alguma parte. */
const usedNewDebtors = (shares) =>
  newDebtors.filter((d) => shares.some((x) => x.debtor === d.id)).map((d) => put("debtors", d));

/* Linha com a divisão, para as listas de compras. */
function sharesNote(t) {
  return t.shares?.length
    ? `<br><small class="muted">🤝 Vocês: ${money(ownPart(t))} · ${t.shares.map((x) => `${esc(debtorName(x.debtor))}: ${money(x.amount)}`).join(" · ")}</small>`
    : "";
}

function viewReceivables() {
  const rows = receivables(),
    open = rows.filter((r) => r.open),
    openSum = (list) => sum(list, (r) => r.open),
    inMonth = open.filter((r) => monthOf(r.due) === ui.month),
    late = open.filter((r) => r.status === "overdue"),
    received = S.receipts.filter((r) => monthOf(r.date) === ui.month);
  return `<div class="row no-print" style="margin-bottom:14px"><button class="primary" onclick="movement('expense','','single',true)">＋ Compra para outra pessoa</button><button onclick="editDebtor()">＋ Pessoa</button></div>
  <div class="grid g4">${kpi("Total a receber", money(openSum(open)))}${kpi("A receber no mês", money(openSum(inMonth)), "warn")}${kpi("Recebimentos atrasados", money(openSum(late)), late.length ? "bad" : "good")}${kpi("Recebido no mês", money(sum(received)), "good")}</div>
  <div class="grid g2">${
    S.debtors
      .map((d) => {
        const mine = open.filter((r) => r.debtor === d.id),
          lateSum = openSum(mine.filter((r) => r.status === "overdue")),
          history = S.receipts.filter((r) => r.debtor === d.id).sort((a, b) => b.date.localeCompare(a.date)),
          shown = mine.slice(0, 6);
        return cardBox(
          d.name,
          `<p class="big">${money(openSum(mine))}</p>${mine.length ? `<p class="small">Neste mês: ${money(openSum(mine.filter((r) => monthOf(r.due) === ui.month)))}${lateSum ? ` · <span class="bad">Atrasado: ${money(lateSum)}</span>` : ""}</p>` : `<p class="small good">Nada a receber.</p>`}
  <div class="actions no-print"><button class="primary" ${mine.length ? "" : "disabled"} onclick="receiveFrom('${d.id}')">Registrar recebimento</button><button onclick="editDebtor('${d.id}')">Editar</button><button class="danger" onclick="deleteDebtor('${d.id}')">Excluir</button></div>
  ${shown.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Compra</th><th>Vence</th><th>Falta</th><th>Status</th></tr></thead><tbody>${shown.map((r) => `<tr><td class="wrap">${esc(r.label)}</td><td>${dateBR(r.due)}</td><td>${money(r.open)}</td><td>${badge(r.status, "income")}</td></tr>`).join("")}</tbody></table></div>` : ""}
  ${mine.length > shown.length ? `<p class="small muted">E mais ${mine.length - shown.length} parcela(s), somando ${money(openSum(mine.slice(shown.length)))}.</p>` : ""}
  ${history.length ? `<h3>Já recebido</h3>${history.map((r) => `<div class="row between small"><span>${dateBR(r.date)} · ${esc(an(r.account))}${r.note ? " · " + esc(r.note) : ""}</span><span>${money(r.amount)} <button class="no-print" onclick="undoReceipt('${r.id}')">Desfazer</button></span></div>`).join("")}` : ""}`,
          "Pessoa que deve",
          avatar(d),
        );
      })
      .join("") || empty("Ninguém cadastrado. Use “Compra para outra pessoa” para registrar um cartão emprestado.")
  }</div>`;
}

/* Resumo no Dashboard; só aparece quando há algo a receber. */
function receivablesSummary() {
  const open = receivables().filter((r) => r.open);
  if (!open.length) return "";
  return cardBox(
    "A receber de outras pessoas",
    `<div class="scroll"><table><thead><tr><th>Pessoa</th><th>Neste mês</th><th>Atrasado</th><th>Total</th></tr></thead><tbody>${S.debtors
      .map((d) => {
        const mine = open.filter((r) => r.debtor === d.id),
          value = (list) => money(sum(list, (r) => r.open));
        return mine.length
          ? `<tr><td>${who(d)}</td><td>${value(mine.filter((r) => monthOf(r.due) === ui.month))}</td><td>${value(mine.filter((r) => r.status === "overdue"))}</td><td>${value(mine)}</td></tr>`
          : "";
      })
      .join(
        "",
      )}</tbody></table></div><div class="row no-print" style="margin-top:10px"><button onclick="go('receivables')">Abrir “A receber”</button></div>`,
  );
}

function receiveFrom(did) {
  const d = debtor(did),
    open = receivables().filter((r) => r.debtor === did && r.open);
  if (!open.length) return;
  const total = sum(open, (r) => r.open),
    due = open.filter((r) => monthOf(r.due) <= ui.month);
  modal(
    "Registrar recebimento de " + d.name,
    `<div class="note">Falta receber <strong>${money(total)}</strong>${due.length ? `, sendo ${money(sum(due, (r) => r.open))} até ${esc(labelMY(ui.month))}` : ""}. O valor abate primeiro as parcelas mais antigas.</div><div class="formgrid">
  ${field("amount", "Valor recebido (R$)", amtInput(sum(due.length ? due : [open[0]], (r) => r.open)), "text", 'required inputmode="decimal"')}
  ${field("date", "Data do recebimento", today(), "date", "required")}
  ${selectField("account", "Conta que recebeu", options(S.accounts, S.accounts[0]?.id))}
  ${field("note", "Observação")}</div>`,
    (f) => {
      const amount = positiveAmount(f);
      if (!account(f.account) || !validDate(f.date)) throw Error("Preencha a conta e a data.");
      if (amount > total) throw Error(`O valor passa do que falta receber: ${money(total)}.`);
      commit(
        [
          put("receipts", {
            id: id(),
            debtor: did,
            amount,
            date: f.date,
            account: f.account,
            person: account(f.account).person,
            note: f.note.trim(),
          }),
        ],
        "Recebimento registrado; saldo da conta atualizado.",
      );
    },
    "Confirmar recebimento",
  );
}

function undoReceipt(rid) {
  if (!confirm("Desfazer este recebimento? A dívida volta a aparecer e o saldo da conta diminui.")) return;
  save([del("receipts", rid)], "Recebimento desfeito.");
}

function editDebtor(did = "") {
  const d = debtor(did) || { name: "", avatar: "", color: AVATAR_COLORS[S.debtors.length % 8][0] };
  modal(did ? "Editar quem deve" : "Cadastrar quem deve", avatarFields(d), (f) =>
    commit([put("debtors", { ...d, id: did || id(), ...readAvatar(f) })]),
  );
  bindAvatarPreview();
}

function deleteDebtor(did) {
  if (S.transactions.some((t) => t.shares?.some((x) => x.debtor === did)) || S.receipts.some((r) => r.debtor === did)) {
    toast("Esta pessoa tem compras ou recebimentos registrados. O cadastro precisa ser mantido.", true);
    return;
  }
  deleteRecord("debtors", did);
}
