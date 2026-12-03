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

import { limparVersao } from '../lib/texto.js';

test('limpa marcas de versões alteradas', () => {
  assert.equal(limparVersao('killer queen (Sped Up)'), 'killer queen');
  assert.equal(limparVersao('Sped Up 204'), '');
  assert.equal(limparVersao('Love of my Life - Slowed + Reverb'), 'Love of my Life');
  assert.equal(limparVersao('Queen'), 'Queen');
  assert.equal(limparVersao('Blink-182'), 'Blink-182');
  assert.equal(limparVersao('Noite Severina'), 'Noite Severina');
});

import { acharLinkYoutube } from '../lib/texto.js';

test('acha o link do YouTube no texto compartilhado', () => {
  assert.equal(acharLinkYoutube('', 'Olha esse vídeo https://youtu.be/abc123?si=xyz', ''), 'https://youtu.be/abc123?si=xyz');
  assert.equal(acharLinkYoutube('https://m.youtube.com/watch?v=abc'), 'https://m.youtube.com/watch?v=abc');
  assert.equal(acharLinkYoutube('https://music.youtube.com/watch?v=abc).'), 'https://music.youtube.com/watch?v=abc');
  assert.equal(acharLinkYoutube('sem link aqui', null), null);
});

import { acharLinkSpotify, lerTituloSpotify, lerTextoSpotify } from '../lib/texto.js';

test('Spotify: acha o link e lê artista e música (nomes fictícios)', () => {
  assert.equal(acharLinkSpotify('Ouça isso https://open.spotify.com/track/4abcDEF123?si=xyz'), 'https://open.spotify.com/track/4abcDEF123?si=xyz');
  assert.equal(acharLinkSpotify('https://open.spotify.com/intl-pt/track/9zz'), 'https://open.spotify.com/intl-pt/track/9zz');
  assert.equal(acharLinkSpotify('https://spotify.link/AbC123'), 'https://spotify.link/AbC123');
  assert.equal(acharLinkSpotify('https://open.spotify.com/playlist/123'), null);
  assert.deepEqual(lerTituloSpotify('Canção do Barco - song and lyrics by Fulano, Beltrano | Spotify'), { musica: 'Canção do Barco', artista: 'Fulano' });
  assert.deepEqual(lerTituloSpotify('Canção do Barco - música e letra de Fulano | Spotify'), { musica: 'Canção do Barco', artista: 'Fulano' });
  assert.equal(lerTituloSpotify('Spotify – Web Player'), null);
  assert.deepEqual(lerTextoSpotify('Canção do Barco · Fulano https://open.spotify.com/track/1'), { musica: 'Canção do Barco', artista: 'Fulano' });
  assert.deepEqual(lerTextoSpotify('Ouça "Canção do Barco" de Fulano no Spotify'), { musica: 'Canção do Barco', artista: 'Fulano' });
});
