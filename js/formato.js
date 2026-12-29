"use strict";
/* Formatos e contas simples: dinheiro em centavos, datas, meses e textos seguros. */

const id = () =>
  crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);

const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

const money = (c) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format((c || 0) / 100);

const localDate = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const today = localDate;

const monthOf = (d) => (d || "").slice(0, 7);

const sum = (arr, fn = (x) => x.amount) => arr.reduce((n, x) => n + (fn(x) || 0), 0);

const clone = (x) => JSON.parse(JSON.stringify(x));

function cents(value) {
  if (typeof value === "number") return Math.round(value * 100);
  let s = String(value ?? "")
    .trim()
    .replace(/[R$\s]/g, "");
  // Ponto separando grupos de três dígitos é milhar: 1.250 = mil duzentos e cinquenta.
  if (/^[1-9]\d{0,2}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, "");
  if (!/^\d+([.,]\d{1,2})?$/.test(s)) throw Error("Valor inválido. Use, por exemplo, 1.250,50.");
  const n = Math.round(Number(s.replace(",", ".")) * 100);
  if (!Number.isSafeInteger(n)) throw Error("Valor fora do limite permitido.");
  return n;
}

const amtInput = (c) =>
  ((c || 0) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function validMY(s) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(s || "");
}

function validDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s || "")) return false;
  const d = new Date(s + "T12:00:00");
  return (
    !isNaN(d) &&
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` === s
  );
}

function addMonth(my, n) {
  const [y, m] = my.split("-").map(Number),
    d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthDiff(a, b) {
  const [y, m] = a.split("-").map(Number),
    [z, k] = b.split("-").map(Number);
  return (z - y) * 12 + k - m;
}

function onDay(my, day) {
  const [y, m] = my.split("-").map(Number);
  const last = new Date(y, m, 0).getDate();
  return `${my}-${String(Math.min(Math.max(1, +day), last)).padStart(2, "0")}`;
}

const dateBR = (s) => (validDate(s) ? s.split("-").reverse().join("/") : esc(s || "—"));

const monthBR = (my) => (validMY(my) ? my.split("-").reverse().join("/") : "—");

const percent = (n) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";

const labelMY = (my) => {
  if (!validMY(my)) return "—";
  const [y, m] = my.split("-");
  return new Date(+y, +m - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
};
