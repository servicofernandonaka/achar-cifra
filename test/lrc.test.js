import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerLrc, escolherLetra } from '../lib/lrc.js';

test('lê LRC, ignora linhas vazias e usa pausa como fim do verso', () => {
  const lrc = '[ti:Teste]\n[00:10.50] Primeiro verso aqui\n[00:14.00] Segundo verso\n[00:16.00]\n[00:40.00] Depois do solo';
  const l = lerLrc(lrc);
  assert.equal(l.length, 3);
  assert.ok(l[0].fim > 11.5 && l[0].fim <= 14); // estimado pelo número de palavras, nunca depois do próximo verso
  assert.ok(l[1].fim <= 16);        // termina no máximo na pausa
  assert.equal(l[2].inicio, 40);
});

test('verso repetido com várias marcas de tempo', () => {
  const l = lerLrc('[00:05.00][01:05.00] Refrão\n[00:30.00] Verso');
  assert.deepEqual(l.map((x) => [x.inicio, x.texto]), [[5, 'Refrão'], [30, 'Verso'], [65, 'Refrão']]);
});

test('escolhe a versão com duração parecida e com tempo', () => {
  const rs = [
    { id: 1, duration: 300, syncedLyrics: null },
    { id: 2, duration: 250, syncedLyrics: '[00:01.00] a' },
    { id: 3, duration: 244, syncedLyrics: '[00:01.00] a' },
  ];
  assert.equal(escolherLetra(rs, 245).id, 3);
  assert.equal(escolherLetra(rs, 180), null); // versão diferente (ao vivo, remix…): tempos não batem
  assert.equal(escolherLetra([], 200), null);
});
