import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codificarWav, paraBase64, escolherTrecho } from '../lib/wav.js';

test('gera cabeçalho WAV válido', () => {
  const wav = codificarWav(new Float32Array([0, 1, -1, 0.5]), 16000);
  const v = new DataView(wav.buffer);
  assert.equal(wav.length, 44 + 8);
  assert.equal(String.fromCharCode(...wav.slice(0, 4)), 'RIFF');
  assert.equal(String.fromCharCode(...wav.slice(8, 12)), 'WAVE');
  assert.equal(v.getUint32(24, true), 16000);
  assert.equal(v.getInt16(46, true), 32767);
  assert.equal(v.getInt16(48, true), -32768);
});

test('base64 bate com o Buffer do Node, inclusive em arquivos grandes', () => {
  const bytes = new Uint8Array(100000).map((_, i) => i % 256);
  assert.equal(paraBase64(bytes), Buffer.from(bytes).toString('base64'));
});

test('escolhe o trecho do meio para arquivos longos', () => {
  assert.deepEqual(escolherTrecho(10), { inicio: 0, fim: 10 });
  assert.deepEqual(escolherTrecho(200), { inicio: 60, fim: 75 });
  assert.deepEqual(escolherTrecho(20), { inicio: 5, fim: 20 });
});
