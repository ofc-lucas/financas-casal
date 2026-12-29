"use strict";
/* Peças visuais usadas por todas as telas: avisos, janelas, campos, tabelas e gráficos. */

const $ = (s) => document.querySelector(s);

function toast(text, bad = false) {
  document.querySelectorAll(".toast").forEach((e) => e.remove());
  const e = document.createElement("div");
  e.className = "toast";
  e.textContent = text;
  if (bad) e.style.cssText = "background:#b91c1c;color:white";
  // A janela de cadastro fica acima de toda a página; o aviso precisa estar dentro dela para aparecer.
  const d = $("#modal");
  (d.open ? d : document.body).append(e);
  setTimeout(() => e.remove(), bad ? 9000 : 5000);
  if (d.open) e.setAttribute("role", "alert");
  else announce(text);
}

/* Lido por leitores de tela, sem aparecer na página. */
function announce(text) {
  $("#live").textContent = "";
  setTimeout(() => {
    $("#live").textContent = text;
  }, 50);
}

function options(arr, value, label = (x) => (x.avatar ? x.avatar + " " : "") + x.name, empty = "") {
  return (
    (empty ? `<option value="">${esc(empty)}</option>` : "") +
    arr
      .map((x) => `<option value="${esc(x.id)}"${x.id === value ? " selected" : ""}>${esc(label(x))}</option>`)
      .join("")
  );
}

/* Título de um campo, com "?" quando há explicação. */
function fieldLabel(name, label) {
  return `<div class="titled"><label for="${esc(name)}">${esc(label)}</label>${helpButton(label, helpFor(FIELD_HELP, label))}</div>`;
}

function field(name, label, value = "", type = "text", extra = "") {
  return `<div class="field">${fieldLabel(name, label)}<input id="${esc(name)}" name="${esc(name)}" type="${type}" value="${esc(value)}" ${extra}></div>`;
}

function selectField(name, label, html, extra = "") {
  return `<div class="field">${fieldLabel(name, label)}<select id="${esc(name)}" name="${esc(name)}" ${extra}>${html}</select></div>`;
}

function modal(title, html, handler, button = "Salvar") {
  const d = $("#modal");
  d.innerHTML = `<form id="modalForm"><div class="head"><h2 id="modalTitle">${esc(title)}</h2>${helpButton(title, helpFor(FORM_HELP, title))}<button type="button" onclick="closeModal()" aria-label="Fechar">✕</button></div><div class="body">${html}</div><div class="foot"><p id="modalError" class="bad" role="alert"></p><button type="button" onclick="closeModal()">Cancelar</button><button class="primary">${esc(button)}</button></div></form>`;
  $("#modalForm").addEventListener("submit", (e) => {
    e.preventDefault();
    $("#modalError").textContent = "";
    try {
      handler(Object.fromEntries(new FormData(e.currentTarget)));
    } catch (err) {
      $("#modalError").textContent = err.message;
    }
  });
  if (!d.open) d.showModal();
}

function closeModal() {
  const d = $("#modal");
  if (!d.open) return;
  d.querySelectorAll(".toast").forEach((e) => document.body.append(e));
  d.close();
}

$("#modal").addEventListener("click", (e) => {
  if (e.target === $("#modal")) closeModal();
});

$("#modal").addEventListener("close", syncFromOtherTab);

/* Entrega as mudanças ao módulo de dados e redesenha a tela.
   save mantém a janela aberta; commit fecha. O texto de sucesso só aparece se gravou. */
function save(changes = [], text = "") {
  const result = applyChanges(changes);
  render();
  if (result.ok ? text : result.message) toast(result.ok ? text : result.message, !result.ok);
}

function commit(changes, text = "Salvo.") {
  const result = applyChanges(changes);
  closeModal();
  render();
  if (result.ok ? text : result.message) toast(result.ok ? text : result.message, !result.ok);
}

/* Aviso fixo enquanto houver alterações não gravadas. */
function showSaveNotice() {
  const n = $("#saveNotice");
  n.hidden = !unsaved;
  n.innerHTML = unsaved
    ? `<strong>⚠️ Suas últimas alterações NÃO foram salvas.</strong> ${esc(unsaved)}<div class="row"><button onclick="save([],'Alterações salvas.')">Tentar salvar de novo</button><button onclick="exportJSON()">Exportar backup</button></div>`
    : "";
}

/* Acompanha gravações de outras abas. Com um cadastro aberto, espera ele ser fechado. */
function syncFromOtherTab() {
  if (unsaved || $("#modal").open) return;
  try {
    if (!loadStored()) return;
  } catch (e) {
    return;
  }
  render();
  if (!blocked) toast("Dados atualizados: houve alteração em outra aba.");
}

/* Redesenhar a tela apaga o botão focado; devolve o foco ao botão equivalente. */
function keepFocus(draw) {
  const el = document.activeElement,
    command = el?.getAttribute?.("onclick"),
    key = el?.id;
  draw();
  if (!el || el.isConnected) return;
  const next = key
    ? document.getElementById(key)
    : command
      ? [...document.querySelectorAll("[onclick]")].find((x) => x.getAttribute("onclick") === command)
      : null;
  next?.focus({ preventScroll: true });
}

const isMobile = () => !!window.matchMedia?.("(max-width:760px)").matches;

function kpi(label, value, cls = "") {
  return `<div class="card kpi"><strong class="${cls}">${esc(value)}</strong><div class="titled"><span>${esc(label)}</span>${helpButton(label, helpFor(BOX_HELP, label))}</div></div>`;
}

/* topic: nome da explicação em BOX_HELP, quando o título varia; icon: HTML antes do título. */
function cardBox(title, body, topic = title, icon = "") {
  return `<section class="card"><div class="titled">${icon}<h2>${esc(title)}</h2>${helpButton(title, helpFor(BOX_HELP, topic))}</div>${body}</section>`;
}

/* Pessoa analisada na página inicial e no Dashboard; vazio mostra o casal. */
const viewPerson = () => (person(ui.person) ? ui.person : "");

function personFilter() {
  const now = viewPerson();
  return `<div class="person-filter no-print" role="group" aria-label="De quem são os números">${[
    { id: "", name: "👥 Juntos" },
    ...S.people,
  ]
    .map(
      (p) =>
        `<button id="view-${p.id || "all"}" class="${p.id === now ? "primary" : ""}" aria-pressed="${p.id === now}" onclick="ui.person='${p.id}';render()">${p.avatar ? esc(p.avatar) + " " : ""}${esc(p.name)}</button>`,
    )
    .join("")}</div>
  ${now ? `<div class="note">Só <strong>${esc(pn(now))}</strong>: contas e cartões em seu nome, e os gastos e receitas lançados para esta pessoa. A fatura inteira conta para o titular do cartão.</div>` : ""}`;
}

function empty(text) {
  return `<div class="empty">${esc(text)}</div>`;
}

function badge(status, kind = "expense") {
  const labels = { paid: "✅ Pago", overdue: "⚠️ Vencido", pending: "🕐 A vencer", empty: "Sem compras" };
  if (kind === "income") Object.assign(labels, { paid: "✅ Recebido", pending: "🕐 A receber" });
  if (kind === "transfer") Object.assign(labels, { paid: "✅ Realizada", pending: "🕐 Agendada" });
  return `<span class="badge ${status}">${labels[status]}</span>`;
}

function obligationAction(o) {
  return o.tx
    ? `payExpense('${o.tx}')`
    : o.bill
      ? `payBill('${o.bill}','${o.my}')`
      : `payInvoice('${o.card}','${o.my}')`;
}

/* Copia o título de cada coluna para as células; no celular o CSS mostra esse nome ao lado do valor.
   Como o CSS troca o formato da tabela, os papéis (role) mantêm o sentido para leitores de tela.
   Botões repetidos ganham o nome do item: "Editar: Mercado". */
function labelCells() {
  document.querySelectorAll("table.stack").forEach((table) => {
    const titles = [...table.querySelectorAll("thead th")].map((th) => th.textContent.trim());
    table.setAttribute("role", "table");
    table.querySelectorAll("thead,tbody").forEach((x) => x.setAttribute("role", "rowgroup"));
    table.querySelectorAll("tr").forEach((x) => x.setAttribute("role", "row"));
    table.querySelectorAll("th").forEach((x) => x.setAttribute("role", "columnheader"));
    table.querySelectorAll("tbody tr").forEach((tr) =>
      [...tr.children].forEach((td, j) => {
        td.dataset.label = titles[j] || "";
        td.setAttribute("role", "cell");
      }),
    );
  });
  document.querySelectorAll("#content tbody tr,#content .row.between").forEach((row) => {
    const name = (
      row.querySelector("td.wrap") ||
      row.querySelector(".who span:last-child") ||
      row.querySelector("td,span,strong")
    )?.firstChild?.textContent?.trim();
    if (name)
      row
        .querySelectorAll("button:not([aria-label])")
        .forEach((b) => b.setAttribute("aria-label", b.textContent.trim() + ": " + name));
  });
  // Áreas que rolam para o lado precisam receber foco para serem roladas pelo teclado.
  document.querySelectorAll("#content .scroll").forEach((x) => {
    if (x.scrollWidth <= x.clientWidth + 1) return;
    x.tabIndex = 0;
    x.setAttribute("role", "group");
    x.setAttribute(
      "aria-label",
      (x.closest(".card")?.querySelector("h2")?.textContent || "Tabela") + " — role para o lado",
    );
  });
}

function barChart(rows, names, base = 720) {
  if (!rows.length) return empty("Sem dados para o gráfico.");
  const max = Math.max(1, ...rows.flatMap((r) => [r.a || 0, r.b || 0]));
  // Muitas colunas: o gráfico alarga e rola de lado, em vez de espremer os nomes.
  const n = rows.length,
    room = rows.some((r) => r.label.length > 2) ? 78 : 24;
  if (isMobile()) base = 300;
  const width = Math.max(base, 45 + n * room),
    height = 210,
    step = (width - 45) / n;
  return `<div class="scroll"><svg class="chart" ${width > base ? `style="min-width:${width}px"` : ""} viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(`Gráfico de ${names[0]} e ${names[1]}. ` + rows.map((r) => `${r.label}: ${money(r.a)} e ${money(r.b)}`).join("; "))}">
  ${rows
    .map((r, j) => {
      const x = 35 + j * step,
        h1 = ((r.a || 0) / max) * 160,
        h2 = ((r.b || 0) / max) * 160;
      return `<g><title>${esc(r.label)}: ${money(r.a)} / ${money(r.b)}</title><rect x="${x}" y="${175 - h1}" width="${step * 0.3}" height="${h1}" fill="var(--bar1)" rx="3"/><rect x="${x + step * 0.33}" y="${175 - h2}" width="${step * 0.3}" height="${h2}" fill="var(--bar2)" rx="3"/><text x="${x + step * 0.3}" y="195" fill="currentColor" font-size="11" text-anchor="middle">${esc(r.label.length > 11 ? r.label.slice(0, 10) + "…" : r.label)}</text></g>`;
    })
    .join(
      "",
    )}</svg></div><div class="legend">${names.map((x, j) => `<span><span class="swatch" style="background:var(--bar${j + 1})"></span>${esc(x)}</span>`).join("")}</div>`;
}

function obligationTable(rows) {
  return rows.length
    ? `<div class="scroll"><table class="stack"><thead><tr><th>Obrigação</th><th>Vence</th><th>Valor</th><th>Status</th><th><span class="sr-only">Ações</span></th></tr></thead><tbody>${rows.map((o) => `<tr><td class="wrap">${esc(o.label)}</td><td>${dateBR(o.due)}</td><td>${money(o.amount)}</td><td>${badge(o.status)}</td><td><button onclick="${obligationAction(o)}">Pagar</button></td></tr>`).join("")}</tbody></table></div>`
    : empty("Nenhuma obrigação pendente no período.");
}

function simpleOptions(arr, value) {
  return arr.map(([v, l]) => `<option value="${esc(v)}"${v === value ? " selected" : ""}>${esc(l)}</option>`).join("");
}

function deleteRecord(collection, rid) {
  if (confirm("Excluir este item?")) {
    save([del(collection, rid)]);
  }
}

function download(content, name, type) {
  const url = URL.createObjectURL(new Blob([content], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
