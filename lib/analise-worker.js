// Roda em segundo plano (Web Worker) para a página não travar.
// Recebe o áudio (mono, 44,1 kHz) e devolve tom, BPM e acordes por batida.
// Usa a biblioteca Essentia.js (análise musical, roda no próprio aparelho).
import { EssentiaWASM } from 'https://cdn.jsdelivr.net/npm/essentia.js@0.1.3/dist/essentia-wasm.es.js';
import Essentia from 'https://cdn.jsdelivr.net/npm/essentia.js@0.1.3/dist/essentia.js-core.es.js';

const TAXA = 44100;

self.onmessage = ({ data }) => {
  try {
    const e = new Essentia(EssentiaWASM);
    const amostras = data.amostras;
    const sinal = e.arrayToVector(amostras);

    self.postMessage({ tipo: 'progresso', texto: 'Detectando o tom…' });
    const tom = e.KeyExtractor(sinal, true, 4096, 4096, 12, 3500, 60, 25, 0.2, 'bgate', TAXA);

    self.postMessage({ tipo: 'progresso', texto: 'Detectando o ritmo…' });
    const ritmo = e.RhythmExtractor2013(sinal, 208, 'multifeature', 40);

    // Perfil de notas (HPCP) quadro a quadro, para achar os acordes
    const quadros = e.FrameGenerator(amostras, 4096, 2048);
    const perfis = new e.module.VectorVectorFloat();
    const total = quadros.size();
    for (let i = 0; i < total; i++) {
      if (i % 200 === 0) {
        self.postMessage({ tipo: 'progresso', texto: `Detectando acordes… ${Math.round((i / total) * 100)}%` });
      }
      const janela = e.Windowing(quadros.get(i), true, 4096, 'blackmanharris62');
      const espectro = e.Spectrum(janela.frame, 4096);
      const picos = e.SpectralPeaks(espectro.spectrum, 0, 5000, 100, 40, 'magnitude', TAXA);
      const hpcp = e.HPCP(picos.frequencies, picos.magnitudes, true, 500, 8, 5000, false, 40,
        true, 'unitMax', 440, TAXA, 12, 'cosine', 1);
      perfis.push_back(hpcp.hpcp);
    }
    const acordes = e.ChordsDetectionBeats(perfis, ritmo.ticks, 'interbeat_median', 2048, TAXA);

    const lista = [];
    for (let i = 0; i < acordes.chords.size(); i++) lista.push(acordes.chords.get(i));

    self.postMessage({
      tipo: 'pronto',
      tom: tom.key,
      escala: tom.scale,
      bpm: Math.round(ritmo.bpm),
      batidas: Array.from(e.vectorToArray(ritmo.ticks)),
      acordes: lista,
    });
  } catch (err) {
    self.postMessage({ tipo: 'erro', texto: String((err && err.message) || err) });
  }
};
