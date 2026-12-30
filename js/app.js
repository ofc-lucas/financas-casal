"use strict";
/* Início do app: páginas, menu, mês exibido e desenho da tela. Carregado por último. */

const pages = {
  home: "🏠 Página inicial",
  dashboard: "📊 Dashboard",
  movements: "📋 Movimentações",
  calendar: "📆 Calendário",
  cards: "💳 Cartões e faturas",
  receivables: "🤝 Compras de outras pessoas",
  vouchers: "🍽️ Vales e benefícios",
  bills: "📅 Contas recorrentes",
  budget: "🎯 Orçamento",
  projection: "📈 Projeção anual",
  goals: "🏆 Metas",
  assets: "🏦 Patrimônio",
  projects: "🚀 Projetos",
  chat: "🤖 Assistente IA",
  report: "📄 Relatórios",
  imports: "📥 Importar planilhas",
  settings: "⚙️ Configurações",
  learn: "🎓 Aprender a usar",
};

const ui = {
  page: "home",
  month: monthOf(today()),
  filters: { q: "", month: "current", kind: "", person: "", account: "", card: "", cat: "", status: "" },
  sort: "date",
  dir: -1,
  pageNo: 1,
  pageSize: 25,
  selected: new Set(),
  card: "",
  debtor: "",
  investment: "",
  voucher: "",
  person: "",
  chat: [],
  busy: false,
  help: false,
  lesson: null,
};

function go(page) {
  ui.page = page;
  ui.help = false;
  ui.selected.clear();
  ui.pageNo = 1;
  toggleMenu(false);
  render();
  $("#title").focus();
}

function toggleMenu(open) {
  const wasOpen = $("#sidebar").classList.contains("open");
  ["#sidebar", "#menuShade"].forEach((s) => $(s).classList.toggle("open", open));
  // Com o menu aberto no celular, o restante da página fica fora do alcance do teclado.
  $("main").inert = open;
  $("#menuBtn").setAttribute("aria-expanded", open);
  if (open) $("#nav .active")?.focus();
  else if (wasOpen) $("#menuBtn").focus();
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#sidebar").classList.contains("open")) toggleMenu(false);
});

/* Campo vazio ou inválido volta ao mês anterior. Navegador sem seletor de mês aceita mm/aaaa. */
function setMonth(text) {
  const m = /^(\d{1,2})\/(\d{4})$/.exec(text.trim()),
    my = m ? `${m[2]}-${m[1].padStart(2, "0")}` : text.trim();
  if (validMY(my)) {
    ui.month = my;
    ui.pageNo = 1;
  } else toast("Escolha um mês válido.", true);
  render();
}

function changeMonth(n) {
  ui.month = addMonth(ui.month, n);
  ui.pageNo = 1;
  render();
}

function toggleDark() {
  save([setField("settings", { ...S.settings, dark: !S.settings.dark })]);
}

function render() {
  keepFocus(drawPage);
}

function drawPage() {
  showSaveNotice();
  pruneSelection();
  document.body.classList.toggle("dark", !!S.settings.dark);
  document.body.classList.toggle("hide-hints", training().hideHints);
  const waiting = cloudOn() && cloud.state !== "ready";
  document.body.classList.toggle("blocked", !!blocked || waiting);
  drawCloudStatus();
  if (waiting) {
    $("#content").innerHTML = viewCloud();
    return;
  }
  if (blocked) {
    $("#content").innerHTML = viewRecovery();
    return;
  }
  $("#period").value = ui.month;
  $("#title").textContent = pages[ui.page] || "Finanças";
  document.title = (pages[ui.page] || "").replace(/^\S+ /, "") + " — Finanças Pro 5";
  $("#nav").innerHTML = Object.entries(pages)
    .map(
      ([key, title]) =>
        `<button ${ui.page === key ? `class="active" aria-current="page"` : ""} onclick="go('${key}')">${esc(title)}</button>`,
    )
    .join("");
  const views = {
    home: viewHome,
    dashboard: viewDashboard,
    movements: viewMovements,
    calendar: viewCalendar,
    cards: viewCards,
    receivables: viewReceivables,
    vouchers: viewVouchers,
    bills: viewBills,
    budget: viewBudget,
    projection: viewProjection,
    goals: viewGoals,
    assets: viewAssets,
    projects: viewProjects,
    chat: viewChat,
    report: viewReport,
    imports: viewImports,
    settings: viewSettings,
    learn: viewLearn,
  };
  $("#helpBtn").hidden = ui.page === "learn";
  $("#helpBtn").setAttribute("aria-expanded", String(ui.help));
  $("#content").innerHTML = screenHelp() + cloudNotice() + welcome() + views[ui.page]();
  labelCells();
  if (ui.page === "movements") bindMovementFilters();
}

/* Inicialização defensiva: falhas não descartam silenciosamente a base. */
function init() {
  try {
    const mode = cloudAvailable() && storage.readCloudMode();
    if (mode) startCloud(mode);
    else loadStored();
  } catch (e) {
    toast("O armazenamento deste navegador está indisponível: nada será salvo. " + e.message, true);
  }
  render();
  // Ao girar o aparelho, redesenha gráficos no tamanho certo.
  window.matchMedia?.("(max-width:760px)").addEventListener("change", () => {
    if (!$("#modal").open && !["chat", "settings"].includes(ui.page)) render();
  });
  storage.watch(syncFromOtherTab);
  window.addEventListener("beforeunload", (e) => {
    if (unsaved || cloud.sending || (cloud.pending && !cloud.trusted)) e.preventDefault();
  });
}

init();
