// GET /api/cifra?artista=...&musica=...
// Monta o endereço da cifra no Cifra Club e testa se a página existe.
import { slug, urlCifraClub, urlBuscaCifra } from '../lib/texto.js';

export default async function handler(req, res) {
  const { artista, musica } = req.query;
  if (!artista || !musica) {
    return res.status(400).json({ erro: 'Informe artista e música.' });
  }

  const url = urlCifraClub(artista, musica);
  const busca = urlBuscaCifra(artista, musica);
  // Nome que não vira endereço (ex.: só caracteres japoneses): não dá para montar o link direto
  if (!slug(artista) || !slug(musica)) {
    return res.status(200).json({ encontrada: false, url: null, busca });
  }

  try {
    const r = await fetch(url, {
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 (cifra-app pessoal)' },
    });
    // Se a música não existe, o site responde 404 ou redireciona para outra página.
    const encontrada = r.ok && new URL(r.url).pathname.includes(`/${slug(musica)}`);
    return res.status(200).json({ encontrada, url: encontrada ? url : null, busca });
  } catch (e) {
    // Sem conseguir testar, devolve só a busca.
    return res.status(200).json({ encontrada: false, url: null, busca });
  }
}
