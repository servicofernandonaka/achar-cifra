// POST /api/identificar   corpo: { audio: "<WAV em base64>" }
// Manda o trecho de áudio para a AudD (reconhecimento estilo Shazam).
// A chave fica na Vercel, na variável de ambiente AUDD_TOKEN, nunca na página.

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ erro: 'Use POST.' });
  }
  const token = process.env.AUDD_TOKEN;
  if (!token) {
    return res.status(500).json({ erro: 'Falta configurar a chave AUDD_TOKEN na Vercel.' });
  }
  const audio = req.body && req.body.audio;
  if (!audio) {
    return res.status(400).json({ erro: 'Nenhum áudio recebido.' });
  }

  try {
    const r = await fetch('https://api.audd.io/', {
      method: 'POST',
      body: new URLSearchParams({ api_token: token, audio }),
    });
    const dados = await r.json();

    if (dados.status === 'error') {
      const msg = dados.error && dados.error.error_message;
      return res.status(502).json({ erro: `Serviço de reconhecimento: ${msg || 'erro desconhecido'}` });
    }
    if (!dados.result) {
      return res.status(404).json({ erro: 'Não reconheci a música. Tente um trecho mais limpo ou mais longo.' });
    }
    return res.status(200).json({
      artista: dados.result.artist,
      musica: dados.result.title,
      album: dados.result.album || null,
    });
  } catch (e) {
    return res.status(502).json({ erro: 'Falha ao falar com o serviço de reconhecimento.' });
  }
}
