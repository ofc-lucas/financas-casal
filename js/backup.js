"use strict";
/* Backup: exportar, importar, recuperar e apagar a base. */

function exportJSON() {
  download(
    JSON.stringify({ version: VERSION, exportedAt: new Date().toISOString(), state: S }, null, 2),
    `financas_v5_${today()}.json`,
    "application/json",
  );
  try {
    storage.writeBackupDay(today());
  } catch (e) {
    // Sem espaço no navegador: o backup saiu; só o lembrete fica sem a data.
  }
  toast("Backup exportado, sem chaves de API.");
}

function downloadDamaged() {
  const raw = damagedCopy();
  if (raw === null) {
    toast("Não há cópia danificada.", true);
    return;
  }
  download(raw, `financas_v5_danificado_${today()}.json`, "application/json");
}

async function importFile(input) {
  const file = input.files[0];
  input.value = "";
  if (!file) return;
  try {
    if (file.size > 20 * 1024 * 1024) throw Error("Backup maior que 20 MB.");
    const raw = JSON.parse(await file.text());
    const migrated = raw.state ? raw.state : raw.version === VERSION ? raw : migrateLegacy(raw);
    const next = validateState(migrated);
    replaceImported(next, !raw.state && raw.version !== VERSION);
  } catch (e) {
    toast("Importação cancelada: " + e.message, true);
  }
}

/* Depois de trocar a base, nada da anterior pode continuar na tela. */
function resetScreen() {
  ui.selected.clear();
  ui.chat = [];
  importing = null;
  sessionKeys = emptyKeys();
  render();
}

/* Troca a base em uso: a deste navegador ou a da nuvem. */
async function replaceBase(next) {
  if (cloudOn()) await replaceCloud(next);
  else replaceState(next);
}

/* Lembra que a nuvem é dos dois. */
const forBoth = () => (cloudOn() ? "\nIsto vale para os dois, em todos os aparelhos." : "");

async function replaceImported(next, legacy = false) {
  const warning = legacy
    ? "\nDados antigos serão migrados. Revise contas criadas, saldos iniciais e ciclos de fatura. Chaves antigas não serão importadas."
    : "";
  if (!confirm("Substituir a base atual? Um backup pré-importação será salvo." + forBoth() + warning)) return;
  try {
    await replaceBase(next);
    resetScreen();
    toast("Importação concluída. Revise os saldos e as faturas.");
  } catch (e) {
    toast(
      cloudOn()
        ? "A importação não terminou: " + e.message
        : "Não foi possível salvar a importação. A base em memória não foi substituída. Exporte seus dados.",
      true,
    );
  }
}

function recoverPrevious() {
  try {
    const raw = cloudOn() ? storage.readPreviousCloud() : storage.readPrevious();
    if (!raw) throw Error("Não há backup pré-importação.");
    replaceImported(validateState(JSON.parse(raw)));
  } catch (e) {
    toast(e.message, true);
  }
}

function importLegacyBrowser() {
  try {
    const transactions = storage.readLegacy("txs", null);
    if (!transactions) throw Error("Não encontrei a base antiga neste navegador/origem. Importe o backup JSON.");
    const next = validateState(
      migrateLegacy({
        transactions,
        incomes: storage.readLegacy("inc", []),
        budgets: storage.readLegacy("bgt", {}),
        config: storage.readLegacy("cfg", {}),
        bills: storage.readLegacy("bills", []),
        goals: storage.readLegacy("goals", []),
        assets: storage.readLegacy("assets", []),
        projects: storage.readLegacy("proj", []),
      }),
    );
    replaceImported(next, true);
  } catch (e) {
    toast(e.message, true);
  }
}

async function clearAll() {
  if (!confirm("Apagar os dados desta versão? Os dados antigos não serão apagados." + forBoth())) return;
  if (!confirm("Exporte um JSON antes. Confirmar exclusão?")) return;
  try {
    await replaceBase(fresh());
    resetScreen();
    toast("Base reiniciada; backup anterior disponível.");
  } catch (e) {
    toast(e.message, true);
  }
}
