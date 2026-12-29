"use strict";
/* Avatares: um emoji e uma cor para cada pessoa. Sem emoji escolhido, mostra a inicial do nome. */

const AVATARS = [
  ["👩", "mulher"],
  ["👨", "homem"],
  ["🧑", "pessoa"],
  ["👧", "menina"],
  ["👦", "menino"],
  ["👵", "senhora"],
  ["👴", "senhor"],
  ["🧔", "pessoa de barba"],
  ["👩‍🦱", "mulher de cabelo cacheado"],
  ["👨‍🦱", "homem de cabelo cacheado"],
  ["👸", "princesa"],
  ["🤴", "príncipe"],
  ["🦸", "super-herói"],
  ["🧙", "mago"],
  ["🤓", "rosto de óculos"],
  ["😎", "rosto de óculos escuros"],
  ["🥰", "rosto apaixonado"],
  ["🤠", "caubói"],
  ["🐶", "cachorro"],
  ["🐱", "gato"],
  ["🦊", "raposa"],
  ["🐼", "panda"],
  ["🦁", "leão"],
  ["🦄", "unicórnio"],
  ["🦉", "coruja"],
  ["🐢", "tartaruga"],
  ["🌻", "girassol"],
  ["🌵", "cacto"],
  ["🚀", "foguete"],
  ["⚽", "bola"],
  ["🎸", "guitarra"],
  ["☕", "café"],
];

const AVATAR_COLORS = [
  ["indigo", "azul"],
  ["pink", "rosa"],
  ["green", "verde"],
  ["amber", "amarelo"],
  ["red", "vermelho"],
  ["cyan", "ciano"],
  ["purple", "roxo"],
  ["gray", "cinza"],
];

const avatarColor = (color) => (AVATAR_COLORS.some(([c]) => c === color) ? color : "indigo");

/* Círculo decorativo; o nome sempre aparece ao lado. */
function avatar(p) {
  return `<span class="avatar avatar-${avatarColor(p?.color)}" aria-hidden="true">${esc(p?.avatar || (p?.name || "?").trim().charAt(0).toUpperCase())}</span>`;
}

const who = (p, name = p?.name || "Terceiro") => `<span class="who">${avatar(p)}<span>${esc(name)}</span></span>`;

/* Campos de nome e avatar, usados para vocês e para quem deve a vocês. */
function avatarFields(p) {
  const listed = AVATARS.some(([emoji]) => emoji === p.avatar);
  const radio = (name, value, label, checked, content) =>
    `<label class="pick"><input type="radio" name="${name}" value="${value}" aria-label="${esc(label)}" ${checked ? "checked" : ""}>${content}</label>`;
  return `<div class="avatar-top"><div id="avatarPreview">${avatar(p)}</div>${field("name", "Nome", p.name, "text", "required")}</div>
  <fieldset class="picker"><legend>Escolha um avatar</legend>${radio("avatar", "", "Inicial do nome", !p.avatar, `<span aria-hidden="true">Aa</span>`)}${AVATARS.map(([emoji, label]) => radio("avatar", emoji, label, emoji === p.avatar, `<span aria-hidden="true">${emoji}</span>`)).join("")}</fieldset>
  ${field("otherAvatar", "Ou use outro emoji", listed ? "" : p.avatar || "", "text", 'placeholder="No Windows: tecla Windows + ponto"')}
  <fieldset class="picker"><legend>Cor do avatar</legend>${AVATAR_COLORS.map(([color, label]) => radio("color", color, label, color === avatarColor(p.color), `<span class="avatar avatar-${color}" aria-hidden="true"></span>`)).join("")}</fieldset>`;
}

/* Lê os campos de avatarFields. */
function readAvatar(f) {
  const name = f.name.trim(),
    other = (f.otherAvatar || "").trim();
  if (!name) throw Error("Informe o nome.");
  if (other && !cleanAvatar(other)) throw Error("Em “outro emoji”, use um emoji, como 🐙.");
  return { name, avatar: cleanAvatar(other || f.avatar), color: avatarColor(f.color) };
}

/* Mostra o avatar enquanto a pessoa escolhe. */
function bindAvatarPreview() {
  const form = $("#modalForm");
  form.addEventListener("input", (e) => {
    if (e.target.name === "avatar") $("#otherAvatar").value = "";
    const f = Object.fromEntries(new FormData(form));
    $("#avatarPreview").innerHTML = avatar({
      name: f.name,
      avatar: cleanAvatar(f.otherAvatar || f.avatar),
      color: f.color,
    });
  });
}
