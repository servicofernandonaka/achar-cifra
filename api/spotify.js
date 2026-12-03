// GET /api/spotify?url=<link da música no Spotify>&texto=<texto compartilhado, opcional>
// Descobre artista e música de um link do Spotify, sem precisar de chave:
// lê o título da página pública da música ("Música - song and lyrics by Artista | Spotify").
import { lerTituloSpotify, lerTextoSpotify } from '../lib/texto.js';

const decodificar = (t) => t
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>');

export default async function handler(req, res) {
  const url = String(req.query.url || '');
  const texto = String(req.query.texto || '');
  if (!/^https?:\/\/(open\.spotify\.com|spotify\.link)\//i.test(url)) {
    return res.status(400).json({ erro: 'Mande um link de música do Spotify.' });
  }

  try {
    // A página pública (segue o link curto spotify.link até a página da música)
    const r = await fetch(url, {
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 (achar-cifra, app pessoal)', 'Accept-Language': 'en' },
      signal: AbortSignal.timeout(10000),
    });
    const html = r.ok ? await r.text() : '';
    const titulo = decodificar((/<title>([^<]*)<\/title>/i.exec(html) || [])[1] || '');
    let achado = lerTituloSpotify(titulo);

    // Plano B: o texto que o app do Spotify mandou junto com o link
    if (!achado) achado = lerTextoSpotify(texto);

    // Plano C: só o nome da música (oEmbed), sem artista
    if (!achado) {
      const o = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(r.url || url)}`, { signal: AbortSignal.timeout(8000) })
        .then((x) => (x.ok ? x.json() : null)).catch(() => null);
      if (o && o.title) achado = { musica: o.title, artista: '' };
    }

    console.log('spotify:', achado ? `${achado.artista} — ${achado.musica}` : `não entendi o título "${titulo}"`);
    if (!achado) return res.status(404).json({ erro: 'Não consegui ler o nome da música nesse link do Spotify.' });
    return res.status(200).json(achado);
  } catch (e) {
    const achado = lerTextoSpotify(texto);
    if (achado) return res.status(200).json(achado);
    return res.status(502).json({ erro: 'Falha ao falar com o Spotify.' });
  }
}
