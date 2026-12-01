import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reconhecerAcordes } from '../lib/acordes.js';

// Croma (Dó..Si) com as notas dadas soando
const croma = (notas, fraco = 0.05) => Array.from({ length: 12 }, (_, k) => (notas.includes(k) ? 1 : fraco));
const C = 0, D = 2, E = 4, F = 5, G = 7, GS = 8, A = 9, B = 11;

test('reconhece tríades e a dominante com sétima', () => {
  const batidas = [
    ...Array(4).fill([A, C, E]),          // Am
    ...Array(4).fill([F, A, C]),          // F
    ...Array(4).fill([E, GS, B, D]),      // E7
    ...Array(4).fill([A, C, E]),          // Am
  ];
  const baixos = [
    ...Array(4).fill(croma([A], 0)), ...Array(4).fill(croma([F], 0)),
    ...Array(4).fill(croma([E], 0)), ...Array(4).fill(croma([A], 0)),
  ];
  const r = reconhecerAcordes(batidas.map((n) => croma(n)), baixos, 'A', 'minor');
  assert.deepEqual([r[0], r[4], r[8], r[12]], ['Am', 'F', 'E7', 'Am']);
});

test('baixo invertido vira acorde com barra', () => {
  const r = reconhecerAcordes(
    Array(4).fill(croma([E, GS, B, D])),
    Array(4).fill(croma([GS], 0)),
    'A', 'minor'
  );
  assert.equal(r[0], 'E7/G#');
});

test('poucas trocas: uma batida "suja" no meio não troca o acorde', () => {
  const cromas = Array.from({ length: 9 }, () => croma([A, C, E], 0.1));
  cromas[4] = cromas[4].map((v, k) => (k === D ? 0.9 : k === F ? 0.7 : k === C ? 0.5 : v)); // notas de passagem
  const r = reconhecerAcordes(cromas, cromas.map(() => croma([A], 0)), 'A', 'minor');
  assert.ok(r.every((x) => x === 'Am'), r.join(' '));
});
