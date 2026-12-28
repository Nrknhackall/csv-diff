import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { diffCsv } from '../src/cli.mjs';

test('reports added, removed and changed keyed rows', () => {
  const before = 'id,name\n1,A\n2,B';
  const after = 'id,name\n2,C\n3,D';

  assert.deepEqual(diffCsv(before, after, 'id'), {
    added: ['3'],
    removed: ['1'],
    changed: ['2'],
  });
});

test('preserves spaces in fields and keys while accepting a UTF-8 BOM', () => {
  assert.deepEqual(diffCsv('id,name\n1, Acme \n', 'id,name\n1,Acme\n', 'id'), {
    added: [],
    removed: [],
    changed: ['1'],
  });
  assert.deepEqual(diffCsv('id,name\n 1,Acme\n', 'id,name\n1,Acme\n', 'id'), {
    added: ['1'],
    removed: [' 1'],
    changed: [],
  });
  assert.deepEqual(diffCsv('\uFEFFid,name\n1,A\n', 'id,name\n1,A\n', 'id'), {
    added: [],
    removed: [],
    changed: [],
  });
});

test('rejects duplicate keys in either CSV instead of overwriting a row', () => {
  assert.throws(
    () => diffCsv('id,name\n1,A\n1,B', 'id,name\n1,A', 'id'),
    /before CSV row 3 has a duplicate key: 1/,
  );
  assert.throws(
    () => diffCsv('id,name\n1,A', 'id,name\n1,A\n1,B', 'id'),
    /after CSV row 3 has a duplicate key: 1/,
  );
});

test('rejects empty or missing row keys', () => {
  assert.throws(() => diffCsv('id,name\n,A', 'id,name\n1,A', 'id'), /before CSV row 2 has an empty key: id/);
  assert.throws(() => diffCsv('id,name\n1', 'id,name\n1,A', 'name'), /before CSV row 2 has an empty key: name/);
});

test('rejects missing or duplicate key columns', () => {
  assert.throws(() => diffCsv('id,name\n1,A', 'id,name\n1,A', 'customer_id'), /missing key: customer_id/);
  assert.throws(() => diffCsv('id,id,name\n1,1,A', 'id,id,name\n1,1,A', 'id'), /duplicate key column: id/);
});

test('rejects empty inputs and mismatched headers', () => {
  assert.throws(() => diffCsv('', 'id,name\n1,A', 'id'), /before CSV is missing a header row/);
  assert.throws(() => diffCsv('id,name\n1,A', '', 'id'), /after CSV is missing a header row/);
  assert.throws(() => diffCsv('id,name\n1,A', 'id,full_name\n1,A', 'id'), /CSV headers do not match/);
});

test('runs the CLI when its script and input paths contain spaces', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'csv diff '));
  const cliPath = join(directory, 'csv diff cli.mjs');
  const beforePath = join(directory, 'before file.csv');
  const afterPath = join(directory, 'after file.csv');

  try {
    await copyFile(fileURLToPath(new URL('../src/cli.mjs', import.meta.url)), cliPath);
    await writeFile(beforePath, 'id,name\n1,A\n');
    await writeFile(afterPath, 'id,name\n1,B\n');

    const result = spawnSync(process.execPath, [cliPath, beforePath, afterPath, 'id'], { encoding: 'utf8' });

    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), { added: [], removed: [], changed: ['1'] });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
