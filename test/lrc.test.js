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

import { semelhanca, estimarDeslocamento, deslocarLinhas } from '../lib/lrc.js';

// Texto fictício (não é letra de música real)
const letra = [
  { inicio: 10, fim: 13, texto: 'o barco azul passou na beira do rio' },
  { inicio: 14, fim: 17, texto: 'e a gente ficou olhando a tarde inteira' },
  { inicio: 30, fim: 33, texto: 'vem comigo dançar na praça da cidade' },   // refrão
  { inicio: 34, fim: 37, texto: 'que a noite é longa e a lua já chegou' },
  { inicio: 60, fim: 63, texto: 'vem comigo dançar na praça da cidade' },   // refrão de novo
  { inicio: 64, fim: 67, texto: 'que a noite é longa e a lua já chegou' },
];

test('semelhança entre frases', () => {
  assert.ok(semelhanca('O barco azul passou na beira do rio!', letra[0].texto) > 0.9);
  assert.ok(semelhanca('o barco passou no rio azul hoje', letra[0].texto) >= 0.6); // transcrição imperfeita
  assert.equal(semelhanca('vem', 'vem comigo'), 0);                                 // curtas demais
  assert.ok(semelhanca(letra[0].texto, letra[3].texto) < 0.3);
});

test('acha o atraso da gravação mesmo com refrão repetido', () => {
  // gravação começou 7,5s "antes": tudo aparece 7,5s depois
  const transcrito = [
    { inicio: 17.6, texto: 'o barco azul passou na beira do rio' },
    { inicio: 37.4, texto: 'vem comigo dançar na praça da cidade' },
    { inicio: 41.5, texto: 'que a noite é longa e a lua chegou' },
  ];
  const r = estimarDeslocamento(letra, transcrito);
  assert.ok(Math.abs(r.deslocamento - 7.5) <= 0.2, JSON.stringify(r));
  assert.ok(r.apoio >= 3);
  // gravação que começou no meio (deslocamento negativo)
  const r2 = estimarDeslocamento(letra, [
    { inicio: 2, texto: 'vem comigo dançar na praça da cidade' },
    { inicio: 6.1, texto: 'que a noite é longa e a lua já chegou' },
  ]);
  assert.ok([-28, -58].some((d) => Math.abs(r2.deslocamento - d) <= 0.2), JSON.stringify(r2));
});

test('não confia quando não há frases em comum', () => {
  assert.equal(estimarDeslocamento(letra, [{ inicio: 5, texto: 'nada a ver com essa musica aqui' }]), null);
  assert.equal(estimarDeslocamento(letra, [{ inicio: 17.5, texto: 'o barco azul passou na beira do rio' }]), null); // só 1 apoio
});

test('desloca e corta o que fica fora da gravação', () => {
  const r = deslocarLinhas(letra, -20, 30);
  assert.deepEqual(r.map((l) => l.inicio), [10, 14]);
});

import { lerPalpite, conferirLetra } from '../lib/lrc.js';

test('lê o palpite do modelo de linguagem', () => {
  assert.deepEqual(lerPalpite('{"artista":"Fulano","musica":"Canção do Barco","confianca":0.9}'),
    { artista: 'Fulano', musica: 'Canção do Barco', confianca: 0.9, alternativas: [] });
  assert.deepEqual(lerPalpite('{"artista":"山田","musica":"青い舟","artista_alt":"Yamada","musica_alt":"Aoi Fune"}').alternativas,
    [{ artista: 'Yamada', musica: 'Aoi Fune' }]);
  assert.deepEqual(lerPalpite('Claro! ```json\n{"artist":"X","title":"Y"}\n```').musica, 'Y');
  assert.equal(lerPalpite('{"artista":"","musica":""}'), null);
  assert.equal(lerPalpite('não sei'), null);
});

test('confere o palpite comparando frases com a letra (texto fictício)', () => {
  const letra = '[00:10.00] o barco azul passou na beira do rio\n[00:14.00] e a gente ficou olhando a tarde inteira\n[00:30.00] vem comigo dançar na praça da cidade';
  const transcrito = ['o barco azul passou na beira do rio', 'a gente ficou olhando a tarde inteira', 'palavras que não estão na letra aqui'];
  assert.equal(conferirLetra(transcrito, letra), 2);
  assert.equal(conferirLetra(['nada a ver com isso tudo'], letra), 0);
});

import { tokens } from '../lib/lrc.js';

test('japonês: compara frases por pares de caracteres (texto fictício)', () => {
  assert.deepEqual(tokens('あおい ふね'), ['あお', 'おい', 'ふね']);
  assert.ok(tokens('青い舟が川を流れる').length >= 3);
  // transcrição com pequenos erros ainda bate
  assert.ok(semelhanca('あおいふねがかわをながれる', 'あおいふねが　かわを　ながれていく') >= 0.6);
  assert.ok(semelhanca('あおいふねがかわをながれる', 'まちのひかりがきえていく') < 0.3);
  // marcas de som (が/か) não atrapalham
  assert.ok(semelhanca('ながれる ふねが', 'なかれる ふねか') >= 0.6);
  const letra = '[00:10.00] あおいふねがかわをながれる\n[00:15.00] ゆうひがまちをそめていく';
  assert.equal(conferirLetra(['あおいふねが かわを ながれる', 'ゆうひがまちをそめてく'], letra), 2);
});

test('latino continua igual', () => {
  assert.ok(semelhanca('O barco azul passou!', 'o barco azul passou') > 0.9);
  assert.deepEqual(tokens("Don't stop, já!"), ["don't", 'stop', 'ja']);
});
