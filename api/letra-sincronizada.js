// GET /api/letra-sincronizada?artista=...&musica=...&duracao=<segundos>[&livre=1]
// livre=1: aceita duração diferente (gravações que começam antes/depois); a página
// confere e corrige o atraso comparando com um trecho transcrito da gravação.
// Busca a letra com o tempo de cada verso no LRCLIB (banco de letras aberto e gratuito, sem chave).
// Só aceita uma versão com duração parecida com a do arquivo, para os tempos baterem.
// Se a busca com o artista falhar (ex.: o reconhecimento achou um "Sped Up" de outra pessoa),
// tenta só pelo nome da música, sempre conferindo a duração.
import { lerLrc, escolherLetra } from '../lib/lrc.js';
import { limparVersao, limparTitulo } from '../lib/texto.js';

async function buscar(params) {
  const r = await fetch(`https://lrclib.net/api/search?${new URLSearchParams(params)}`, {
    headers: { 'User-Agent': 'achar-cifra (app pessoal)' },
    signal: AbortSignal.timeout(10000),
  });
  return r.ok ? r.json() : [];
}

export default async function handler(req, res) {
  const artista = limparVersao(req.query.artista || '');
  const musica = limparVersao(limparTitulo(req.query.musica || ''));
  const duracao = Number(req.query.duracao) || 0;
  const livre = req.query.livre === '1';
  const tolerancia = livre ? Infinity : 5;
  if (!musica) return res.status(400).json({ erro: 'Informe a música.' });

  try {
    let escolhida = null;
    if (artista) escolhida = escolherLetra(await buscar({ track_name: musica, artist_name: artista }), duracao, tolerancia);
    if (!escolhida && (duracao || livre)) escolhida = escolherLetra(await buscar({ track_name: musica }), duracao, tolerancia);
    console.log(`letra-sincronizada: ${escolhida ? 'achou' : 'não achou'} "${musica}" (duração ${Math.round(duracao)}s)`);
    if (!escolhida) {
      return res.status(404).json({ erro: 'Letra sincronizada não encontrada (ou a gravação é de outra versão, como ao vivo).' });
    }
    return res.status(200).json({
      segmentos: lerLrc(escolhida.syncedLyrics), palavras: [], fonte: 'LRCLIB', duracaoOriginal: escolhida.duration || null,
    });
  } catch (e) {
    return res.status(502).json({ erro: 'Falha ao buscar a letra sincronizada.' });
  }
}
