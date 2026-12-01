// POST /api/letra   corpo: { audio: "<WAV em base64, até ~60s>" }
// Transcreve a letra com o tempo de cada frase (e de cada palavra, quando possível).
// Usa o Groq (Whisper) se GROQ_API_KEY estiver configurada; senão, o Gemini (GEMINI_API_KEY).
// As chaves ficam nas variáveis de ambiente da Vercel, nunca na página.

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Use POST.' });
  const audio = req.body && req.body.audio;
  if (!audio) return res.status(400).json({ erro: 'Nenhum áudio recebido.' });

  const t0 = Date.now();
  try {
    if (process.env.GROQ_API_KEY) return await comGroq(audio, res);
    if (process.env.GEMINI_API_KEY) return await comGemini(audio, res);
    return res.status(500).json({ erro: 'Falta configurar a chave GEMINI_API_KEY (ou GROQ_API_KEY) na Vercel.' });
  } catch (e) {
    console.log('letra: falha', e && e.name, e && e.message);
    if (e && e.name === 'TimeoutError') {
      return res.status(504).json({ erro: 'O serviço de transcrição demorou demais para responder.' });
    }
    return res.status(502).json({ erro: 'Falha ao falar com o serviço de transcrição.' });
  } finally {
    console.log(`letra: ${((Date.now() - t0) / 1000).toFixed(1)}s, áudio ${Math.round(audio.length / 1024)} KB`);
  }
}

async function comGroq(audio, res) {
  const form = new FormData();
  form.append('file', new Blob([Buffer.from(audio, 'base64')], { type: 'audio/wav' }), 'trecho.wav');
  form.append('model', 'whisper-large-v3');
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'segment');
  form.append('timestamp_granularities[]', 'word');
  form.append('temperature', '0');

  const r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    body: form,
    signal: AbortSignal.timeout(50000),
  });
  const dados = await r.json();
  if (r.status === 429) {
    return res.status(429).json({ erro: 'Limite grátis do Groq atingido. Tente de novo em alguns minutos.' });
  }
  if (!r.ok) {
    return res.status(502).json({ erro: `Transcrição (Groq): ${(dados.error && dados.error.message) || 'erro desconhecido'}` });
  }
  return res.status(200).json({
    segmentos: (dados.segments || []).map((s) => ({
      inicio: s.start, fim: s.end, texto: s.text, semFala: s.no_speech_prob,
      confianca: s.avg_logprob, compressao: s.compression_ratio,
    })),
    palavras: (dados.words || []).map((p) => ({ palavra: p.word, inicio: p.start, fim: p.end })),
  });
}

const PEDIDO_GEMINI = `Este é um trecho de uma música. Transcreva a letra CANTADA, exatamente como cantada, no idioma original.
Divida em versos curtos (uma linha de cifra cada, no máximo ~40 caracteres).
Para cada verso, informe o segundo em que começa e termina dentro deste trecho (números em segundos, com uma casa decimal, ex.: 12.5).
Não inclua trechos instrumentais, nomes de seções, descrições ou comentários. Não invente letra.
Se não houver voz cantada, devolva uma lista vazia.`;

function pedirGemini(modelo, audio, semPensar) {
  return fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      signal: AbortSignal.timeout(55000),
      body: JSON.stringify({
        contents: [{
          parts: [
            { inline_data: { mime_type: 'audio/wav', data: audio } },
            { text: PEDIDO_GEMINI },
          ],
        }],
        generationConfig: {
          temperature: 0,
          // Transcrever não precisa de "raciocínio": desligar deixa bem mais rápido
          ...(semPensar ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                inicio: { type: 'NUMBER' },
                fim: { type: 'NUMBER' },
                texto: { type: 'STRING' },
              },
              required: ['inicio', 'fim', 'texto'],
            },
          },
        },
      }),
    }
  );
}

async function comGemini(audio, res) {
  // O modelo pode ser trocado na Vercel (GEMINI_MODEL) sem mexer no código
  let modelo = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  let r = await pedirGemini(modelo, audio, true);
  let dados = await r.json();
  if (r.status === 404 && !process.env.GEMINI_MODEL) {
    // Modelo aposentado: usa o "flash" mais recente
    modelo = 'gemini-flash-latest';
    r = await pedirGemini(modelo, audio, true);
    dados = await r.json();
  }
  if (r.status === 400 && /think/i.test(JSON.stringify(dados))) {
    // Modelo que não aceita desligar o raciocínio: tenta de novo sem essa opção
    r = await pedirGemini(modelo, audio, false);
    dados = await r.json();
  }
  console.log(`letra: gemini ${modelo} status ${r.status}`);
  if (r.status === 429) {
    return res.status(429).json({ erro: 'Limite grátis do Gemini atingido. Tente de novo em alguns minutos.' });
  }
  if (r.status === 503 || r.status === 500) {
    return res.status(503).json({ erro: 'O Gemini está sobrecarregado agora. Tente de novo em alguns minutos.' });
  }
  if (!r.ok) {
    return res.status(502).json({ erro: `Transcrição (Gemini): ${(dados.error && dados.error.message) || 'erro desconhecido'}` });
  }
  const candidato = dados.candidates?.[0];
  const motivo = candidato?.finishReason || dados.promptFeedback?.blockReason;
  const texto = candidato?.content?.parts?.map((p) => p.text || '').join('') || '';
  console.log(`letra: gemini fim=${motivo} ${texto.length} caracteres`);
  if (!texto && (motivo === 'RECITATION' || motivo === 'BLOCKLIST' || motivo === 'SAFETY' || motivo === 'PROHIBITED_CONTENT')) {
    return res.status(422).json({ erro: 'O Gemini não transcreve letras protegidas por direitos autorais.' });
  }
  let versos;
  try {
    versos = JSON.parse(texto || '[]');
  } catch {
    versos = [];
  }
  // Aceita lista direta ou objeto que contém a lista
  if (!Array.isArray(versos) && versos && typeof versos === 'object') {
    versos = Object.values(versos).find(Array.isArray) || [];
  }
  const segmentos = (Array.isArray(versos) ? versos : [])
    .map((v) => ({
      inicio: tempo(v && (v.inicio ?? v.start)),
      fim: tempo(v && (v.fim ?? v.end)),
      texto: v && (v.texto ?? v.text ?? v.line),
    }))
    .filter((v) => typeof v.texto === 'string' && v.texto.trim() && Number.isFinite(v.inicio))
    .map((v) => ({ ...v, fim: Math.max(Number.isFinite(v.fim) ? v.fim : 0, v.inicio + 0.5) }));
  return res.status(200).json({
    segmentos,
    palavras: [], // o Gemini não dá o tempo de cada palavra; a cifra distribui os acordes ao longo da frase
  });
}

// Aceita 12.5, "12.5" ou "0:12.5"
function tempo(v) {
  if (typeof v === 'number') return v;
  if (typeof v !== 'string') return NaN;
  const m = /^(?:(\d+):)?(\d+(?:[.,]\d+)?)$/.exec(v.trim());
  return m ? Number(m[1] || 0) * 60 + Number(m[2].replace(',', '.')) : NaN;
}
