// POST /api/letra   corpo: { audio: "<WAV em base64, até ~60s>" }
// Transcreve a letra com o Whisper do Groq, com o tempo de cada frase e de cada palavra.
// A chave fica na Vercel, na variável de ambiente GROQ_API_KEY.

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Use POST.' });
  const chave = process.env.GROQ_API_KEY;
  if (!chave) return res.status(500).json({ erro: 'Falta configurar a chave GROQ_API_KEY na Vercel.' });
  const audio = req.body && req.body.audio;
  if (!audio) return res.status(400).json({ erro: 'Nenhum áudio recebido.' });

  const form = new FormData();
  form.append('file', new Blob([Buffer.from(audio, 'base64')], { type: 'audio/wav' }), 'trecho.wav');
  form.append('model', 'whisper-large-v3');
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'segment');
  form.append('timestamp_granularities[]', 'word');
  form.append('temperature', '0');

  try {
    const r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}` },
      body: form,
    });
    const dados = await r.json();
    if (r.status === 429) {
      return res.status(429).json({ erro: 'Limite grátis do Groq atingido. Tente de novo em alguns minutos.' });
    }
    if (!r.ok) {
      const msg = dados && dados.error && dados.error.message;
      return res.status(502).json({ erro: `Transcrição: ${msg || 'erro desconhecido'}` });
    }
    return res.status(200).json({
      idioma: dados.language || null,
      segmentos: (dados.segments || []).map((s) => ({
        inicio: s.start, fim: s.end, texto: s.text, semFala: s.no_speech_prob,
      })),
      palavras: (dados.words || []).map((p) => ({ palavra: p.word, inicio: p.start, fim: p.end })),
    });
  } catch (e) {
    return res.status(502).json({ erro: 'Falha ao falar com o Groq.' });
  }
}
