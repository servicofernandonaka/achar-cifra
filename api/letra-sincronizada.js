// GET /api/letra-sincronizada?artista=...&musica=...&duracao=<segundos>
// Busca a letra com o tempo de cada verso no LRCLIB (banco de letras aberto e gratuito, sem chave).
// Só aceita uma versão com duração parecida com a do arquivo, para os tempos baterem.
import { lerLrc, escolherLetra } from '../lib/lrc.js';

export default async function handler(req, res) {
  const { artista, musica } = req.query;
  const duracao = Number(req.query.duracao) || 0;
  if (!artista || !musica) return res.status(400).json({ erro: 'Informe artista e música.' });

  try {
    const url = `https://lrclib.net/api/search?${new URLSearchParams({ track_name: musica, artist_name: artista })}`;
    const r = await fetch(url, {
      headers: { 'User-Agent': 'achar-cifra (app pessoal)' },
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) return res.status(404).json({ erro: 'Letra sincronizada não encontrada.' });
    const escolhida = escolherLetra(await r.json(), duracao);
    console.log(`letra-sincronizada: ${escolhida ? 'achou' : 'não achou'} (duração ${Math.round(duracao)}s)`);
    if (!escolhida) return res.status(404).json({ erro: 'Letra sincronizada não encontrada.' });
    return res.status(200).json({ segmentos: lerLrc(escolhida.syncedLyrics), palavras: [], fonte: 'LRCLIB' });
  } catch (e) {
    return res.status(502).json({ erro: 'Falha ao buscar a letra sincronizada.' });
  }
}
