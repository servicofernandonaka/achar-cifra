// Metrônomo preciso: agenda os cliques no relógio do Web Audio (não atrasa mesmo com a tela ocupada).
// aoBater(n, t) é chamado na hora de cada batida (n = 0, 1, 2…); aoTerminar(t) depois da última,
// com o momento em que cairia a próxima batida (usado na contagem "1, 2, 3, 4" antes da música).

export class Metronomo {
  constructor(contexto) {
    this.contexto = contexto; // função que devolve o AudioContext
    this.geracao = 0;
    this.rodando = false;
  }

  iniciar({ bpm, compasso = 4, batidas = Infinity, som = true, aoBater, aoTerminar }) {
    this.parar();
    const ctx = this.contexto();
    if (ctx.state === 'suspended') ctx.resume();
    Object.assign(this, { ctx, bpm, compasso, limite: batidas, som, aoBater, aoTerminar });
    this.n = 0;
    this.proximo = ctx.currentTime + 0.12;
    this.rodando = true;
    const g = ++this.geracao;
    this.timer = setInterval(() => this.agendar(g), 25);
    this.agendar(g);
  }

  agendar(g) {
    while (this.rodando && g === this.geracao && this.proximo < this.ctx.currentTime + 0.15) {
      if (this.n >= this.limite) {
        const fim = this.proximo;
        this.rodando = false;
        clearInterval(this.timer);
        this.depois(fim, () => this.aoTerminar && this.aoTerminar(fim), g);
        return;
      }
      const t = this.proximo, n = this.n;
      if (this.som) this.clique(t, n % this.compasso === 0);
      this.depois(t, () => this.aoBater && this.aoBater(n, t), g);
      this.n++;
      this.proximo += 60 / this.bpm;
    }
  }

  // Executa fn no momento t do relógio de áudio (se o metrônomo não tiver sido parado/reiniciado)
  depois(t, fn, g) {
    setTimeout(() => { if (g === this.geracao) fn(); }, Math.max(0, (t - this.ctx.currentTime) * 1000));
  }

  clique(t, forte) {
    const o = this.ctx.createOscillator();
    const v = this.ctx.createGain();
    o.frequency.value = forte ? 1600 : 1000;
    v.gain.setValueAtTime(0, t);
    v.gain.linearRampToValueAtTime(forte ? 0.5 : 0.3, t + 0.002);
    v.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    o.connect(v);
    v.connect(this.ctx.destination);
    o.start(t);
    o.stop(t + 0.07);
  }

  mudarBpm(bpm) { this.bpm = bpm; }

  parar() {
    this.rodando = false;
    this.geracao++;
    clearInterval(this.timer);
  }
}
