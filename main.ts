// Fast nested JSON -> dotted CSV flattener. Node 22 stdlib only.
// Reads the single /input/<id>.in (or $MAKEFUN_INPUT_DIR), writes /output/<id>.out (or $MAKEFUN_OUTPUT_DIR).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const list = readdirSync(inDir);
const name = list.find((f) => f.endsWith('.in')) ?? list[0];
const text = readFileSync(inDir + '/' + name, 'utf8');

// Column name -> id. A Map keeps keys like __proto__/constructor as plain data.
const colIds = new Map<string, number>();
let nCols = 0;
const rows: number[][] = []; // cell ids per row: cellIds[pos] = position in cellTexts, -1 missing
const cellPos: number[] = [];
const cells: string[] = [];
const cellStr: string[] = [];

function intern(name: string): number {
  let id = colIds.get(name);
  if (id === undefined) {
    id = nCols++;
    colIds.set(name, id);
  }
  return id;
}

function writeCell(cid: number, s: string) {
  cellPos.push(cid);
  cells.push(s);
  cellStr.push(s);
}

// Quote a plain string cell only when it holds , " LF or CR.
function csvStr(s: string): string {
  let q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c === 44 || c === 34 || c === 10 || c === 13) {
      q = true;
      break;
    }
  }
  if (!q) return s;
  return '"' + s.replaceAll('"', '""') + '"';
}

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };

// Flatten a row object into cell (column id, text) pairs; nested plain objects join keys with ".".
function flatten(obj: { [k: string]: Json }, prefix: string, rowCells: Map<number, string>) {
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    const name = prefix === '' ? k : prefix + '.' + k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      flatten(v, name, rowCells);
    } else {
      const cid = intern(name);
      if (v === null) {
        rowCells.set(cid, '');
      } else if (typeof v === 'string') {
        rowCells.set(cid, v);
      } else if (typeof v === 'number' || typeof v === 'boolean') {
        rowCells.set(cid, String(v));
      } else {
        rowCells.set(cid, JSON.stringify(v));
      }
    }
  }
}

const data = JSON.parse(text) as { [k: string]: Json }[];
for (const row of data) {
  const rc = new Map<number, string>();
  flatten(row, '', rc);
  rows.push(rc as unknown as number[]);
}

// Columns sorted with JavaScript default string order (UTF-16 code units).
const names: string[] = new Array(nCols);
for (const [name, id] of colIds) names[id] = name;
const order = names.map((_, i) => i).sort((a, b) => (names[a] < names[b] ? -1 : names[a] > names[b] ? 1 : 0));
const rank = new Int32Array(nCols);
order.forEach((cid, pos) => (rank[cid] = pos));

const out: string[] = [];
out.push(order.map((cid) => csvStr(names[cid])).join(','));
for (const rc of rows) {
  const r = rc as unknown as Map<number, string>;
  const line: string[] = new Array(nCols).fill('');
  for (const [cid, s] of r) line[rank[cid]] = csvStr(s);
  out.push(line.join(','));
}
writeFileSync(outDir + '/' + name.replace(/\.in$/, '.out'), out.join('\n') + '\n');
