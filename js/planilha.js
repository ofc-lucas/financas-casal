"use strict";
/* Lê arquivos .xlsx no próprio navegador, sem enviar nada. Um .xlsx é um ZIP com textos XML dentro. */

const XLSX_LIMIT = 80 * 1024 * 1024;

/* Devolve [{name, hidden, rows}]; rows[linha][coluna] começa em 0. Datas viram "aaaa-mm-dd". */
async function readWorkbook(buffer) {
  const zip = zipEntries(buffer),
    text = async (name) => (zip.has(name) ? new TextDecoder().decode(await zip.get(name)()) : "");
  const book = await text("xl/workbook.xml");
  if (!book) throw Error("Este arquivo não é uma planilha .xlsx.");
  const targets = new Map(
    tags(await text("xl/_rels/workbook.xml.rels"), "Relationship").map((x) => [
      x.attrs.Id,
      x.attrs.Target.replace(/^\/?(xl\/)?/, "xl/"),
    ]),
  );
  const strings = tags(await text("xl/sharedStrings.xml"), "si").map((x) => richText(x.inner)),
    dates = dateStyles(await text("xl/styles.xml")),
    base1904 = /<workbookPr[^>]*date1904="(1|true)"/.test(book);
  const sheets = [];
  for (const x of tags(book, "sheet"))
    sheets.push({
      name: x.attrs.name,
      hidden: !!x.attrs.state && x.attrs.state !== "visible",
      rows: sheetRows(await text(targets.get(x.attrs["r:id"]) || ""), strings, dates, base1904),
    });
  return sheets;
}

/* Índice do ZIP: nome -> função que descompacta o arquivo. */
function zipEntries(buffer) {
  const v = new DataView(buffer),
    entries = new Map();
  let end = buffer.byteLength - 22,
    total = 0;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw Error("Este arquivo não é uma planilha .xlsx. No Excel, use Salvar como → .xlsx.");
  let at = v.getUint32(end + 16, true);
  for (let n = v.getUint16(end + 10, true); n > 0; n--) {
    const method = v.getUint16(at + 10, true),
      size = v.getUint32(at + 20, true),
      nameSize = v.getUint16(at + 28, true),
      local = v.getUint32(at + 42, true),
      name = new TextDecoder().decode(new Uint8Array(buffer, at + 46, nameSize));
    total += v.getUint32(at + 24, true);
    if (total > XLSX_LIMIT) throw Error("Planilha grande demais.");
    entries.set(name, async () => {
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true),
        packed = new Uint8Array(buffer, start, size);
      if (!method) return packed;
      const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    });
    at += 46 + nameSize + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return entries;
}

const unescapeXML = (s) =>
  s.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, x) =>
    x[0] === "#"
      ? String.fromCodePoint(/^#x/i.test(x) ? parseInt(x.slice(2), 16) : +x.slice(1))
      : { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[x.toLowerCase()],
  );

/* Elementos com este nome, com ou sem prefixo; não serve para elementos dentro de outros iguais. */
function tags(xml, name) {
  const found = [],
    re = new RegExp(`<(?:\\w+:)?${name}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`, "g");
  for (const m of xml.matchAll(re)) {
    const attrs = {};
    for (const a of (m[1] || "").matchAll(/([\w:]+)="([^"]*)"/g)) attrs[a[1]] = unescapeXML(a[2]);
    found.push({ attrs, inner: m[2] || "" });
  }
  return found;
}

const richText = (xml) =>
  tags(xml.replace(/<rPh[\s\S]*?<\/rPh>/g, ""), "t")
    .map((x) => unescapeXML(x.inner))
    .join("");

/* Quais estilos de célula mostram data. No Excel, data é um número com formato de data. */
function dateStyles(xml) {
  const custom = new Map(tags(xml, "numFmt").map((x) => [x.attrs.numFmtId, x.attrs.formatCode])),
    xfs = tags(tags(xml, "cellXfs")[0]?.inner || "", "xf");
  return xfs.map((x) => {
    const n = +x.attrs.numFmtId,
      format = (custom.get(x.attrs.numFmtId) || "").replace(/\[[^\]]*\]|"[^"]*"|\\./g, "");
    return (n >= 14 && n <= 17) || n === 22 || /[dy]/i.test(format) || /mmm/i.test(format);
  });
}

function excelDate(n, base1904 = false) {
  const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(n + (base1904 ? 1462 : 0)) * 86400000);
  return d.toISOString().slice(0, 10);
}

function columnIndex(ref) {
  let n = 0;
  for (const c of ref.replace(/\d+$/, "")) n = n * 26 + c.charCodeAt(0) - 64;
  return n - 1;
}

function sheetRows(xml, strings, dates, base1904) {
  const rows = [];
  for (const c of tags(tags(xml, "sheetData")[0]?.inner || "", "c")) {
    const ref = c.attrs.r || "",
      y = +ref.replace(/^\D+/, "") - 1,
      raw = c.inner.match(/<(?:\w+:)?v[^>]*>([\s\S]*?)<\//)?.[1];
    let value = null;
    if (c.attrs.t === "inlineStr") value = richText(c.inner);
    else if (raw === undefined || c.attrs.t === "e") continue;
    else if (c.attrs.t === "s") value = strings[+raw] ?? "";
    else if (c.attrs.t === "str") value = unescapeXML(raw);
    else if (c.attrs.t === "d") value = raw.slice(0, 10);
    else if (c.attrs.t === "b") value = raw === "1" ? "Sim" : "Não";
    else {
      value = Number(raw);
      if (value > 0 && value < 2958466 && dates[+c.attrs.s || 0]) value = excelDate(value, base1904);
    }
    if (typeof value === "string") value = value.trim();
    if (value === "" || value === null || y < 0) continue;
    (rows[y] ||= [])[columnIndex(ref)] = value;
  }
  return Array.from(rows, (r) => r || []);
}
