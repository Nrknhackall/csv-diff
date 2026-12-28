import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function parseCsv(input) {
  return input
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.length > 0)
    .map((line) => line.split(','));
}

function indexRows(rows, index, key, source) {
  const indexedRows = new Map();

  for (const [rowOffset, row] of rows.entries()) {
    const rowNumber = rowOffset + 2;
    const value = row[index];

    if (value === undefined || value === '') {
      throw new Error(`${source} CSV row ${rowNumber} has an empty key: ${key}`);
    }
    if (indexedRows.has(value)) {
      throw new Error(`${source} CSV row ${rowNumber} has a duplicate key: ${value}`);
    }

    indexedRows.set(value, row);
  }

  return indexedRows;
}

export function diffCsv(before, after, key) {
  const left = parseCsv(before);
  const right = parseCsv(after);
  const [header, ...oldRows] = left;
  const [, ...newRows] = right;

  if (!header || header.length === 0) {
    throw new Error('before CSV is missing a header row');
  }
  if (!right[0] || right[0].length === 0) {
    throw new Error('after CSV is missing a header row');
  }
  if (JSON.stringify(header) !== JSON.stringify(right[0])) {
    throw new Error('CSV headers do not match');
  }

  const keyColumns = header.filter((column) => column === key).length;
  if (keyColumns === 0) {
    throw new Error(`missing key: ${key}`);
  }
  if (keyColumns > 1) {
    throw new Error(`duplicate key column: ${key}`);
  }

  const index = header.indexOf(key);
  const oldMap = indexRows(oldRows, index, key, 'before');
  const newMap = indexRows(newRows, index, key, 'after');
  const added = [...newMap.keys()].filter((id) => !oldMap.has(id));
  const removed = [...oldMap.keys()].filter((id) => !newMap.has(id));
  const changed = [...newMap.keys()].filter(
    (id) => oldMap.has(id) && JSON.stringify(oldMap.get(id)) !== JSON.stringify(newMap.get(id)),
  );

  return { added, removed, changed };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [before, after, key = 'id'] = process.argv.slice(2);
  process.stdout.write(JSON.stringify(diffCsv(await readFile(before, 'utf8'), await readFile(after, 'utf8'), key), null, 2) + '\n');
}
