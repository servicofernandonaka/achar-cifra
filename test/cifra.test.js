import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  agruparAcordes, montarCifra, cifraEmTexto, transporAcorde, transporBlocos,
  nomeTom, limparLetra, normalizarAcorde,
} from '../lib/cifra.js';

test('normaliza grafia: A# vira Bb, D#m vira Ebm', () => {
  assert.equal(normalizarAcorde('A#'), 'Bb');
  assert.equal(normalizarAcorde('D#m'), 'Ebm');
  assert.equal(normalizarAcorde('C#m'), 'C#m');
});

test('transpõe acordes', () => {
  assert.equal(transporAcorde('C', 2), 'D');
  assert.equal(transporAcorde('Am', -2), 'Gm');
  assert.equal(transporAcorde('B', 1), 'C');
  assert.equal(transporAcorde('Bbm', 1), 'Bm');
});

test('nome do tom', () => {
  assert.deepEqual(nomeTom('C', 'major'), { cifra: 'C', extenso: 'Dó maior' });
  assert.deepEqual(nomeTom('A#', 'minor'), { cifra: 'Bbm', extenso: 'Si♭ menor' });
});

test('agrupa batidas e remove trocas de 1 batida', () => {
  const b = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5];
  const a = ['C', 'C', 'C', 'G', 'C', 'G', 'G', 'G'];
  assert.deepEqual(agruparAcordes(b, a), [
    { inicio: 0, acorde: 'C' },
    { inicio: 2.5, acorde: 'G' },
  ]);
});

test('remove alucinações e trechos sem fala', () => {
  const r = limparLetra([
    { inicio: 0, fim: 2, texto: ' Legendas pela comunidade Amara.org ' },
    { inicio: 2, fim: 4, texto: 'la la', semFala: 0.9 },
    { inicio: 4, fim: 6, texto: '  Eu sei  que vou ' },
  ]);
  assert.deepEqual(r, [{ inicio: 4, fim: 6, texto: 'Eu sei que vou' }]);
});

test('coloca acordes sobre as palavras certas (com tempo por palavra)', () => {
  const acordes = [
    { inicio: 0, acorde: 'G' },
    { inicio: 4, acorde: 'D' },
    { inicio: 6.1, acorde: 'Em' },
    { inicio: 8, acorde: 'C' },
  ];
  const linhas = [
    { inicio: 4, fim: 7.5, texto: 'Eu sei que vou te amar',
      palavras: [4, 4.5, 5, 5.5, 6, 6.5].map((inicio) => ({ inicio })) },
    { inicio: 8, fim: 10, texto: 'Por toda a minha vida',
      palavras: [8, 8.4, 8.8, 9.2, 9.6].map((inicio) => ({ inicio })) },
  ];
  const texto = cifraEmTexto(montarCifra(acordes, linhas));
  assert.equal(texto, [
    '[Intro] G',
    '',
    'D              Em',
    'Eu sei que vou te amar',
    'C',
    'Por toda a minha vida',
  ].join('\n'));
});

test('sem tempo por palavra, distribui proporcionalmente', () => {
  const acordes = [{ inicio: 0, acorde: 'A' }, { inicio: 5, acorde: 'E' }];
  const linhas = [{ inicio: 0, fim: 10, texto: 'aaaa bbbb cccc dddd' }];
  assert.equal(cifraEmTexto(montarCifra(acordes, linhas)), 'A         E\naaaa bbbb cccc dddd');
});

test('solo entre versos e final', () => {
  const acordes = [
    { inicio: 0, acorde: 'C' }, { inicio: 3, acorde: 'F' },
    { inicio: 5, acorde: 'G' }, { inicio: 20, acorde: 'Am' },
  ];
  const linhas = [
    { inicio: 0, fim: 2, texto: 'primeira linha' },
    { inicio: 10, fim: 12, texto: 'segunda linha' },
  ];
  assert.equal(cifraEmTexto(montarCifra(acordes, linhas)), [
    'C',
    'primeira linha',
    '',
    '[Solo] F  G',
    '',
    'G',
    'segunda linha',
    '',
    '[Final] Am',
  ].join('\n'));
});

test('transpor mantém colunas e não cola acordes', () => {
  const blocos = [{ tipo: 'verso', acordes: 'C  G', letra: 'ab cd' }, { tipo: 'instrumental', rotulo: 'Intro', acordes: ['Am'] }];
  assert.deepEqual(transporBlocos(blocos, 1), [
    { tipo: 'verso', acordes: 'C# G#', letra: 'ab cd' },
    { tipo: 'instrumental', rotulo: 'Intro', acordes: ['Bbm'] },
  ]);
});

import { prepararLinhas } from '../lib/cifra.js';

test('liga palavras às frases e quebra frase longa na vírgula', () => {
  const texto = 'Eu sei que vou te amar, por toda a minha vida eu vou te amar';
  const ps = texto.split(' ').map((_, i) => ({ inicio: i }));
  const linhas = prepararLinhas([{ inicio: 0, fim: 15, texto }], ps);
  assert.deepEqual(linhas.map((l) => l.texto), ['Eu sei que vou te amar,', 'por toda a minha vida eu vou te amar']);
  assert.equal(linhas[1].inicio, 6);
  assert.equal(linhas[1].palavras.length, 9);
});

import { ajustarAoTom, bemolParaTom, linhasInstrumentais } from '../lib/cifra.js';

test('ajusta maior/menor ao tom (power chords)', () => {
  assert.equal(ajustarAoTom('C', 'C', 'minor'), 'Cm');
  assert.equal(ajustarAoTom('F', 'C', 'minor'), 'Fm');
  assert.equal(ajustarAoTom('G', 'C', 'minor'), 'G');     // V maior é comum em tom menor
  assert.equal(ajustarAoTom('G#m', 'C', 'minor'), 'G#');  // vira Ab depois, na grafia
  assert.equal(ajustarAoTom('Em', 'C', 'major'), 'Em');
  assert.equal(ajustarAoTom('E', 'C', 'major'), 'E');     // fora do padrão, mas pode ser de propósito
  assert.equal(ajustarAoTom('Dm', 'C', 'major'), 'Dm');
  assert.equal(ajustarAoTom('D', 'C', 'major'), 'Dm');
});

test('grafia com bemóis em Dó menor', () => {
  assert.equal(bemolParaTom('C', 'minor'), true);
  assert.equal(bemolParaTom('E', 'major'), false);
  const b = [0, 1, 2, 3, 4, 5];
  assert.deepEqual(
    agruparAcordes(b, ['C', 'C', 'G#', 'G#', 'A#', 'A#'], 2, { nota: 'C', escala: 'minor' }).map((t) => t.acorde),
    ['Cm', 'Ab', 'Bb']
  );
});

test('trecho instrumental quebra a cada 8 acordes', () => {
  const ac = 'C D E F G A B C D E'.split(' ');
  assert.deepEqual(linhasInstrumentais(ac), ['C  D  E  F  G  A  B  C', 'D  E']);
  assert.equal(
    cifraEmTexto([{ tipo: 'instrumental', rotulo: 'Intro', acordes: ac }]),
    '[Intro] C  D  E  F  G  A  B  C\n        D  E'
  );
});

test('não repete acorde que continua soando; pausa curta sem rótulo', () => {
  const acordes = [{ inicio: 0, acorde: 'Cm' }, { inicio: 6, acorde: 'Fm' }, { inicio: 13, acorde: 'Ab' }];
  const linhas = [
    { inicio: 1, fim: 3, texto: 'linha um' },
    { inicio: 3.2, fim: 5.5, texto: 'linha dois' },
    { inicio: 6, fim: 8, texto: 'linha tres' },
    { inicio: 14, fim: 16, texto: 'linha quatro' },
  ];
  assert.equal(cifraEmTexto(montarCifra(acordes, linhas)), [
    '[Intro] Cm',
    '',
    'Cm',             // depois da intro, mostra o acorde que está soando
    'linha um',
    'linha dois',     // Cm continua: não repete
    'Fm',
    'linha tres',
    '',
    'Ab',             // pausa de 6s: só os acordes, sem [Solo]
    '',
    'Ab',
    'linha quatro',
  ].join('\n'));
});

import { acordeDoTom } from '../lib/cifra.js';

test('Lá menor usa grafia comum (Bb) e acorde fora do tom precisa durar mais', () => {
  assert.equal(bemolParaTom('A', 'minor'), undefined);
  assert.equal(normalizarAcorde('A#', bemolParaTom('A', 'minor')), 'Bb');
  assert.equal(acordeDoTom('A#m', 'A', 'minor'), false);
  assert.equal(acordeDoTom('Dm', 'A', 'minor'), true);
  const b = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const a = ['Am', 'Am', 'Am', 'A#m', 'A#m', 'A#m', 'F', 'F', 'A#', 'A#', 'A#', 'A#'];
  assert.deepEqual(
    agruparAcordes(b, a, 2, { nota: 'A', escala: 'minor' }).map((t) => t.acorde),
    ['Am', 'F', 'Bb']   // A#m (3 batidas, fora do tom) cai; Bb (4 batidas) fica
  );
});

test('sétimas e baixo: grafia, transposição e tom', () => {
  assert.equal(normalizarAcorde('A#7', bemolParaTom('A', 'minor')), 'Bb7');
  assert.equal(normalizarAcorde('E7/G#', bemolParaTom('A', 'minor')), 'E7/G#');
  assert.equal(transporAcorde('E7/G#', 1, true), 'F7/A');
  assert.equal(transporAcorde('Am/C', 2), 'Bm/D');
  assert.equal(transporAcorde('F7M', -1), 'E7M');
  assert.equal(acordeDoTom('E7/G#', 'A', 'minor'), true);
  assert.equal(acordeDoTom('Dm7', 'A', 'minor'), true);
  assert.equal(ajustarAoTom('E7', 'A', 'minor'), 'E7');
});

test('não escreve o mesmo acorde duas vezes seguidas na linha', () => {
  // Em entra e logo volta C na mesma palavra: não pode sair "C   C"
  const acordes = [{ inicio: 0, acorde: 'C' }, { inicio: 2, acorde: 'Em' }, { inicio: 2.2, acorde: 'C' }];
  const linhas = [{ inicio: 0, fim: 4, texto: 'aaaa bbbb', palavras: [{ inicio: 0 }, { inicio: 2 }] }];
  assert.equal(cifraEmTexto(montarCifra(acordes, linhas)), 'C\naaaa bbbb');
});

import { letraConfiavel } from '../lib/cifra.js';

test('descarta alucinações do Whisper: contagem, baixa confiança e repetição', () => {
  const contagem = Array.from({ length: 20 }, (_, i) => ({ inicio: i, fim: i + 1, texto: ` ${i + 3}.` }));
  const lixo = [
    { inicio: 30, fim: 31, texto: 'frase inventada', confianca: -1.4 },
    { inicio: 32, fim: 33, texto: 'la la la la la la', compressao: 3.1 },
    { inicio: 34, fim: 35, texto: 'linha boa de verdade', confianca: -0.3 },
  ];
  const todos = [...contagem, ...lixo];
  const limpos = limparLetra(todos);
  assert.deepEqual(limpos.map((s) => s.texto), ['linha boa de verdade']);
  assert.equal(letraConfiavel(todos, limpos), false);
  const bons = ['um verso', 'outro verso', 'mais um verso'].map((texto, i) => ({ inicio: i, fim: i + 1, texto }));
  assert.equal(letraConfiavel(bons, limparLetra(bons)), true);
  assert.equal(letraConfiavel([], []), true);
});

import { largura } from '../lib/cifra.js';

test('japonês: acordes distribuídos na linha sem espaços e com largura dupla', () => {
  assert.equal(largura('あいう'), 6);
  assert.equal(largura('abc'), 3);
  const acordes = [{ inicio: 0, acorde: 'D' }, { inicio: 5, acorde: 'A7' }];
  // texto fictício de 10 caracteres, cantado de 0 a 10s: A7 entra na metade
  const linhas = [{ inicio: 0, fim: 10, texto: 'あいうえおかきくけこ' }];
  const [l1, l2] = cifraEmTexto(montarCifra(acordes, linhas)).split('\n');
  assert.equal(l1, 'D         A7');     // A7 na coluna 10 = 6º caractere (5 caracteres × 2 colunas)
  assert.equal(l2, 'あいうえおかきくけこ');
});

test('remove alucinações em japonês e inglês', () => {
  const r = limparLetra([
    { inicio: 0, fim: 2, texto: 'ご視聴ありがとうございました' },
    { inicio: 2, fim: 3, texto: ' Thank you.' },
    { inicio: 3, fim: 5, texto: 'thank you for the music tonight' }, // frase normal com "thank you" fica
    { inicio: 5, fim: 7, texto: 'あいうえおかきくけこ' },
  ]);
  assert.deepEqual(r.map((x) => x.texto), ['thank you for the music tonight', 'あいうえおかきくけこ']);
});

import { mapearAcordes, acordesEmOrdem } from '../lib/cifra.js';

test('mapeia acordes mantendo colunas e lista em ordem', () => {
  const blocos = [{ tipo: 'instrumental', rotulo: 'Intro', acordes: ['F7M', 'G'] }, { tipo: 'verso', acordes: 'Am7    E7/G#', letra: 'xxxx yyyy zzzz' }];
  const simples = mapearAcordes(blocos, (a) => a.replace(/7M|7|\/.*$/g, ''));
  assert.deepEqual(simples[0].acordes, ['F', 'G']);
  assert.equal(simples[1].acordes, 'Am     E');
  assert.deepEqual(acordesEmOrdem(blocos), ['F7M', 'G', 'Am7', 'E7/G#']);
});

import { temposEmOrdem, acordeNoTempo, trocasFrequentes } from '../lib/cifra.js';

test('guarda o tempo de cada acorde para o "tocar junto"', () => {
  const acordes = [{ inicio: 0, acorde: 'C' }, { inicio: 4, acorde: 'G' }, { inicio: 6.1, acorde: 'Am' }, { inicio: 8, acorde: 'F' }];
  const linhas = [
    { inicio: 4, fim: 7.5, texto: 'aaaa bbbb cccc dddd', palavras: [4, 5, 6, 7].map((inicio) => ({ inicio })) },
    { inicio: 8, fim: 10, texto: 'eeee ffff' },
  ];
  const blocos = montarCifra(acordes, linhas);
  assert.deepEqual(acordesEmOrdem(blocos), ['C', 'G', 'Am', 'F']);
  assert.deepEqual(temposEmOrdem(blocos), [0, 4, 6.1, 8]);
  assert.equal(acordeNoTempo(temposEmOrdem(blocos), 6.5), 2);
  assert.equal(acordeNoTempo(temposEmOrdem(blocos), -1), -1);
  // transpor não perde os tempos
  assert.deepEqual(temposEmOrdem(transporBlocos(blocos, 2)), [0, 4, 6.1, 8]);
  // linha editada com outra quantidade de acordes: tempos dela viram null
  const editado = blocos.map((b, i) => (i === 1 ? { ...b, acordes: 'G  Em  Am' } : b));
  assert.deepEqual(temposEmOrdem(editado), [0, null, null, null, 8]);
});

test('trocas mais frequentes', () => {
  const t = trocasFrequentes(['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F']);
  assert.deepEqual(t[0], { de: 'Am', para: 'F', vezes: 3 });
  assert.equal(t.length, 4);
});
