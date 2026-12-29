"use strict";
/* Compras feitas para outras pessoas: divisão no cadastro, tela "Compras de outras pessoas" e recebimentos. */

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
  const chosen = debtor(ui.debtor),
    people = chosen ? [chosen] : S.debtors,
    rows = receivables().filter((r) => !chosen || r.debtor === chosen.id),
    open = rows.filter((r) => r.open),
    openSum = (list) => sum(list, (r) => r.open),
    inMonth = open.filter((r) => monthOf(r.due) === ui.month),
    late = open.filter((r) => r.status === "overdue"),
    received = S.receipts.filter((r) => monthOf(r.date) === ui.month && (!chosen || r.debtor === chosen.id));
  return `<div class="row no-print" style="margin-bottom:14px"><select id="debtorFilter" aria-label="Pessoa exibida" style="width:240px" onchange="ui.debtor=this.value;render()">${options(S.debtors, chosen?.id, undefined, "Todas as pessoas")}</select><button class="primary" onclick="movement('expense','','single',true)">＋ Compra para outra pessoa</button><button onclick="editDebtor()">＋ Pessoa</button></div>
  <div class="grid g4">${kpi("Total a receber", money(openSum(open)))}${kpi("A receber no mês", money(openSum(inMonth)), "warn")}${kpi("Recebimentos atrasados", money(openSum(late)), late.length ? "bad" : "good")}${kpi("Recebido no mês", money(sum(received)), "good")}</div>
  <div class="${chosen ? "" : "grid g2"}">${
    people
      .map((d) =>
        debtorCard(
          d,
          rows.filter((r) => r.debtor === d.id),
          !!chosen,
        ),
      )
      .join("") || empty("Ninguém cadastrado. Use “Compra para outra pessoa” para registrar um cartão emprestado.")
  }</div>`;
}

/* Cartão de uma pessoa; detailed mostra também as parcelas uma a uma e o que ela já pagou. */
function debtorCard(d, rows, detailed) {
  const open = rows.filter((r) => r.open),
    openSum = (list) => money(sum(list, (r) => r.open)),
    late = open.filter((r) => r.status === "overdue"),
    purchases = debtorPurchases(rows).filter((p) => detailed || p.open),
    history = S.receipts.filter((r) => r.debtor === d.id).sort((a, b) => b.date.localeCompare(a.date));
  return cardBox(
    d.name,
    `<p class="big">${openSum(open)}</p>${open.length ? `<p class="small">Neste mês: ${openSum(open.filter((r) => monthOf(r.due) === ui.month))}${late.length ? ` · <span class="bad">Atrasado: ${openSum(late)}</span>` : ""}</p>` : `<p class="small good">Nada a receber.</p>`}
  <div class="actions no-print"><button class="primary" ${open.length ? "" : "disabled"} onclick="chargeDebtor('${d.id}')">Enviar cobrança</button><button ${open.length ? "" : "disabled"} onclick="receiveFrom('${d.id}')">Registrar recebimento</button>${detailed ? "" : `<button onclick="ui.debtor='${d.id}';render()">Ver detalhes</button>`}${detailed || !rows.length ? `<button onclick="editDebtor('${d.id}')">Editar</button><button class="danger" onclick="deleteDebtor('${d.id}')">Excluir</button>` : ""}</div>
  ${purchases.length ? `<h3>Compras</h3><div class="scroll"><table class="stack"><thead><tr><th>Compra</th>${detailed ? "<th>Data</th>" : ""}<th>Pagas</th><th>Faltam</th><th>Falta pagar</th></tr></thead><tbody>${purchases.map((p) => `<tr><td class="wrap">${esc(p.description)}</td>${detailed ? `<td>${dateBR(p.date)}</td>` : ""}<td>${p.paid} de ${p.paid + p.left}</td><td>${p.left ? `${p.left} ${p.left === 1 ? "parcela" : "parcelas"}` : "Quitada"}</td><td>${money(p.open)}</td></tr>`).join("")}</tbody></table></div>` : ""}
  ${detailed && open.length ? `<h3>Próximas parcelas</h3><div class="scroll"><table class="stack"><thead><tr><th>Compra</th><th>Parcela</th><th>Vence</th><th>Valor</th><th>Status</th></tr></thead><tbody>${open.map((r) => `<tr><td class="wrap">${esc(r.description)}</td><td>${r.n} de ${r.total}</td><td>${dateBR(r.due)}</td><td>${money(r.open)}${r.open < r.amount ? `<br><small class="muted">resta de ${money(r.amount)}</small>` : ""}</td><td>${badge(r.status, "income")}</td></tr>`).join("")}</tbody></table></div>` : ""}
  ${detailed && history.length ? `<h3>Já recebido</h3>${history.map((r) => `<div class="row between small"><span>${dateBR(r.date)} · ${esc(an(r.account))}${r.note ? " · " + esc(r.note) : ""}</span><span>${money(r.amount)} <button class="no-print" onclick="undoReceipt('${r.id}')">Desfazer</button></span></div>`).join("")}` : ""}`,
    "Pessoa que deve",
    avatar(d),
  );
}

/* Resumo no Dashboard; só aparece quando há algo a receber. */
function receivablesSummary(pid = "") {
  const open = receivables()
    .filter(ofPerson(pid))
    .filter((r) => r.open);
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
      )}</tbody></table></div><div class="row no-print" style="margin-top:10px"><button onclick="go('receivables')">Abrir “Compras de outras pessoas”</button></div>`,
  );
}

/* Mês sugerido para cobrar: o da tela ou, se nada vence até ele, o da próxima parcela. */
const chargeMonth = (open) => (monthOf(open[0].due) > ui.month ? monthOf(open[0].due) : ui.month);

function receiveFrom(did) {
  const d = debtor(did),
    open = receivables().filter((r) => r.debtor === did && r.open);
  if (!open.length) return;
  const total = sum(open, (r) => r.open),
    until = chargeMonth(open),
    ticked = (r) => monthOf(r.due) <= until;
  modal(
    "Registrar recebimento de " + d.name,
    `<div class="note">Falta receber <strong>${money(total)}</strong>. Marque o que está sendo pago. Se o valor for menor que a soma, ele abate os itens marcados na ordem da lista; se for maior, o resto abate as parcelas mais antigas.</div>
  <fieldset class="items"><legend>O que está sendo pago</legend>${open.map((r) => `<label><input type="checkbox" name="item_${r.tx}" data-open="${r.open}" ${ticked(r) ? "checked" : ""} onchange="sumItems()"><span>${esc(r.description)}${r.total > 1 ? ` · ${r.n} de ${r.total}` : ""}<br><small class="${r.status === "overdue" ? "bad" : "muted"}">Vence ${dateBR(r.due)}</small></span><strong>${money(r.open)}</strong></label>`).join("")}</fieldset>
  <div class="formgrid">
  ${field("amount", "Valor recebido (R$)", amtInput(sum(open.filter(ticked), (r) => r.open)), "text", 'required inputmode="decimal"')}
  ${field("date", "Data do recebimento", today(), "date", "required")}
  ${selectField("account", "Conta que recebeu", options(dailyAccounts(), dailyAccounts()[0]?.id))}
  ${field("note", "Observação")}</div>`,
    (f) => {
      const amount = positiveAmount(f);
      if (!account(f.account) || !validDate(f.date)) throw Error("Preencha a conta e a data.");
      if (amount > total) throw Error(`O valor passa do que falta receber: ${money(total)}.`);
      let rest = amount;
      const items = open
        .filter((r) => f["item_" + r.tx])
        .map((r) => {
          const used = Math.min(rest, r.open);
          rest -= used;
          return { tx: r.tx, amount: used };
        })
        .filter((x) => x.amount);
      commit(
        [
          put("receipts", {
            id: id(),
            debtor: did,
            amount,
            items,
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

function sumItems() {
  $("#amount").value = amtInput(
    sum([...document.querySelectorAll("[data-open]:checked")], (x) => Number(x.dataset.open)),
  );
}

/* Texto da cobrança. Mostra só o que é da pessoa: nada do casal nem de outras pessoas. */
function chargeText(d, my, pix = "") {
  const { items, later } = chargeItems(d.id, my);
  return [
    `Olá, ${d.name}! Segue o que falta acertar até ${labelMY(my)}:`,
    "",
    ...items.flatMap((r, j) => [
      `${j + 1}) ${r.description}${r.total > 1 ? ` — parcela ${r.n} de ${r.total}` : ""}: ${money(r.open)}`,
      `    Compra de ${dateBR(r.date)}, vence em ${dateBR(r.due)}${r.status === "overdue" ? " (atrasada)" : ""}${r.open < r.amount ? `, resta de ${money(r.amount)}` : ""}`,
      ...(r.total > 1 ? [`    ${afterText(r.after)}`] : []),
    ]),
    "",
    `Total: ${money(sum(items, (r) => r.open))}`,
    ...(pix ? [`Pix: ${pix}`] : []),
    ...(later ? ["", `Nos meses seguintes ainda faltam ${money(later)}.`] : []),
    "",
    "Confira os itens e me responda com os números que você está pagando.",
  ].join("\n");
}

const afterText = (n) =>
  !n ? "Última parcela" : n === 1 ? "Falta 1 parcela depois desta" : `Faltam ${n} parcelas depois desta`;

function chargeDebtor(did) {
  const d = debtor(did),
    open = receivables().filter((r) => r.debtor === did && r.open);
  if (!open.length) return;
  const months = [...new Set([...open.map((r) => monthOf(r.due)), chargeMonth(open)])].sort();
  modal(
    "Enviar cobrança para " + d.name,
    `<div class="formgrid">
  ${selectField(
    "until",
    "Cobrar o que vence até",
    simpleOptions(
      months.map((m) => [m, labelMY(m)]),
      chargeMonth(open),
    ),
    'onchange="updateCharge()"',
  )}
  ${field("pix", "Sua chave Pix — opcional", S.settings.pix || "", "text", 'maxlength="100" autocomplete="off" oninput="updateCharge()"')}</div>
  <label for="chargeMessage">Mensagem — pode editar antes de enviar</label><textarea id="chargeMessage" rows="12" data-debtor="${did}"></textarea>
  <div class="row charge"><button type="button" class="primary" onclick="sendWhatsApp()">Abrir no WhatsApp</button><button type="button" onclick="copyCharge()">Copiar mensagem</button><button type="button" onclick="printCharge()">Folha de conferência / PDF</button></div>
  <p class="small muted">O WhatsApp abre com a mensagem pronta e você escolhe o contato. Nada é enviado sem a sua confirmação lá.</p>`,
    () => {
      rememberPix();
      closeModal();
    },
    "Concluir",
  );
  updateCharge();
}

function updateCharge() {
  const box = $("#chargeMessage");
  box.value = chargeText(debtor(box.dataset.debtor), $("#until").value, $("#pix").value.trim());
}

/* Guarda a chave para a próxima cobrança. */
function rememberPix() {
  const pix = $("#pix").value.trim();
  if (pix !== (S.settings.pix || "")) save([setField("settings", { ...S.settings, pix })]);
}

function sendWhatsApp() {
  rememberPix();
  window.open("https://wa.me/?text=" + encodeURIComponent($("#chargeMessage").value), "_blank", "noopener");
}

async function copyCharge() {
  rememberPix();
  const box = $("#chargeMessage");
  try {
    await navigator.clipboard.writeText(box.value);
    toast("Mensagem copiada.");
  } catch (e) {
    box.focus();
    box.select();
    toast("Mensagem selecionada. Use Ctrl+C, ou “Copiar” no celular.");
  }
}

/* Folha com quadradinhos para a pessoa conferir. Só aparece na impressão. */
function chargeSheet(d, my, pix = "") {
  const { items, later } = chargeItems(d.id, my);
  return `<h1>Compras de ${esc(d.name)}</h1><p>O que falta acertar até ${esc(labelMY(my))}. Gerado em ${dateBR(today())}.</p>
  <table><thead><tr><th>Conferi</th><th>Nº</th><th>Compra</th><th>Data</th><th>Parcela</th><th>Depois desta</th><th>Vence</th><th>Valor</th></tr></thead><tbody>${items.map((r, j) => `<tr><td><span class="tick"></span></td><td>${j + 1}</td><td>${esc(r.description)}</td><td>${dateBR(r.date)}</td><td>${r.total > 1 ? `${r.n} de ${r.total}` : "Única"}</td><td>${r.after ? `Faltam ${r.after}` : "—"}</td><td>${dateBR(r.due)}${r.status === "overdue" ? "<br>Atrasada" : ""}</td><td>${money(r.open)}${r.open < r.amount ? `<br><small>resta de ${money(r.amount)}</small>` : ""}</td></tr>`).join("")}</tbody></table>
  <p class="sheet-total">Total a pagar: ${money(sum(items, (r) => r.open))}</p>${pix ? `<p>Pix: <strong>${esc(pix)}</strong></p>` : ""}${later ? `<p>Nos meses seguintes ainda faltam ${money(later)}.</p>` : ""}`;
}

function printCharge() {
  rememberPix();
  const d = debtor($("#chargeMessage").dataset.debtor),
    title = document.title;
  $("#sheet").innerHTML = chargeSheet(d, $("#until").value, $("#pix").value.trim());
  document.body.classList.add("print-sheet");
  // O título vira o nome sugerido para o PDF.
  document.title = "Compras de " + d.name;
  window.addEventListener(
    "afterprint",
    () => {
      document.body.classList.remove("print-sheet");
      $("#sheet").innerHTML = "";
      document.title = title;
    },
    { once: true },
  );
  window.print();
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
