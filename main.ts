// Flatten a JSON array of objects into a sorted dotted-column CSV table.
// Node 22 standard library only. Reads <id>.in from the input directory and writes <id>.out.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const entries = readdirSync(inDir);
let fileName = entries[0];
for (let i = 0; i < entries.length; i++) {
  if (entries[i].endsWith('.in')) {
    fileName = entries[i];
    break;
  }
}
const source = readFileSync(inDir + '/' + fileName, 'utf8');
const rows = JSON.parse(source);

// Quote only when a field holds a comma, double quote, LF or CR.
const CSV_RE = /[",\r\n]/;
function csv(s) {
  if (!CSV_RE.test(s)) return s;
  return '"' + s.replaceAll('"', '""') + '"';
}

// Column names map to insertion ids in a prototype-free dictionary, so keys
// such as __proto__, constructor and toString are ordinary data.
const colId = Object.create(null);
const colNames = [];

// Cells are stored as one flat [columnId, rawText, ...] stream. Row r owns
// cells[starts[r] .. starts[r+1]). Empty cells are omitted because missing
// and empty both write nothing between commas.
const cells = [];
const starts = new Int32Array(rows.length + 1);

function flatten(obj, prefix) {
  for (const key in obj) {
    const value = obj[key];
    const name = prefix === '' ? key : prefix + '.' + key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      flatten(value, name);
    } else {
      let id = colId[name];
      if (id === undefined) {
        id = colNames.length;
        colId[name] = id;
        colNames.push(name);
      }
      if (value === null) continue;
      let text;
      const type = typeof value;
      if (type === 'string') text = value;
      else if (type === 'number') text = '' + value;
      else if (type === 'boolean') text = value ? 'true' : 'false';
      else text = JSON.stringify(value);
      if (text !== '') cells.push(id, text);
    }
  }
}
for (let r = 0; r < rows.length; r++) {
  starts[r] = cells.length;
  flatten(rows[r], '');
}
starts[rows.length] = cells.length;

// Default Array#sort is the required UTF-16 code-unit order.
colNames.sort();
const nCols = colNames.length;
const rank = new Int32Array(nCols);
for (let i = 0; i < nCols; i++) rank[colId[colNames[i]]] = i;
for (let i = 0; i < nCols; i++) colNames[i] = csv(colNames[i]);
const out = new Array(rows.length + 1);
out[0] = colNames.join(',');

for (let r = 0; r < rows.length; r++) {
  const start = starts[r];
  const end = starts[r + 1];
  const cellCount = (end - start) >> 1;
  let line;
  if (cellCount === 0) {
    line = nCols > 1 ? ','.repeat(nCols - 1) : '';
  } else if (cellCount * cellCount >= nCols) {
    const fields = new Array(nCols);
    for (let i = start; i < end; i += 2) {
      fields[rank[cells[i]]] = csv(cells[i + 1]);
    }
    line = fields.join(',');
  } else {
    for (let i = start + 2; i < end; i += 2) {
      const id = cells[i];
      const text = cells[i + 1];
      const pos = rank[id];
      let j = i - 2;
      while (j >= start && rank[cells[j]] > pos) {
        cells[j + 2] = cells[j];
        cells[j + 3] = cells[j + 1];
        j -= 2;
      }
      cells[j + 2] = id;
      cells[j + 3] = text;
    }
    line = '';
    let last = -1;
    let first = true;
    for (let i = start; i < end; i += 2) {
      const pos = rank[cells[i]];
      const commas = first ? pos : pos - last;
      if (commas === 1) line += ',';
      else if (commas > 1) line += ','.repeat(commas);
      line += csv(cells[i + 1]);
      last = pos;
      first = false;
    }
    const tail = nCols - 1 - last;
    if (tail === 1) line += ',';
    else if (tail > 1) line += ','.repeat(tail);
  }
  out[r + 1] = line;
}

writeFileSync(outDir + '/' + fileName.replace(/\.in$/, '.out'), out.join('\n') + '\n');
