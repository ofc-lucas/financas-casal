"use strict";
/* Onde os dados ficam guardados neste navegador. É o único arquivo que conhece o localStorage.
   Com a nuvem ligada, a base vem de nuvem.js e a daqui fica guardada sem mudar. */

const KEY = "financas_pro5_state",
  KEY_PREVIOUS = KEY + "_previous",
  KEY_DAMAGED = KEY + "_damaged",
  KEY_TRAINING = KEY + "_training",
  KEY_CLOUD = KEY + "_cloud",
  KEY_PREVIOUS_CLOUD = KEY + "_previous_cloud",
  KEY_DEVICE = KEY + "_device",
  KEY_BACKUP = KEY + "_backup_day";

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
  /* Nuvem: "trusted" (aparelho de confiança), "session" (só até fechar a aba) ou null (desligada). */
  readCloudMode: () => localStorage.getItem(KEY_CLOUD) ?? sessionStorage.getItem(KEY_CLOUD),
  writeCloudMode: (mode) => (mode === "trusted" ? localStorage : sessionStorage).setItem(KEY_CLOUD, mode),
  clearCloudMode() {
    [KEY_CLOUD, KEY_PREVIOUS_CLOUD].forEach((key) => localStorage.removeItem(key));
    sessionStorage.removeItem(KEY_CLOUD);
  },
  /* Base da nuvem de antes da última importação ou limpeza. */
  readPreviousCloud: () => localStorage.getItem(KEY_PREVIOUS_CLOUD),
  writePreviousCloud: (raw) => localStorage.setItem(KEY_PREVIOUS_CLOUD, raw),
  /* Tema e assistente deste aparelho, usados com a nuvem ligada. */
  readDevice: () => localStorage.getItem(KEY_DEVICE),
  writeDevice: (raw) => localStorage.setItem(KEY_DEVICE, raw),
  /* Dia do último JSON exportado, para o lembrete. */
  readBackupDay: () => localStorage.getItem(KEY_BACKUP),
  writeBackupDay: (day) => localStorage.setItem(KEY_BACKUP, day),
  /* Avisa quando outra aba grava a base. */
  watch(callback) {
    window.addEventListener("storage", (e) => {
      if (e.key === KEY) callback();
    });
  },
};
