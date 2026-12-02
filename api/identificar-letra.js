// POST /api/identificar-letra   corpo: { frases: ["trecho transcrito", ...], audio?: "<WAV base64 de ~20s>" }
// Plano C do reconhecimento, quando a AudD não reconhece o áudio:
//  1) o Gemini (se houver chave) OUVE o trecho e lê as frases transcritas, e dá um palpite;
//  2) um modelo de linguagem do Groq (se houver chave) dá outro palpite só pelas frases;
//  3) cada palpite é conferido no LRCLIB: "confirmado" se várias frases baterem com a letra.
// Sem confirmação, devolve o melhor palpite para a pessoa conferir.
import { lerPalpite, conferirLetra, tokens } from '../lib/lrc.js';

const PEDIDO = (frases, temAudio) => `${temAudio ? 'Ouça este trecho de música.' : ''}
${frases.length
    ? `Estas frases foram transcritas automaticamente do trecho cantado (podem ter erros):\n${frases.map((f) => `- ${f}`).join('\n')}`
    : 'Não foi possível transcrever a letra; use só o áudio.'}

A música pode estar em qualquer idioma (português, inglês, japonês, coreano, espanhol…).
Qual é a música? Responda APENAS com JSON no formato
{"artista": "...", "musica": "...", "artista_alt": "...", "musica_alt": "...", "confianca": 0.0 a 1.0}.
"artista" e "musica": o nome original, na escrita original (ex.: em japonês, com kanji/kana).
"artista_alt" e "musica_alt": o mesmo nome em letras latinas (romaji, romanização ou título em inglês), se existir; senão, repita.
Use o artista mais conhecido que gravou a música. Se não souber, responda {"artista": "", "musica": "", "confianca": 0}.`;

async function perguntarGemini(frases, audio) {
  const modelos = [process.env.GEMINI_MODEL, 'gemini-2.5-flash', 'gemini-flash-latest'].filter(Boolean);
  const parts = [...(audio ? [{ inline_data: { mime_type: 'audio/wav', data: audio } }] : []), { text: PEDIDO(frases, !!audio) }];
  let ultimoErro = '';
  for (const modelo of [...new Set(modelos)]) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      signal: AbortSignal.timeout(30000),
      body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }),
    });
    const d = await r.json().catch(() => ({}));
    if (r.status === 404) { ultimoErro = `modelo ${modelo} indisponível`; continue; }
    if (!r.ok) throw new Error(r.status === 429 || r.status === 503 ? 'Gemini ocupado ou sem cota' : `Gemini ${r.status}`);
    return d.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  }
  throw new Error(ultimoErro || 'Gemini indisponível');
}

async function perguntarGroq(frases) {
  const modelos = [process.env.GROQ_MODELO_TEXTO, 'llama-3.3-70b-versatile', 'llama-3.1-8b-instant'].filter(Boolean);
  for (const model of [...new Set(modelos)]) {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        model, temperature: 0, response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: PEDIDO(frases, false) }],
      }),
    });
    if (r.status === 404 || r.status === 400) { console.log(`identificar-letra: modelo ${model} indisponível (${r.status})`); continue; }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 429 ? 'Groq sem cota agora' : `Groq ${r.status}`);
    return d.choices?.[0]?.message?.content || '';
  }
  throw new Error('nenhum modelo do Groq disponível');
}

async function buscarLetras(params) {
  const r = await fetch(`https://lrclib.net/api/search?${new URLSearchParams(params)}`, {
    headers: { 'User-Agent': 'achar-cifra (app pessoal)' },
    signal: AbortSignal.timeout(10000),
  });
  return r.ok ? r.json() : [];
}

// Procura a letra pelo nome original e pelos alternativos (ex.: japonês e romaji)
async function candidatos(palpite) {
  const nomes = [{ artista: palpite.artista, musica: palpite.musica }, ...palpite.alternativas];
  const buscas = [];
  for (const n of nomes) buscas.push({ track_name: n.musica, artist_name: n.artista });
  for (const n of nomes) buscas.push({ track_name: n.musica });
  const vistos = new Set(), lista = [];
  for (const b of buscas) {
    for (const r of (await buscarLetras(b).catch(() => [])).slice(0, 5)) {
      if (vistos.has(r.id)) continue;
      vistos.add(r.id);
      lista.push(r);
    }
    if (lista.length >= 8) break;
  }
  return lista;
}

// Confere um palpite: quantas frases batem com a letra; devolve o nome como está no LRCLIB
async function conferir(palpite, frases) {
  if (!frases.length) return { ...palpite, conferidas: 0, confirmado: false };
  let melhor = 0, registro = null;
  for (const r of await candidatos(palpite)) {
    const n = conferirLetra(frases, r.plainLyrics || r.syncedLyrics);
    if (n > melhor) { melhor = n; registro = r; }
  }
  const confirmado = melhor >= 2 || (melhor >= 1 && frases.length <= 2);
  const nome = confirmado && registro && registro.trackName
    ? { artista: registro.artistName || palpite.artista, musica: registro.trackName }
    : { artista: palpite.artista, musica: palpite.musica };
  return { ...palpite, ...nome, conferidas: melhor, confirmado };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Use POST.' });
  const corpo = req.body || {};
  // Frase com pelo menos 3 palavras (ou 3 pares de caracteres, em japonês/chinês/coreano)
  const frases = (corpo.frases || []).map((f) => String(f).trim()).filter((f) => tokens(f).length >= 3).slice(0, 15);
  const audio = typeof corpo.audio === 'string' && corpo.audio.length > 1000 ? corpo.audio : null;
  const temGemini = !!process.env.GEMINI_API_KEY, temGroq = !!process.env.GROQ_API_KEY;
  if (!audio && frases.length < 2) {
    return res.status(422).json({ erro: 'Não deu para ouvir letra suficiente.', detalhe: 'a transcrição não pegou frases cantadas' });
  }

  const motivos = [];
  const palpites = [];
  // 1) Gemini: ouve o áudio e lê as frases
  if (temGemini) {
    try {
      const p = lerPalpite(await perguntarGemini(frases, audio));
      if (p) palpites.push({ ...p, fonte: 'gemini' }); else motivos.push('o Gemini não reconheceu');
    } catch (e) { motivos.push(`Gemini: ${e.message}`); }
  }
  // 2) Groq: só pelas frases (segunda opinião)
  if (temGroq && frases.length >= 2) {
    try {
      const p = lerPalpite(await perguntarGroq(frases));
      if (p) palpites.push({ ...p, fonte: 'groq' }); else motivos.push('o Groq não reconheceu');
    } catch (e) { motivos.push(`Groq: ${e.message}`); }
  } else if (!frases.length) {
    motivos.push('a transcrição não pegou frases cantadas');
  }
  if (!temGemini && !temGroq) motivos.push('sem chave do Gemini ou do Groq');

  console.log('identificar-letra:', frases.length, 'frases;', palpites.map((p) => `${p.fonte}: ${p.artista} — ${p.musica} (${p.confianca})`).join(' | ') || 'sem palpites', motivos.join('; '));
  if (!palpites.length) {
    return res.status(404).json({ erro: 'Não consegui reconhecer a música.', detalhe: motivos.join('; ') || 'nenhum palpite' });
  }

  try {
    const conferidos = [];
    for (const p of palpites) conferidos.push(await conferir(p, frases).catch(() => ({ ...p, conferidas: 0, confirmado: false })));
    // Melhor: confirmado com mais frases; senão, o de maior confiança (o Gemini ouviu o áudio, então desempata)
    conferidos.sort((a, b) => (b.confirmado - a.confirmado) || (b.conferidas - a.conferidas)
      || (b.confianca - a.confianca) || ((b.fonte === 'gemini') - (a.fonte === 'gemini')));
    const m = conferidos[0];
    console.log(`identificar-letra: escolhido ${m.fonte} (${m.conferidas} frases conferem)`);
    return res.status(200).json({ artista: m.artista, musica: m.musica, confirmado: m.confirmado, fonte: m.fonte, frasesConferidas: m.conferidas });
  } catch (e) {
    return res.status(502).json({ erro: 'Falha ao conferir o palpite.', detalhe: e.message });
  }
}
