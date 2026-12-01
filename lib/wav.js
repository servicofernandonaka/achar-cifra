// Converte amostras de áudio (Float32, mono) em um arquivo WAV 16-bit.
// Usado no navegador para mandar um trecho curto e leve para o reconhecimento.
export function codificarWav(amostras, taxa) {
  const buffer = new ArrayBuffer(44 + amostras.length * 2);
  const v = new DataView(buffer);
  const escrever = (pos, txt) => { for (let i = 0; i < txt.length; i++) v.setUint8(pos + i, txt.charCodeAt(i)); };

  escrever(0, 'RIFF');
  v.setUint32(4, 36 + amostras.length * 2, true);
  escrever(8, 'WAVE');
  escrever(12, 'fmt ');
  v.setUint32(16, 16, true);       // tamanho do bloco fmt
  v.setUint16(20, 1, true);        // PCM
  v.setUint16(22, 1, true);        // mono
  v.setUint32(24, taxa, true);
  v.setUint32(28, taxa * 2, true); // bytes por segundo
  v.setUint16(32, 2, true);        // bytes por amostra
  v.setUint16(34, 16, true);       // bits
  escrever(36, 'data');
  v.setUint32(40, amostras.length * 2, true);

  for (let i = 0; i < amostras.length; i++) {
    const s = Math.max(-1, Math.min(1, amostras[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(buffer);
}

export function paraBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

// Escolhe qual trecho mandar: de arquivo inteiro, pega 15s a partir de ~30% da música
// (costuma cair no refrão/meio, mais fácil de reconhecer que a introdução).
export function escolherTrecho(duracao, segundos = 15, posicao = 0.3) {
  if (duracao <= segundos) return { inicio: 0, fim: duracao };
  const inicio = Math.min(duracao * posicao, duracao - segundos);
  return { inicio, fim: inicio + segundos };
}

// Ajusta o volume para o pico ficar em `alvo` (gravações de microfone costumam sair baixas)
export function normalizarVolume(amostras, alvo = 0.9) {
  let pico = 0;
  for (let i = 0; i < amostras.length; i++) pico = Math.max(pico, Math.abs(amostras[i]));
  if (pico < 1e-4) return amostras; // silêncio: não há o que fazer
  const ganho = alvo / pico;
  return amostras.map((v) => v * ganho);
}
