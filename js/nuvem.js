"use strict";
/* Nuvem: login e sincronização com o Firebase. É o único arquivo que conhece o Firebase.
   Sem login, o app funciona como sempre, só com os dados deste navegador, e a biblioteca nem é carregada.
   Com login, S vem da nuvem e a base deste navegador fica guardada, sem ser alterada.

   Cada registro é um documento {json, pos}, todos na mesma lista: assim uma mudança que mexe em vários
   registros chega inteira ao outro aparelho. A chave é "coleção~id". Quem protege os dados é o firestore.rules. */

/* Só identifica o projeto; não é senha e não dá acesso aos dados. */
const CLOUD_CONFIG = {
  apiKey: "AIzaSyCoOqUSiCwPvzKr9TfT704T45jwgpuUIBw",
  authDomain: "financas-casal-2e675.firebaseapp.com",
  projectId: "financas-casal-2e675",
  storageBucket: "financas-casal-2e675.firebasestorage.app",
  messagingSenderId: "379406095370",
  appId: "1:379406095370:web:18aa4b973eb5e9f0ac7bf3",
};

/* Ordem de montagem da base: cada lista só depende das anteriores. */
const CLOUD_LISTS = [
  "people",
  "accounts",
  "categories",
  "cards",
  "debtors",
  "vouchers",
  "bills",
  "incomes",
  "goals",
  "assets",
  "projects",
  "imports",
  "transactions",
  "invoicePayments",
  "receipts",
  "plans",
  "yields",
  "voucherMoves",
];

const CLOUD_MARK = "campo~versao", // gravado por último: sem ele, a base está vazia ou incompleta
  CLOUD_METHODS = "campo~methods",
  CLOUD_PIX = "campo~pix",
  CLOUD_BATCH = 400;

/* state: off (sem nuvem), loading, login, empty, partial, denied, version, error ou ready. */
const cloud = {
  state: "off",
  trusted: true,
  message: "",
  sending: false,
  pending: false,
  cached: false,
  waiting: false,
  docs: new Map(),
  broken: [],
  auth: null,
  db: null,
  items: null,
  stop: null,
};

const cloudOn = () => cloud.state !== "off";

/* O arquivo aberto direto do computador continua só com os dados locais. */
const cloudAvailable = () => /^https?:$/.test(globalThis.location?.protocol ?? "");

/* ---------- Conversão entre a base e os documentos ---------- */

/* Tema e assistente são de cada aparelho; a chave Pix é do casal. */
function deviceSettings(settings) {
  const { pix, ...device } = settings;
  return device;
}

function stateToDocs(state) {
  const docs = new Map();
  CLOUD_LISTS.forEach((name) =>
    state[name].forEach((x, pos) => docs.set(name + "~" + x.id, { json: JSON.stringify(x), pos })),
  );
  docs.set(CLOUD_METHODS, { json: JSON.stringify(state.methods), pos: 0 });
  docs.set(CLOUD_PIX, { json: JSON.stringify(state.settings.pix || ""), pos: 0 });
  docs.set(CLOUD_MARK, { json: JSON.stringify(VERSION), pos: 0 });
  return docs;
}

/* Monta a base. Registro com defeito, ou que contradiz outro, sai da tela mas continua na nuvem.
   Ex.: os dois aparelhos, sem internet, pagam a mesma conta do mês. */
function docsToState(docs, device) {
  const raw = { ...fresh(), version: VERSION, settings: { ...device } },
    broken = [];
  CLOUD_LISTS.forEach((name) => (raw[name] = []));
  const read = (key, fallback) => {
    try {
      return JSON.parse(docs.get(key).json);
    } catch (e) {
      return fallback;
    }
  };
  const methods = read(CLOUD_METHODS);
  if (Array.isArray(methods) && methods.length && methods.every((m) => typeof m === "string")) raw.methods = methods;
  raw.settings.pix = read(CLOUD_PIX, "");
  [...docs]
    .sort(([a, x], [b, y]) => x.pos - y.pos || (a < b ? -1 : 1))
    .forEach(([key]) => {
      const name = key.slice(0, key.indexOf("~"));
      if (name === "campo") return;
      const record = read(key);
      if (CLOUD_LISTS.includes(name) && record && name + "~" + record.id === key) raw[name].push(record);
      else broken.push({ key, name, record });
    });
  try {
    return { state: validateState(raw), broken };
  } catch (e) {
    // Alguma coisa não fecha: junta aos poucos, separando só o que causa o problema.
  }
  const good = { ...raw };
  CLOUD_LISTS.forEach((name) => (good[name] = []));
  const add = (name, records) => {
    if (!records.length) return;
    const before = good[name];
    good[name] = [...before, ...records];
    try {
      validateState(good);
      return;
    } catch (e) {
      good[name] = before;
    }
    if (records.length === 1) {
      broken.push({ key: name + "~" + records[0].id, name, record: records[0] });
      return;
    }
    const half = records.length >> 1;
    add(name, records.slice(0, half));
    add(name, records.slice(half));
  };
  CLOUD_LISTS.forEach((name) => add(name, raw[name]));
  return { state: validateState(good), broken };
}

/* ---------- Envio ---------- */

/* Chamado por applyChanges depois de S já ter mudado. O Firebase guarda na fila o que for feito sem internet. */
function sendChanges(changes) {
  const writes = new Map();
  let last = 0;
  cloud.docs.forEach((d) => (last = Math.max(last, d.pos)));
  const set = (key, value, pos = 0) => {
    const doc = { json: JSON.stringify(value), pos };
    if (cloud.docs.get(key)?.json === doc.json) writes.delete(key);
    else writes.set(key, doc);
  };
  changes.forEach((c) => {
    if (c.type === "put") {
      const key = c.collection + "~" + c.record.id;
      set(key, c.record, cloud.docs.get(key)?.pos ?? writes.get(key)?.pos ?? ++last);
    } else if (c.type === "del") writes.set(c.collection + "~" + c.id, null);
    else if (c.field === "methods") set(CLOUD_METHODS, c.value);
    else if (c.field === "settings") {
      storage.writeDevice(JSON.stringify(deviceSettings(c.value)));
      set(CLOUD_PIX, c.value.pix || "");
    }
  });
  writes.forEach((doc, key) => (doc ? cloud.docs.set(key, doc) : cloud.docs.delete(key)));
  if (writes.size) cloud.pending = true;
  cloudBatches([...writes]).forEach((batch) =>
    batch.commit().catch((e) => toast("A nuvem recusou a última alteração. " + cloudError(e), true)),
  );
  return { ok: true };
}

function cloudBatches(writes) {
  const batches = [];
  for (let i = 0; i < writes.length; i += CLOUD_BATCH) {
    const batch = cloud.db.batch();
    writes.slice(i, i + CLOUD_BATCH).forEach(([key, doc]) => {
      if (doc) batch.set(cloud.items.doc(key), doc);
      else batch.delete(cloud.items.doc(key));
    });
    batches.push(batch);
  }
  return batches;
}

/* Espera a resposta da nuvem por no máximo um minuto. */
function cloudWait(promise) {
  let timer;
  const limit = new Promise((_, fail) => {
    timer = setTimeout(() => fail(Error("a internet está lenta ou caiu.")), 60000);
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

/* Troca a base inteira, para os dois. Tira a marca antes e só a devolve no fim, para que o outro aparelho
   nunca use uma base pela metade. No final, relê da nuvem e compara tudo. */
async function replaceCloud(next) {
  if (cloud.sending) throw Error("Já há um envio em andamento.");
  if (!navigator.onLine) throw Error("Isto precisa de internet.");
  const before = cloud.state;
  if (before === "ready") {
    if (cloud.trusted) storage.writePreviousCloud(JSON.stringify(S));
    else exportJSON();
  }
  const target = stateToDocs(next);
  cloud.sending = true;
  render();
  try {
    await cloudWait(cloud.db.waitForPendingWrites());
    const current = await cloudWait(cloud.items.get({ source: "server" })),
      old = new Map(current.docs.map((d) => [d.id, d.data()])),
      same = (key) => old.get(key)?.json === target.get(key)?.json && old.get(key)?.pos === target.get(key)?.pos,
      writes = [
        ...[...old.keys()].filter((key) => !target.has(key)).map((key) => [key, null]),
        ...[...target].filter(([key]) => key !== CLOUD_MARK && !same(key)),
      ];
    cloud.state = "partial";
    for (const batch of [
      ...cloudBatches([[CLOUD_MARK, null]]),
      ...cloudBatches(writes),
      ...cloudBatches([[CLOUD_MARK, target.get(CLOUD_MARK)]]),
    ])
      await cloudWait(batch.commit());
    const saved = await cloudWait(cloud.items.get({ source: "server" }));
    if (saved.size !== target.size || saved.docs.some((d) => d.data().json !== target.get(d.id)?.json))
      throw Error("a conferência encontrou diferenças. Envie de novo.");
    cloud.docs = target;
    cloud.pending = false;
    cloud.state = "ready";
    useCloudDocs();
  } catch (e) {
    throw Error(cloudError(e));
  } finally {
    cloud.sending = false;
    render();
  }
}

/* ---------- Recebimento ---------- */

function useCloudDocs() {
  let device;
  try {
    device = JSON.parse(storage.readDevice());
  } catch (e) {
    device = null;
  }
  const { state, broken } = docsToState(cloud.docs, device || deviceSettings(S.settings));
  S = state;
  cloud.broken = broken;
  cloud.waiting = false;
}

function receiveCloud(snapshot) {
  cloud.pending = snapshot.metadata.hasPendingWrites;
  cloud.cached = snapshot.metadata.fromCache;
  if (cloud.sending) return;
  const docs = new Map(snapshot.docs.map((d) => [d.id, d.data()])),
    mark = docs.get(CLOUD_MARK),
    old = cloud.docs,
    before = cloud.state;
  let state = "ready";
  if (!mark) state = cloud.cached ? "loading" : docs.size ? "partial" : "empty";
  else if (mark.json !== JSON.stringify(VERSION)) state = "version";
  if (state !== "ready") {
    cloud.docs = new Map();
    cloud.state = state;
    if (before !== state) {
      closeModal();
      render();
    }
    return;
  }
  cloud.docs = docs;
  cloud.state = "ready";
  if (
    before === "ready" &&
    docs.size === old.size &&
    [...docs].every(([key, d]) => old.get(key)?.json === d.json && old.get(key).pos === d.pos)
  ) {
    drawCloudStatus();
    return;
  }
  cloud.waiting = true;
  showReceived();
}

/* Não troca os dados com uma janela aberta, nem redesenha a tela enquanto a pessoa escreve nela. */
function showReceived() {
  if (!cloud.waiting || $("#modal").open) return;
  useCloudDocs();
  const writing = document.activeElement?.matches?.("#content input, #content textarea, #content select");
  if (writing && ["chat", "settings", "imports"].includes(ui.page)) drawCloudStatus();
  else render();
}

$("#modal").addEventListener("close", showReceived);

/* ---------- Entrar e sair ---------- */

function loadCloudFiles() {
  loadCloudFiles.done ??= ["app", "auth", "firestore"]
    .reduce(
      (previous, name) =>
        previous.then(
          () =>
            new Promise((ok, fail) => {
              const s = document.createElement("script");
              s.src = `bibliotecas/firebase/firebase-${name}-compat.js`;
              s.onload = ok;
              s.onerror = () => fail(Error("Não foi possível carregar a nuvem. Confira a internet."));
              document.head.append(s);
            }),
        ),
      Promise.resolve(),
    )
    .then(() => {
      firebase.initializeApp(CLOUD_CONFIG);
      cloud.auth = firebase.auth();
      cloud.auth.languageCode = "pt-BR";
      cloud.db = firebase.firestore();
      // Só nos testes: troca o projeto real pelo emulador.
      const test = globalThis.CLOUD_EMULATOR;
      if (test) {
        cloud.auth.useEmulator(test.auth, { disableWarnings: true });
        cloud.db.useEmulator(test.host, test.port);
      }
    })
    .catch((e) => {
      loadCloudFiles.done = null;
      throw e;
    });
  return loadCloudFiles.done;
}

/* Aparelho que já usa a nuvem: chamado ao abrir a página. */
async function startCloud(mode) {
  cloud.state = "loading";
  cloud.trusted = mode === "trusted";
  try {
    await loadCloudFiles();
    const user = await new Promise((ok, fail) => {
      const stop = cloud.auth.onAuthStateChanged((u) => {
        stop();
        ok(u);
      }, fail);
    });
    if (user) await connectCloud();
    else cloud.state = "login";
  } catch (e) {
    cloud.state = "error";
    cloud.message = cloudError(e);
  }
  render();
}

async function connectCloud() {
  cloud.state = "loading";
  if (cloud.trusted)
    await cloud.db
      .enablePersistence({ synchronizeTabs: true })
      .catch(() => toast("Este navegador não guarda a cópia da nuvem: sem internet, não feche a página.", true));
  cloud.items = cloud.db.collection("casas/casal/dados/base/itens");
  cloud.stop = cloud.items.onSnapshot({ includeMetadataChanges: true }, receiveCloud, (e) => {
    cloud.state = e.code === "permission-denied" ? "denied" : "error";
    cloud.message = cloudError(e);
    render();
  });
}

function cloudLogin() {
  modal(
    "Entrar na nuvem",
    field("email", "E-mail da conta", "", "email", 'required autocomplete="username"') +
      field("password", "Senha da conta", "", "password", 'required autocomplete="current-password"') +
      `<label><input type="checkbox" name="trusted"> Este aparelho é meu e de confiança</label>
      <p class="small muted">Marcado: continua conectado e guarda uma cópia para usar se a internet cair. Desmarcado: tudo some deste aparelho quando a aba for fechada.</p>
      <p><button type="button" onclick="resetCloudPassword()">Esqueci a senha</button></p>`,
    (f) => {
      const button = $("#modalForm .foot .primary");
      button.disabled = true;
      signInCloud(f).catch((e) => {
        button.disabled = false;
        $("#modalError").textContent = cloudError(e);
      });
    },
    "Entrar",
  );
}

async function signInCloud(f) {
  if (unsaved) throw Error("Há alterações não salvas neste navegador. Exporte um backup antes.");
  await loadCloudFiles();
  const { LOCAL, SESSION } = firebase.auth.Auth.Persistence;
  await cloud.auth.setPersistence(f.trusted ? LOCAL : SESSION);
  await cloud.auth.signInWithEmailAndPassword(f.email.trim(), f.password);
  cloud.trusted = !!f.trusted;
  storage.writeCloudMode(cloud.trusted ? "trusted" : "session");
  if (storage.readDevice() === null) storage.writeDevice(JSON.stringify(deviceSettings(S.settings)));
  if (storage.readBackupDay() === null) storage.writeBackupDay(today());
  closeModal();
  // A base local continua guardada; só sai da tela.
  blocked = null;
  S = fresh();
  resetScreen();
  await connectCloud();
  render();
}

async function resetCloudPassword() {
  const email = $("#email").value.trim();
  if (!email) {
    $("#modalError").textContent = "Escreva o seu e-mail primeiro.";
    return;
  }
  try {
    await loadCloudFiles();
    await cloud.auth.sendPasswordResetEmail(email);
    toast("Se o e-mail estiver cadastrado, você receberá um link para criar outra senha.");
  } catch (e) {
    $("#modalError").textContent = cloudError(e);
  }
}

/* Sai e apaga a cópia da nuvem deste aparelho. A nuvem e a base local não mudam. */
async function cloudLogout() {
  if (cloud.sending) return;
  if (
    cloud.pending &&
    !confirm("Há alterações que ainda não chegaram à nuvem. Se sair agora, elas serão perdidas. Sair mesmo assim?")
  )
    return;
  if (!cloud.pending && !confirm("Sair da nuvem neste aparelho? Os dados continuam guardados na nuvem.")) return;
  cloud.stop?.();
  cloud.state = "loading";
  render();
  try {
    await cloud.db.terminate();
    if (cloud.trusted) await cloud.db.clearPersistence();
  } catch (e) {
    alert("A cópia dos dados não foi apagada deste aparelho. Feche as outras abas do programa, entre e saia de novo.");
  }
  storage.clearCloudMode();
  cloud.pending = false;
  await cloud.auth.signOut().catch(() => {});
  location.reload();
}

/* Volta à base deste navegador sem ter entrado. */
function leaveCloud() {
  storage.clearCloudMode();
  location.reload();
}

function cloudError(e) {
  const messages = {
    "auth/invalid-credential": "E-mail ou senha incorretos.",
    "auth/invalid-login-credentials": "E-mail ou senha incorretos.",
    "auth/wrong-password": "E-mail ou senha incorretos.",
    "auth/user-not-found": "E-mail ou senha incorretos.",
    "auth/invalid-email": "E-mail inválido.",
    "auth/user-disabled": "Esta conta foi desativada.",
    "auth/too-many-requests": "Muitas tentativas. Espere alguns minutos.",
    "auth/network-request-failed": "Sem internet. Tente de novo quando a conexão voltar.",
    "permission-denied": "Esta conta não tem permissão.",
    "resource-exhausted": "O limite grátis de hoje acabou. Tente de novo amanhã.",
    unavailable: "Sem internet. Tente de novo quando a conexão voltar.",
  };
  return messages[e.code] || e.message;
}

/* ---------- Telas ---------- */

function cloudStatus() {
  if (!cloud.pending && !cloud.cached) return ["☁️", "Salvo na nuvem"];
  if (!navigator.onLine) return ["📴", cloud.pending ? "Sem internet: falta enviar" : "Sem internet"];
  return cloud.pending ? ["⏳", "Enviando"] : ["⏳", "Conectando"];
}

function drawCloudStatus() {
  const b = $("#cloudStatus");
  b.hidden = cloud.state !== "ready";
  if (b.hidden) return;
  const [icon, text] = cloudStatus();
  b.innerHTML = `${icon}<span class="hide-mobile"> ${text}</span>`;
  b.setAttribute("aria-label", text);
  b.title = text;
  const line = $("#cloudLine");
  if (line) line.textContent = text;
}

/* Tela que ocupa o lugar do app enquanto a base da nuvem não está pronta. */
function viewCloud() {
  const leave = `<button onclick="leaveCloud()">Usar só este navegador</button>`,
    logout = `<button onclick="cloudLogout()">Sair</button>`,
    retry = `<button class="primary" onclick="location.reload()">Tentar de novo</button>`;
  if (cloud.sending) return cardBox("Enviando para a nuvem", `<p>Não feche esta página. No fim, tudo é conferido.</p>`);
  const other = `<div class="row"><button onclick="$('#importFile').click()">Importar um backup JSON</button><button onclick="startCloudFresh()">Começar do zero</button>${logout}</div>`;
  switch (cloud.state) {
    case "login":
      return cardBox(
        "Entre para ver os dados",
        `<p>Este aparelho usa os dados da nuvem.</p><div class="row"><button class="primary" onclick="cloudLogin()">Entrar</button>${leave}</div>`,
      );
    case "empty":
      return cardBox(
        "A nuvem está vazia",
        `<p>Escolha o que enviar. Faça isto em <strong>um aparelho só</strong>: o outro recebe tudo ao entrar.</p>${localSummary()}${other}`,
      );
    case "partial":
      return cardBox(
        "Os dados estão sendo trocados",
        `<p>Outro aparelho está enviando uma base nova. Quando terminar, ela aparece aqui sozinha.</p><p>Se o envio foi interrompido, envie de novo:</p>${localSummary()}${other}`,
      );
    case "denied":
      return cardBox(
        "Conta sem permissão",
        `<p>O login funcionou, mas esta conta não está na lista de membros do Firebase. Confira se o ID do documento em “membros” é igual ao UID da conta.</p><div class="row">${retry}${logout}</div>`,
      );
    case "version":
      return cardBox(
        "Atualize o programa",
        `<p>Os dados foram gravados por outra versão do programa. Recarregue a página.</p><div class="row">${retry}${logout}</div>`,
      );
    case "error":
      return cardBox(
        "Não foi possível abrir a nuvem",
        `<p>${esc(cloud.message)}</p><p>Seus dados continuam guardados.</p><div class="row">${retry}${leave}</div>`,
      );
    default:
      return cardBox(
        "Abrindo a nuvem",
        `<p>Buscando os dados…${navigator.onLine ? "" : " <strong>Sem internet.</strong> Na primeira vez, é preciso estar conectado."}</p><div class="row">${retry}${leave}</div>`,
      );
  }
}

function localBase() {
  const raw = storage.read();
  return raw === null ? null : validateState(JSON.parse(raw));
}

function localSummary() {
  try {
    const base = localBase();
    if (!base) return `<p class="muted">Este navegador não tem dados para enviar.</p>`;
    return `<div class="note">Neste navegador há ${base.transactions.length} movimentações, ${base.accounts.length} contas e ${base.cards.length} cartões.</div><p><button class="primary" onclick="sendLocalBase()">Enviar os dados deste navegador</button></p>`;
  } catch (e) {
    return `<p class="bad">Os dados deste navegador não puderam ser lidos: ${esc(e.message)}</p>`;
  }
}

async function sendLocalBase() {
  try {
    const base = localBase();
    if (!confirm(`Enviar ${base.transactions.length} movimentações deste navegador para a nuvem?`)) return;
    await replaceCloud(base);
    toast("Dados enviados e conferidos. Agora entre no outro aparelho.");
  } catch (e) {
    toast("O envio não terminou: " + e.message, true);
  }
}

async function startCloudFresh() {
  if (!confirm("Começar com a nuvem vazia, sem enviar nada deste navegador?")) return;
  try {
    await replaceCloud(fresh());
  } catch (e) {
    toast("Não foi possível começar: " + e.message, true);
  }
}

/* Caixa em Configurações. */
function cloudBox() {
  let html;
  if (cloudOn())
    html = `<p><strong id="cloudLine">${cloudStatus()[1]}</strong><br><span class="small muted">Conta: ${esc(cloud.auth?.currentUser?.email || "")}</span></p>
    <p class="small">O que um altera aparece para o outro. Importar um JSON ou apagar os dados também vale para os dois.</p><button onclick="cloudLogout()">Sair da nuvem</button>`;
  else if (cloudAvailable())
    html = `<p>Hoje os dados estão só neste navegador. Entrando, vocês dois veem os mesmos dados em qualquer aparelho.</p><button class="primary" onclick="cloudLogin()">Entrar</button>`;
  else html = `<p>Disponível só quando o programa é aberto pelo endereço do site.</p>`;
  return cardBox("Nuvem do casal", html);
}

/* Avisos no alto das telas: registros separados e lembrete de backup. */
function cloudNotice() {
  if (cloud.state !== "ready") return "";
  const last = storage.readBackupDay(),
    late = ui.page === "home" && last && (new Date(today()) - new Date(last)) / 86400000 >= 30;
  return (
    (cloud.broken.length
      ? `<div class="note no-print" role="alert"><strong>⚠️ ${cloud.broken.length} ${cloud.broken.length === 1 ? "registro não entra" : "registros não entram"} nas contas</strong>, porque ${cloud.broken.length === 1 ? "contradiz" : "contradizem"} outro. Isso acontece quando os dois mudam a mesma coisa ao mesmo tempo.<ul>${cloud.broken
          .slice(0, 5)
          .map((b) => `<li>${esc(brokenLabel(b))}</li>`)
          .join(
            "",
          )}</ul><div class="row"><button onclick="downloadBroken()">Baixar</button><button class="danger" onclick="removeBroken()">Remover da nuvem</button></div></div>`
      : "") +
    (late
      ? `<div class="note no-print">💾 O último backup tem mais de 30 dias. <button onclick="exportJSON();render()">Exportar JSON</button></div>`
      : "")
  );
}

function brokenLabel({ name, record }) {
  const r = record && typeof record === "object" ? record : {},
    amount = Number.isSafeInteger(r.amount) ? money(r.amount) : "",
    text = [r.description || r.name || name, amount, validDate(r.date) ? dateBR(r.date) : ""];
  return text.filter(Boolean).join(" · ");
}

function downloadBroken() {
  const rows = cloud.broken.map((b) => ({ key: b.key, json: cloud.docs.get(b.key)?.json }));
  download(JSON.stringify(rows, null, 2), `financas_v5_separados_${today()}.json`, "application/json");
}

function removeBroken() {
  if (!confirm("Remover da nuvem os registros que não entram nas contas? Baixe-os antes, se quiser conferir.")) return;
  const changes = cloud.broken.map((b) => {
    const cut = b.key.indexOf("~");
    return { type: "del", collection: b.key.slice(0, cut), id: b.key.slice(cut + 1) };
  });
  cloud.broken = [];
  const result = sendChanges(changes);
  render();
  if (result.ok) toast("Registros removidos.");
}

globalThis.window?.addEventListener("online", () => drawCloudStatus());
globalThis.window?.addEventListener("offline", () => drawCloudStatus());
