// GET /api/youtube?url=<link do vídeo>
// Usa a API pública de informações do YouTube (oEmbed): pega o título sem baixar o vídeo.
import { separarArtistaMusica } from '../lib/texto.js';

export default async function handler(req, res) {
  const url = req.query.url;
  if (!url || !/(youtube\.com|youtu\.be)\//.test(url)) {
    return res.status(400).json({ erro: 'Mande um link do YouTube válido.' });
  }

  try {
    const r = await fetch(
      `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`
    );
    if (!r.ok) {
      return res.status(404).json({ erro: 'Não encontrei esse vídeo (pode ser privado).' });
    }
    const dados = await r.json();
    const { artista, musica } = separarArtistaMusica(dados.title, dados.author_name);
    return res.status(200).json({
      tituloVideo: dados.title,
      canal: dados.author_name,
      artista,
      musica,
    });
  } catch (e) {
    return res.status(502).json({ erro: 'Falha ao falar com o YouTube.' });
  }
}
