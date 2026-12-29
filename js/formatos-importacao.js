"use strict";
/* Reconhece as planilhas aceitas e transforma cada uma na mesma lista de linhas. Não mexe na tela nem nos dados.
   Linha: {kind, amount, my, day, description, n, total, card, who, sheet, warn}.
   Conferência (checks): total escrito na planilha comparado com o que foi lido. */

const MONTH_NAMES = [
  "JANEIRO",
  "FEVEREIRO",
  "MARCO",
  "ABRIL",
  "MAIO",
  "JUNHO",
  "JULHO",
  "AGOSTO",
  "SETEMBRO",
  "OUTUBRO",
  "NOVEMBRO",
  "DEZEMBRO",
];

/* Maiúsculas, sem acento e sem espaços repetidos: "Março " vira "MARCO". */
const plain = (v) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();

/* "MARÇO- 2023", "OUTUBRO26" ou "JANEIRO_2026" -> "aaaa-mm"; vazio se não for só um mês. */
function monthTitle(text) {
  const m = /^([A-Z]+)[ _\-/]*(\d{4}|\d{2})$/.exec(plain(text)),
    j = m ? MONTH_NAMES.indexOf(m[1]) : -1;
  return j < 0 ? "" : `${m[2].length === 2 ? "20" + m[2] : m[2]}-${String(j + 1).padStart(2, "0")}`;
}

/* "03/10" -> [3, 10]. O Excel às vezes transforma 6/12 na data 06/12: desfaz isso. */
function installmentOf(value) {
  const text = String(value ?? "").trim(),
    d = /^\d{4}-(\d{2})-(\d{2})$/.exec(text),
    m = d ? [0, d[2], d[1]] : /^(\d{1,3})\s*(?:\/|de)\s*(\d{1,3})$/i.exec(text);
  return m && +m[1] >= 1 && +m[2] >= +m[1] && +m[2] <= 120 ? [+m[1], +m[2]] : null;
}

/* Tira a parcela do fim da descrição: "Carro - 37/48" -> ["Carro", 37, 48]. */
function splitInstallment(text) {
  const m = /^(.*?)[\s_-]*(\d{1,3}\/\d{1,3})$/.exec(text),
    x = m && m[1].trim() ? installmentOf(m[2]) : null;
  return x ? [m[1].trim(), ...x] : [text, 0, 0];
}

/* Deixa legíveis os textos copiados do extrato do banco. */
function tidyDescription(text) {
  return String(text ?? "")
    .replace(/\s+/g, " ")
    .replace(/^(Pix ?Recebido|Transfe\w* ?Pix(?=Rem)) ?(Rem|De)?:? */i, "Pix recebido de ")
    .replace(/^(Pix ?Enviado|Transfe\w* ?Pix(?=Des)) ?(Des|De)?:? */i, "Pix enviado para ")
    .replace(/^Pix ?Qrcode ?(Din|Est) ?(Des|Data)?:? */i, "Pix para ")
    .replace(/^(Comprar? ?(Cart[aã]?o?)? ?|Cart[aã]o ?)?(Visa ?Electron|Visa|Elo) */i, "Débito: ")
    .trim()
    .slice(0, 160);
}

const toCents = (v) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 100) : 0);

/* Descobre o formato e devolve {format, label, rows, checks, skipped}. */
function parseWorkbook(sheets) {
  const model = sheets.find((x) => modelHeader(x.rows) >= 0);
  if (model) return parseModel(model);
  const found = { rows: [], checks: [], skipped: [], cards: {}, openings: {}, endings: {}, plans: {}, summaries: [] };
  let byTab = 0,
    sideBySide = 0;
  sheets.forEach((sheet) => {
    if (monthTitle(sheet.name) && parseMonthTab(sheet, found)) byTab++;
    else if (parseSideBySide(sheet, found)) sideBySide++;
    else if (sheet.rows.length) found.skipped.push(sheet.name);
  });
  if (!byTab && !sideBySide)
    throw Error("Não reconheci esta planilha. Use o modelo ou uma das planilhas de vocês, sem mudar os títulos.");
  addSalaries(found);
  return {
    ...found,
    format: byTab ? "tabs" : "side",
    label: byTab ? "Cartões e despesas, uma aba por mês" : "Contas do mês, com os meses lado a lado",
  };
}

/* ---- Uma aba por mês: cartões à esquerda, despesas diversas à direita ---- */

function parseMonthTab(sheet, out) {
  const my = monthTitle(sheet.name),
    { rows } = sheet,
    before = out.rows.length;
  const cardTotal = readCardBlocks(rows, my, sheet.name, out),
    other = readOtherExpenses(rows, my, sheet.name, out);
  if (cardTotal) out.checks.push({ my, sheet: sheet.name, part: "Cartões", ...cardTotal });
  if (other) out.checks.push({ my, sheet: sheet.name, part: "Despesas diversas", ...other });
  const summary = readSummary(rows);
  if (summary)
    out.summaries.push({
      my,
      sheet: sheet.name,
      lines: sum(out.rows.slice(before), (r) => (r.extra ? 0 : r.kind === "income" ? r.amount : -r.amount)),
      ...summary,
    });
  return out.rows.length > before;
}

/* Quadro à direita: "SALDO CONTA" e "FALTA/SOBRA" nas abas antigas; "MÊS ANTERIOR + SALARIO" e "SALDO CONTA" nas novas.
   available é o saldo anterior com o salário já somado; end é o que sobrou no mês. */
function readSummary(rows) {
  const found = {};
  rows.slice(0, 15).forEach((r) =>
    r.forEach((v, c) => {
      const key = c > 7 && /^(MES ANTERIOR|SALDO CONTA|FALTA\/SOBRA)/.exec(plain(v))?.[1],
        value = key && r.slice(c + 1).find((x) => typeof x === "number");
      if (typeof value === "number") found[key] ??= toCents(value);
    }),
  );
  const old = found["FALTA/SOBRA"] !== undefined,
    available = old ? found["SALDO CONTA"] : found["MES ANTERIOR"],
    end = old ? found["FALTA/SOBRA"] : found["SALDO CONTA"];
  return available === undefined || end === undefined ? null : { available, end };
}

/* O salário só existe dentro da fórmula do quadro: é o saldo com salário menos o que sobrou no mês anterior. */
function addSalaries(out) {
  const ends = new Map(out.summaries.map((x) => [x.my, x.end]));
  out.summaries.forEach((x) => {
    const before = ends.get(addMonth(x.my, -1)),
      salary = before === undefined ? 0 : x.available - before;
    out.openings[x.my] = before ?? x.available;
    out.endings[x.my] = x.end;
    if (salary)
      out.rows.push({
        kind: salary > 0 ? "income" : "expense",
        amount: Math.abs(salary),
        my: x.my,
        day: 1,
        description: salary > 0 ? "Salário e outras entradas" : "Ajuste de saldo da planilha",
        n: 0,
        total: 0,
        card: "",
        who: "",
        sheet: x.sheet,
        warn: "",
      });
    out.checks.push({ my: x.my, sheet: x.sheet, part: "Saldo do mês", got: x.available + x.lines, expected: x.end });
  });
}

function readCardBlocks(rows, my, sheetName, out) {
  let block = null,
    closed = false,
    expected = null,
    got = 0;
  const main = [];
  const finish = () => {
    if (!block) return;
    // Há meses em que as compras foram digitadas com sinal positivo.
    const flip = sum(block.lines, (x) => x.value) > 0 ? -1 : 1;
    block.lines.forEach((x) => {
      const value = x.value * flip;
      if (block.owner) {
        // Bloco repetido com o que é de outra pessoa: só marca de quem é a compra.
        const same = main.find(
          (r) => !r.who && plain(r.description) === plain(x.name) && Math.abs(r.amount - Math.abs(value)) <= 10,
        );
        if (same && block.owner !== "?") same.who = block.owner;
        return;
      }
      if (!closed) got += value;
      const row = {
        kind: value < 0 ? "expense" : "income",
        amount: Math.abs(value),
        my,
        day: block.day,
        description: tidyDescription(x.name),
        n: x.part?.[0] || 0,
        total: x.part?.[1] || 0,
        card: block.card,
        who: x.who,
        sheet: sheetName,
        warn: value > 0 ? "refund" : "",
        // Cartão anotado depois do total: é compra de verdade, mas a planilha não soma no saldo.
        ...(closed ? { extra: true } : {}),
      };
      out.rows.push(row);
      if (!closed) main.push(row);
    });
    block = null;
  };
  rows.forEach((r) => {
    const name = String(r[0] ?? "").trim(),
      text = plain(name),
      head = /^(.+?) (\d{2})\/\d{2}\/\d{4}\b(.*)$/.exec(text);
    if (head && r[2] === undefined) {
      finish();
      const card = name.slice(0, head[1].length).trim();
      block = {
        card,
        day: +head[2],
        lines: [],
        // Depois do total, um cartão já lido é a lista repetida de outra pessoa.
        owner: head[3].trim() || (closed && main.some((x) => x.card === card)) ? titleCase(head[3].trim()) || "?" : "",
      };
      return;
    }
    if (/^TOTAL( |:|$)/.test(text) && !closed && toCents(r[2])) {
      finish();
      expected = toCents(r[2]);
      closed = true;
      return;
    }
    if (/^(SUB)?TOTAL( |:|$)/.test(text)) {
      finish();
      return;
    }
    const value = toCents(r[2]);
    if (!block || !value || !name || text === "LOJA") return;
    block.lines.push({ name, value, part: installmentOf(r[1]), who: ownerName(r[3]) });
  });
  finish();
  return expected === null ? null : { got: Math.abs(got), expected: Math.abs(expected) };
}

const titleCase = (s) => s.toLocaleLowerCase("pt-BR").replace(/(^|[ /])\p{L}/gu, (c) => c.toLocaleUpperCase("pt-BR"));

/* Nome escrito ao lado da compra. Valores, "ok" e observações longas não são nomes. */
function ownerName(value) {
  if (typeof value !== "string") return "";
  const text = value
    .replace(/^ok\b/i, "")
    .replace(/\bpg\b.*$/i, "")
    .replace(/\?/g, "")
    .trim();
  return /^[\p{L} ]{3,20}$/u.test(text) && !/\b(n[aã]o|dividir|meu|cada|unid|cobrar)\b/i.test(text)
    ? titleCase(text)
    : "";
}

function readOtherExpenses(rows, my, sheetName, out) {
  const top = rows.findIndex((r) => r.some((v) => plain(v) === "EMPRESA"));
  if (top < 0) return null;
  const find = (title) => rows[top].findIndex((v) => plain(v) === title),
    name = find("EMPRESA"),
    dayAt = find("DIA"),
    partAt = find("PARCELA"),
    valueAt = find("VALOR");
  if (valueAt < 0) return null;
  const lines = [];
  let expected = null;
  for (const r of rows.slice(top + 1)) {
    const text = String(r[name] ?? "").trim(),
      value = toCents(r[valueAt]);
    if (/^TOTAL( |:|$)/.test(plain(text))) {
      expected = value;
      break;
    }
    if (text && value) lines.push({ text, value, r });
  }
  // Nas abas de 2020 e 2021 a despesa era positiva. As linhas de tipo conhecido mostram qual é o sinal usado.
  const votes = sum(lines, ({ text, value, r }) => {
    const spending = /^(FIXO|VARIAVEL|DEBITO)$/.test(plain(r[partAt])) || /^(VIVO|SAUDE) /.test(plain(text) + " "),
      earning = /^RENDIMENTO/.test(plain(text));
    return (spending ? 1 : earning ? -1 : 0) * Math.sign(value);
  });
  const flip = votes > 0;
  lines.forEach(({ text, value, r }) => {
    if (flip) value = -value;
    const written = / (\d{2})\/(\d{2})(?: |$)/.exec(text),
      day = written && +written[2] === +my.slice(5) ? +written[1] : r[dayAt] > 0 && r[dayAt] <= 31 ? +r[dayAt] : 1,
      part = installmentOf(r[partAt]) || installmentOf(/Parc 0*(\d+\/0*\d+)/i.exec(text)?.[1]);
    out.rows.push({
      kind: value < 0 ? "expense" : "income",
      amount: Math.abs(value),
      my,
      day,
      description: tidyDescription(text),
      n: part?.[0] || 0,
      total: part?.[1] || 0,
      card: "",
      who: "",
      sheet: sheetName,
      warn: value > 0 && /EMPR[EÉ]?S?T/i.test(text) ? "loan" : "",
    });
  });
  return expected === null ? null : { got: sum(lines, (x) => x.value), expected: expected };
}

/* ---- Meses lado a lado: receitas no alto, dívidas fixas e cartão embaixo ---- */

function parseSideBySide(sheet, out) {
  const { rows } = sheet,
    top = rows.findIndex((r) => r.filter((v) => monthTitle(v)).length >= 2);
  if (top < 0) return false;
  const width = Math.max(...rows.map((r) => r.length)),
    starts = [...rows[top].keys()].filter((c) => monthTitle(rows[top][c]));
  starts.forEach((c, j) => {
    const next = starts[j + 1] ?? width,
      my = monthTitle(rows[top][c]);
    // Com "Previsto" e "Realizado", vale o último: o realizado.
    const numbers = [];
    for (let x = c + 1; x < next; x++) if (typeof rows[top][x] === "number") numbers.push(x);
    if (!numbers.length) return;
    const valueAt = numbers.at(-1),
      plannedAt = numbers.length > 1 ? numbers[0] : -1;
    if (plannedAt > 0) out.plans[my] = toCents(rows[top][plannedAt]);
    readMonthColumn(rows, top, c, valueAt, plannedAt, my, sheet.name, out);
  });
  return true;
}

function readMonthColumn(rows, top, c, valueAt, plannedAt, my, sheetName, out) {
  const add = (kind, name, value, day, card = "", part = null, planned = null) => {
    const [text, n, total] = splitInstallment(name);
    out.rows.push({
      kind: value < 0 ? (kind === "expense" ? "income" : "expense") : kind,
      amount: Math.abs(value),
      my,
      day,
      description: tidyDescription(text),
      n: part?.[0] || n,
      total: part?.[1] || total,
      card,
      who: "",
      sheet: sheetName,
      warn: "",
      ...(planned === null ? {} : { planned: Math.max(0, planned) }),
    });
  };
  const cell = (r, x) => String(r[x] ?? "").trim();
  if (/RECEBER/.test(plain(sheetName))) {
    for (const r of rows.slice(top + 1))
      if (cell(r, c) && toCents(r[valueAt])) add("income", cell(r, c), toCents(r[valueAt]), validDay(r[c + 1]));
    return;
  }
  for (const r of rows.slice(0, top)) {
    const name = cell(r, c),
      value = toCents(r[valueAt]);
    // O saldo que veio do mês anterior não é receita. Fica guardado para servir de saldo de partida.
    if (/^SALDO EM CONTA/.test(plain(name))) out.openings[my] = value;
    else if (/^RECEITA FINAL/.test(plain(name))) out.endings[my] = value;
    else if (name && value && !/^(RECEITA (ATUAL|FINAL))/.test(plain(name)))
      add("income", name, value, +/(\d{1,2})[ªº°]? ?DIA|DIA (\d{1,2})/i.exec(name)?.slice(1).find(Boolean) || 1);
  }
  let inCard = false,
    day = 1,
    got = 0;
  for (const r of rows.slice(top + 1)) {
    const name = cell(r, c),
      text = plain(name),
      value = toCents(r[valueAt]);
    if (text === "CARTAO") {
      const note = cell(r, c + 1),
        due = /Venc\w*:?(?: dia)? *(\d+)/i.exec(note),
        close = /Fecha\w*:?(?: dia)? *(\d+)/i.exec(note);
      inCard = true;
      day = +due?.[1] || 1;
      out.cards["Cartão"] = {
        closeDay: +close?.[1] || out.cards["Cartão"]?.closeDay || 0,
        dueDay: +due?.[1] || out.cards["Cartão"]?.dueDay || 0,
      };
      continue;
    }
    if (/^TOTAL CART/.test(text)) break;
    if (text === "-" || !value) continue;
    got += value;
    const planned = plannedAt > 0 ? toCents(r[plannedAt]) : null;
    if (inCard) {
      let part = null;
      for (let x = c + 1; x < valueAt; x++) part ||= installmentOf(r[x]);
      add("expense", name || "Sem descrição", value, day, "Cartão", part, planned);
    } else add("expense", name || "Sem descrição", value, validDay(r[c + 1]), "", null, planned);
  }
  out.checks.push({ my, sheet: sheetName, part: "Total do mês", got, expected: toCents(rows[top][valueAt]) });
}

const validDay = (v) => (Number.isInteger(+v) && +v >= 1 && +v <= 31 ? +v : 1);

/* ---- Modelo de preenchimento: uma linha por lançamento ---- */

const MODEL_COLUMNS = {
  date: "DATA",
  description: "DESCRICAO",
  amount: "VALOR",
  kind: "TIPO",
  settled: "SITUACAO",
  due: "VENCIMENTO",
  card: "CARTAO",
  account: "CONTA",
  part: "PARCELA",
  cat: "CATEGORIA",
  person: "QUEM",
  who: "OUTRAS PESSOAS",
  split: "DIVISAO",
};

const modelHeader = (rows) =>
  rows
    .slice(0, 15)
    .findIndex((r) => ["DATA", "DESCRICAO", "VALOR", "SITUACAO"].every((t) => r.some((v) => plain(v).startsWith(t))));

/* Data do Excel ou digitada como dd/mm/aaaa. */
function sheetDate(value) {
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(String(value ?? "")),
    date = m
      ? `${m[3].length === 2 ? "20" + m[3] : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`
      : typeof value === "number" && value > 20000 && value < 80000
        ? excelDate(value)
        : String(value ?? "");
  return validDate(date) ? date : "";
}

function parseModel(sheet) {
  const top = modelHeader(sheet.rows),
    at = {},
    rows = [],
    errors = [];
  Object.entries(MODEL_COLUMNS).forEach(([key, title]) => {
    at[key] = sheet.rows[top].findIndex((v) => plain(v).startsWith(title));
  });
  sheet.rows.slice(top + 1).forEach((r, j) => {
    const get = (key) => String(r[at[key]] ?? "").trim(),
      line = top + j + 2;
    if (!Object.keys(at).some((key) => get(key))) return;
    try {
      const date = sheetDate(r[at.date]),
        due = get("due") ? sheetDate(r[at.due]) : "",
        amount = cents(r[at.amount] ?? ""),
        part = get("part") ? installmentOf(get("part")) : [0, 0],
        kind = plain(get("kind")),
        settled = plain(get("settled")),
        who = get("who");
      if (!date) throw Error("data vazia ou inválida");
      if (!get("description")) throw Error("falta a descrição");
      if (!(amount > 0)) throw Error("o valor deve ser maior que zero, sem sinal de menos");
      if (get("due") && !due) throw Error("vencimento inválido");
      if (!part) throw Error("parcela deve ser como 3/10");
      if (kind && !/^(DESPESA|RECEITA)$/.test(kind)) throw Error("o tipo deve ser Despesa ou Receita");
      if (settled && !/^(JA PAGO|PAGO|JA RECEBIDO|RECEBIDO|A PAGAR|A RECEBER)$/.test(settled))
        throw Error("a situação deve ser Já pago ou A pagar");
      if (kind === "RECEITA" && (get("card") || who)) throw Error("receita não tem cartão nem outras pessoas");
      rows.push({
        kind: kind === "RECEITA" ? "income" : "expense",
        amount,
        date,
        due,
        my: "",
        day: +date.slice(8),
        description: get("description").slice(0, 160),
        n: part[0],
        total: part[1],
        card: get("card"),
        account: get("account"),
        cat: get("cat"),
        person: get("person"),
        who,
        split: /^IGUAL/.test(plain(get("split"))) ? "equal" : "all",
        settled: settled ? !settled.startsWith("A ") : null,
        sheet: "Linha " + line,
        warn: "",
      });
    } catch (e) {
      errors.push(`Linha ${line}: ${e.message}`);
    }
  });
  return {
    format: "model",
    label: "Modelo de importação",
    rows,
    checks: [],
    skipped: [],
    cards: {},
    openings: {},
    endings: {},
    plans: {},
    errors,
  };
}
