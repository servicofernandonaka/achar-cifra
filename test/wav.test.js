import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codificarWav, paraBase64, escolherTrecho, normalizarVolume } from '../lib/wav.js';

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

test('normaliza volume baixo e escolhe outra posição', () => {
  const r = normalizarVolume(new Float32Array([0.01, -0.05, 0.02]));
  assert.ok(Math.abs(r[1] + 0.9) < 1e-6 && Math.abs(r[0] - 0.18) < 1e-6);
  assert.deepEqual(Array.from(normalizarVolume(new Float32Array([0, 0]))), [0, 0]);
  assert.deepEqual(escolherTrecho(200, 12, 0.6), { inicio: 120, fim: 132 });
});

import { energiaPorSegundo, trechosMaisAltos, LIMITE_SILENCIO } from '../lib/wav.js';

test('acha os trechos com som numa gravação que ficou muda no meio', () => {
  // 60s: som nos primeiros 20s, silêncio de 20s a 50s (tela apagou), som de novo nos últimos 10s
  const taxa = 100;
  const a = new Float32Array(60 * taxa).map((_, i) => {
    const s = i / taxa;
    return s < 20 || s >= 50 ? Math.sin(i) * 0.3 : 0;
  });
  const e = energiaPorSegundo(a, taxa);
  assert.equal(e.length, 60);
  const t = trechosMaisAltos(e, 12, 2);
  assert.equal(t.length, 2);
  assert.ok(t[0].inicio <= 8, JSON.stringify(t));          // começo, onde há som
  assert.ok(t.every((x) => x.energia > LIMITE_SILENCIO));
  // a posição fixa antiga (30% = 18s) cairia quase toda no silêncio:
  const fixo = e.slice(18, 30).reduce((s, x) => s + x, 0) / 12;
  assert.ok(fixo < t[1].energia);
});

test('gravação toda em silêncio é detectada; gravação curta usa tudo', () => {
  const muda = trechosMaisAltos(new Array(90).fill(0.0005), 12, 2);
  assert.ok(muda[0].energia < LIMITE_SILENCIO);
  assert.deepEqual(trechosMaisAltos([0.1, 0.2, 0.1], 12, 2).map((x) => [x.inicio, x.fim]), [[0, 3]]);
});
