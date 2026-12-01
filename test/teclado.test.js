import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerAcorde, simplificarAcorde, posicoesTeclado, tomMaisFacil, nomeNota } from '../lib/teclado.js';

test('lê acordes e suas notas', () => {
  assert.deepEqual(lerAcorde('C').classes, [0, 4, 7]);
  assert.deepEqual(lerAcorde('Am7').classes, [9, 0, 4, 7]);
  assert.deepEqual(lerAcorde('F7M').classes, [5, 9, 0, 4]);
  assert.deepEqual(lerAcorde('Bb').classes, [10, 2, 5]);
  assert.equal(lerAcorde('D/F#').baixo, 6);
  assert.deepEqual(lerAcorde('Bdim').classes, [11, 2, 5]);
  assert.deepEqual(lerAcorde('Gsus4').classes, [7, 0, 2]);
  assert.equal(lerAcorde('xyz'), null);
});

test('simplifica acordes para iniciante', () => {
  assert.equal(simplificarAcorde('F7M'), 'F');
  assert.equal(simplificarAcorde('Am7/G'), 'Am');
  assert.equal(simplificarAcorde('E7/G#'), 'E');
  assert.equal(simplificarAcorde('Bdim'), 'Bm');
  assert.equal(simplificarAcorde('Cmaj7'), 'C');
  assert.equal(simplificarAcorde('C#m'), 'C#m');
});

test('inversões que mexem pouco a mão: C → F → G → C', () => {
  const p = posicoesTeclado(['C', 'F', 'G', 'C']);
  const nomes = (ns) => ns.map(nomeNota).join(' ');
  assert.equal(nomes(p[0].direita), 'Dó Mi Sol');          // começa na posição normal
  assert.equal(nomes(p[1].direita), 'Dó Fá Lá');           // F invertido: só 2 dedos mexem
  // cada troca move pouco (soma das distâncias pequena)
  for (let i = 1; i < p.length; i++) {
    const mov = p[i].direita.reduce((s, n, k) => s + Math.abs(n - p[i - 1].direita[k]), 0);
    assert.ok(mov <= 6, `troca ${i} mexeu ${mov} semitons`);
  }
  assert.ok(p.every((x) => x.direita.every((n) => n >= 60 && n <= 84)));
  assert.equal(p[0].esquerda, 48); // Dó uma oitava abaixo
});

test('baixo invertido vai para a mão esquerda', () => {
  const [d] = posicoesTeclado(['D/F#']);
  assert.equal(nomeNota(d.esquerda), 'Fá#');
});

test('sugere tom mais fácil (menos teclas pretas)', () => {
  // Música em Eb: Eb Ab Bb Cm  →  em C fica C F G Am (só brancas)
  const t = tomMaisFacil(['Eb', 'Ab', 'Bb', 'Cm']);
  assert.equal(t.semitons, -3);
  assert.equal(t.pretas, 0);
  assert.equal(t.transpose, 3); // no teclado: Transpose +3
  // já em C: nada a sugerir
  assert.equal(tomMaisFacil(['C', 'F', 'G', 'Am']), null);
});

test('nomes das notas seguem a grafia do tom', () => {
  assert.equal(nomeNota(63, true), 'Mi♭');
  assert.equal(nomeNota(63, false), 'Ré#');
  assert.equal(nomeNota(70), 'Si♭');
  assert.equal(nomeNota(66), 'Fá#');
});
