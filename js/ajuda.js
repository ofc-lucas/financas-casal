"use strict";
/* Ajuda: botões "?" e trilha "Aprender a usar". Os textos ficam em ajuda-textos.js. */

/* Progresso da trilha neste navegador, separado dos dados financeiros e do backup.
   done: etapas concluídas; hideHints: esconde os "?" pequenos. */
let trainingState = null;

function training() {
  if (trainingState) return trainingState;
  trainingState = { done: [], hideHints: false };
  try {
    const saved = JSON.parse(storage.readTraining());
    if (Array.isArray(saved?.done)) trainingState.done = LESSONS.map((l) => l.id).filter((x) => saved.done.includes(x));
    trainingState.hideHints = saved?.hideHints === true;
  } catch (e) {
    // Progresso ilegível: a trilha apenas recomeça.
  }
  return trainingState;
}

function saveTraining(changes) {
  trainingState = { ...training(), ...changes };
  try {
    storage.writeTraining(JSON.stringify(trainingState));
  } catch (e) {
    toast("O navegador não guardou o progresso da trilha. Seus dados financeiros não foram afetados.", true);
  }
  render();
}

/* Texto de um título; aceita título que continua com um nome, como "Pagar fatura Nubank". */
function helpFor(texts, title) {
  if (Object.hasOwn(texts, title)) return texts[title];
  const key = Object.keys(texts).find((k) => title.startsWith(k + " "));
  return key ? texts[key] : "";
}

/* Botão "?" ao lado de um título. Sem texto cadastrado, não mostra nada. */
function helpButton(title, text) {
  return text
    ? `<button type="button" class="help" aria-expanded="false" aria-label="Ajuda: ${esc(title)}" data-help="${esc(text)}" onclick="toggleHelp(this)">?</button>`
    : "";
}

/* Abre ou fecha a explicação logo abaixo do título, sem apagar o que já foi digitado. */
function toggleHelp(button) {
  const open = button.getAttribute("aria-expanded") === "true";
  button.setAttribute("aria-expanded", String(!open));
  if (open) {
    button.helpPanel.remove();
    return;
  }
  const panel = document.createElement("p");
  panel.className = "helptext";
  panel.textContent = button.dataset.help;
  button.helpPanel = panel;
  const head = button.closest("dialog .head");
  if (head) {
    head.nextElementSibling.prepend(panel);
    panel.scrollIntoView({ block: "nearest" });
  } else button.parentElement.after(panel);
  announce(panel.textContent);
}

function lessonBody(l) {
  const list = (items) => items.map((x) => `<li>${esc(x)}</li>`).join("");
  return `<p><strong>Para que serve:</strong> ${esc(l.goal)}</p>
  <h3>Passo a passo</h3><ol>${list(l.steps)}</ol>
  <h3>Exemplo prático</h3><div class="example"><p>${esc(l.example[0])}</p><ul>${list(l.example.slice(1, -1))}</ul><p><strong>Resultado:</strong> ${esc(l.example.at(-1))}</p></div>
  <h3>Bom saber</h3><ul>${list(l.tips)}</ul>`;
}

/* Explicação da tela atual, aberta pelo "?" do topo. */
function screenHelp() {
  const l = LESSONS.find((x) => x.page === ui.page);
  if (!ui.help || !l) return "";
  return `<section class="card lesson no-print" aria-label="Ajuda desta tela"><h2>Como usar: ${esc(l.title)}</h2>${lessonBody(l)}
  <div class="row"><button onclick="toggleScreenHelp()">Fechar ajuda</button><button onclick="openLesson('${l.id}')">Ver na trilha</button></div></section>`;
}

function toggleScreenHelp() {
  ui.help = !ui.help;
  render();
  if (ui.help) window.scrollTo(0, 0);
  $("#helpBtn").focus();
}

/* Convite para quem ainda não lançou nada. */
function welcome() {
  if (ui.page !== "home" || S.transactions.length || S.bills.length || training().done.length) return "";
  return `<section class="card lesson no-print"><h2>👋 Primeira vez aqui?</h2><p>A trilha ensina a usar cada opção do menu, uma etapa por vez, sem precisar saber nada antes.</p><button class="primary" onclick="go('learn')">Começar a trilha</button></section>`;
}

function viewLearn() {
  const { done, hideHints } = training(),
    next = LESSONS.find((l) => !done.includes(l.id)),
    opened = ui.lesson ?? next?.id;
  return `<section class="card"><h2>Trilha de aprendizagem</h2>
  <p>Siga as etapas na ordem. Cada uma explica uma parte do programa, mostra um exemplo e propõe uma prática.</p>
  <div class="row between"><strong>${done.length} de ${LESSONS.length} etapas concluídas</strong>${done.length ? `<button onclick="restartTraining()">Recomeçar trilha</button>` : ""}</div>
  <div class="progress"><div style="width:${(done.length / LESSONS.length) * 100}%"></div></div>
  ${next ? "" : `<p class="good"><strong>🎉 Trilha concluída!</strong> Volte a qualquer etapa quando quiser.</p>`}
  <div class="note">As práticas usam os dados deste programa: registre só coisas verdadeiras. Para treinar com valores inventados, abra o programa em uma janela anônima do navegador. Ela começa vazia e apaga tudo ao fechar.</div>
  <label><input type="checkbox" ${hideHints ? "" : "checked"} onchange="saveTraining({hideHints:!this.checked})"> Mostrar os botões “?” nas caixas, janelas e campos</label></section>
  ${LESSONS.map(
    (l, j) => `<details class="card lesson" id="lesson-${l.id}" ${l.id === opened ? "open" : ""}>
  <summary><span aria-hidden="true">${done.includes(l.id) ? "✅" : "⬜"}</span> ${j + 1}. ${esc(l.title)}<span class="sr-only">${done.includes(l.id) ? " — concluída" : " — não concluída"}</span></summary>
  ${lessonBody(l)}
  <h3>Pratique</h3><p>${esc(l.practice)}</p>
  <div class="row">${l.page ? `<button onclick="go('${l.page}')">Abrir esta tela</button>` : ""}<button class="${done.includes(l.id) ? "" : "primary"}" onclick="toggleLesson('${l.id}')">${done.includes(l.id) ? "Marcar como não concluída" : "Concluí esta etapa"}</button></div></details>`,
  ).join("")}`;
}

/* Mostra uma etapa aberta e leva o teclado até ela. */
function openLesson(lid) {
  ui.lesson = lid;
  if (ui.page !== "learn") go("learn");
  else render();
  const summary = $("#lesson-" + lid + " summary");
  summary.focus({ preventScroll: true });
  summary.scrollIntoView({ block: "center" });
}

/* Ao concluir, segue para a próxima etapa que falta. */
function toggleLesson(lid) {
  const done = training().done,
    finished = done.includes(lid);
  const list = finished ? done.filter((x) => x !== lid) : [...done, lid];
  saveTraining({ done: list });
  const from = LESSONS.findIndex((l) => l.id === lid);
  const next = finished
    ? LESSONS[from]
    : [...LESSONS.slice(from + 1), ...LESSONS.slice(0, from)].find((l) => !list.includes(l.id));
  openLesson(next ? next.id : lid);
  if (!finished) toast(next ? "Etapa concluída!" : "Trilha concluída! 🎉");
}

function restartTraining() {
  if (!confirm("Recomeçar a trilha? Só as marcas de etapa concluída serão apagadas; seus lançamentos não mudam."))
    return;
  ui.lesson = LESSONS[0].id;
  saveTraining({ done: [] });
}
