"use strict";
/* Onde os dados ficam guardados. É o único arquivo que conhece o localStorage.
   Para trocar por outro serviço, como o Firebase, a mudança começa aqui e em applyChanges (dados.js). */

const KEY = "financas_pro5_state",
  KEY_PREVIOUS = KEY + "_previous",
  KEY_DAMAGED = KEY + "_damaged",
  KEY_TRAINING = KEY + "_training";

const storage = {
  /* Texto da base atual, ou null se ainda não existe. */
  read: () => localStorage.getItem(KEY),
  write: (raw) => localStorage.setItem(KEY, raw),
  /* Base de antes da última importação ou limpeza. */
  readPrevious: () => localStorage.getItem(KEY_PREVIOUS),
  writePrevious: (raw) => localStorage.setItem(KEY_PREVIOUS, raw),
  /* Base que não pôde ser lida, guardada para recuperação. */
  readDamaged: () => localStorage.getItem(KEY_DAMAGED),
  writeDamaged: (raw) => localStorage.setItem(KEY_DAMAGED, raw),
  /* Dados das versões 3 e 4: só leitura. */
  readLegacy(name, fallback) {
    const raw = localStorage.getItem("fc3_" + name);
    return raw ? JSON.parse(raw) : fallback;
  },
  /* Progresso da trilha de aprendizagem. */
  readTraining: () => localStorage.getItem(KEY_TRAINING),
  writeTraining: (raw) => localStorage.setItem(KEY_TRAINING, raw),
  /* Avisa quando outra aba grava a base. */
  watch(callback) {
    window.addEventListener("storage", (e) => {
      if (e.key === KEY) callback();
    });
  },
};
