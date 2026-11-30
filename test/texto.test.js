import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slug, separarArtistaMusica, urlCifraClub, limparCanal } from '../lib/texto.js';

test('slug tira acentos e espaços', () => {
  assert.equal(slug('Legião Urbana'), 'legiao-urbana');
  assert.equal(slug('Coração Bobo!'), 'coracao-bobo');
  assert.equal(slug('Simon & Garfunkel'), 'simon-e-garfunkel');
  assert.equal(slug("Don't Stop"), 'dont-stop');
});

test('separa "Artista - Música (Clipe Oficial)"', () => {
  assert.deepEqual(
    separarArtistaMusica('Legião Urbana - Tempo Perdido (Clipe Oficial)', 'LegiaoUrbanaVEVO'),
    { artista: 'Legião Urbana', musica: 'Tempo Perdido' }
  );
});

test('remove [Ao Vivo], | DVD e feat.', () => {
  assert.deepEqual(
    separarArtistaMusica('Jorge & Mateus - Os Anjos Cantam [Ao Vivo] | DVD Terra Sem CEP', 'x'),
    { artista: 'Jorge & Mateus', musica: 'Os Anjos Cantam' }
  );
  assert.deepEqual(
    separarArtistaMusica('Anitta - Envolver ft. Fulano', 'x'),
    { artista: 'Anitta', musica: 'Envolver' }
  );
});

test('sem traço no título, usa o canal como artista', () => {
  assert.deepEqual(
    separarArtistaMusica('Tempo Perdido', 'Legião Urbana - Topic'),
    { artista: 'Legião Urbana', musica: 'Tempo Perdido' }
  );
  assert.equal(limparCanal('LegiaoUrbanaVEVO'), 'LegiaoUrbana');
});

test('monta o link do Cifra Club', () => {
  assert.equal(
    urlCifraClub('Legião Urbana', 'Tempo Perdido'),
    'https://www.cifraclub.com.br/legiao-urbana/tempo-perdido/'
  );
});
