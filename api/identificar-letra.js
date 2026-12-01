// POST /api/identificar-letra   corpo: { frases: ["trecho transcrito 1", "trecho 2", ...] }
// Plano C do reconhecimento: quando a AudD não reconhece o áudio, a página transcreve um trecho
// cantado e manda as frases para cá. Um modelo de linguagem dá um palpite de qual é a música,
// e o palpite só é "confirmado" se várias frases baterem com a letra dela no LRCLIB.
import { lerPalpite, conferirLetra } from '../lib/lrc.js';

const PEDIDO = (frases) => `Estas frases foram transcritas automaticamente (podem ter erros) de um trecho cantado de uma música:

${frases.map((f) => `- ${f}`).join('\n')}

Qual é a música? Responda APENAS com JSON no formato {"artista": "...", "musica": "...", "confianca": 0.0 a 1.0}.
Use o nome original da música e do artista mais conhecido que a gravou. Se não souber, responda {"artista": "", "musica": "", "confianca": 0}.`;

async function perguntarGroq(frases) {
  const modelos = [process.env.GROQ_MODELO_TEXTO, 'llama-3.3-70b-versatile', 'llama-3.1-8b-instant'].filter(Boolean);
  for (const model of modelos) {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        model, temperature: 0, response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: PEDIDO(frases) }],
      }),
    });
    if (r.status === 404 || r.status === 400) { console.log(`identificar-letra: modelo ${model} indisponível (${r.status})`); continue; }
    const d = await r.json();
    if (!r.ok) throw new Error((d.error && d.error.message) || `Groq ${r.status}`);
    return d.choices?.[0]?.message?.content || '';
  }
  return '';
}

async function perguntarGemini(frases) {
  const modelo = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    signal: AbortSignal.timeout(25000),
    body: JSON.stringify({
      contents: [{ parts: [{ text: PEDIDO(frases) }] }],
      generationConfig: { temperature: 0, responseMimeType: 'application/json' },
    }),
  });
  const d = await r.json();
  if (!r.ok) throw new Error((d.error && d.error.message) || `Gemini ${r.status}`);
  return d.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
}

async function buscarLetras(artista, musica) {
  const r = await fetch(`https://lrclib.net/api/search?${new URLSearchParams({ track_name: musica, artist_name: artista })}`, {
    headers: { 'User-Agent': 'achar-cifra (app pessoal)' },
    signal: AbortSignal.timeout(10000),
  });
  return r.ok ? r.json() : [];
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Use POST.' });
  const frases = ((req.body && req.body.frases) || []).map((f) => String(f).trim()).filter((f) => f.split(/\s+/).length >= 3).slice(0, 15);
  if (frases.length < 2) return res.status(422).json({ erro: 'Não deu para ouvir letra suficiente para reconhecer a música.' });

  try {
    const texto = process.env.GROQ_API_KEY ? await perguntarGroq(frases)
      : process.env.GEMINI_API_KEY ? await perguntarGemini(frases) : '';
    const palpite = lerPalpite(texto);
    console.log('identificar-letra: palpite', palpite ? `${palpite.artista} — ${palpite.musica} (${palpite.confianca})` : 'nenhum');
    if (!palpite) return res.status(404).json({ erro: 'Não consegui reconhecer a música pela letra.' });

    // Confere: a letra dessa música tem as frases que foram cantadas?
    let melhor = 0;
    for (const r of (await buscarLetras(palpite.artista, palpite.musica)).slice(0, 5)) {
      melhor = Math.max(melhor, conferirLetra(frases, r.plainLyrics || r.syncedLyrics));
    }
    const confirmado = melhor >= 2 || (melhor >= 1 && frases.length <= 3);
    console.log(`identificar-letra: ${melhor} de ${frases.length} frases conferem`);
    return res.status(200).json({ artista: palpite.artista, musica: palpite.musica, confirmado, frasesConferidas: melhor });
  } catch (e) {
    console.log('identificar-letra: falha', e && e.message);
    return res.status(502).json({ erro: 'Falha ao reconhecer pela letra.' });
  }
}
