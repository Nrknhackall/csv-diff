import test from 'node:test'; import assert from 'node:assert/strict'; import { diffCsv } from '../src/cli.mjs';
test('reports added, removed and changed keyed rows', () => { const before = 'id,name\n1,A\n2,B'; const after = 'id,name\n2,C\n3,D'; assert.deepEqual(diffCsv(before, after, 'id'), { added: ['3'], removed: ['1'], changed: ['2'] }); });
