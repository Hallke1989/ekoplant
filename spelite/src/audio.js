// Visa skaņa sintezēta — bez failiem.
export class Sound {
  constructor() { this.on = true; }
  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.ctx = new A();
    this.master = c.createGain(); this.master.gain.value = this.on ? 0.55 : 0;
    const comp = c.createDynamicsCompressor(); this.master.connect(comp); comp.connect(c.destination);
    const n = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.engGain = c.createGain(); this.engGain.gain.value = 0;
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 500; this.lp.Q.value = 2;
    this.osc = [['sawtooth', 1, 0.5], ['square', 0.5, 0.35], ['sawtooth', 1.51, 0.16]].map(([t, k, g]) => {
      const o = c.createOscillator(), gg = c.createGain(); o.type = t; gg.gain.value = g; o.connect(gg); gg.connect(this.lp); o.start(); return [o, k];
    });
    this.lp.connect(this.engGain); this.engGain.connect(this.master);
    const loop = (type, f, q) => {
      const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = n; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0;
      s.connect(b); b.connect(g); g.connect(this.master); s.start(); return g;
    };
    this.skid = loop('bandpass', 1500, 5); this.wind = loop('lowpass', 700, 0.5); this.jet = loop('bandpass', 420, 0.8);
  }
  toggle() { this.on = !this.on; if (this.ctx) this.master.gain.value = this.on ? 0.55 : 0; return this.on; }
  quiet() { if (this.ctx) for (const g of [this.engGain, this.skid, this.wind, this.jet]) g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); }
  update(speed, gas, slip, air, boost) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = Math.abs(speed), gear = Math.min(4, Math.floor(s / 9.5)), r = air ? 0.95 : (s - gear * 9.5) / 9.5;
    const f = 46 + r * 62 + gear * 9 + (gas ? 8 : 0);
    for (const [o, k] of this.osc) o.frequency.setTargetAtTime(f * k, t, 0.05);
    this.lp.frequency.setTargetAtTime(280 + (gas ? 900 : 200) + r * 500, t, 0.06);
    this.engGain.gain.setTargetAtTime(gas ? 0.3 : 0.17, t, 0.06);
    this.skid.gain.setTargetAtTime(Math.min(0.35, slip * 0.35), t, 0.04);
    this.wind.gain.setTargetAtTime(air ? 0.4 : Math.min(0.2, s / 200), t, 0.15);
    this.jet.gain.setTargetAtTime(boost ? 0.6 : 0, t, 0.05);
  }
  burst(freq, dur, vol, type = 'lowpass') {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(freq, t); b.frequency.exponentialRampToValueAtTime(Math.max(50, freq * 0.15), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(b); b.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur);
  }
  tone(f0, f1, dur, vol, type = 'sine', at = 0) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur);
  }
  crash(k) { this.burst(1200 + k * 3500, 0.2 + k * 0.5, 0.25 + k * 0.8); this.tone(150, 45, 0.2 + k * 0.2, 0.3 + k * 0.5, 'triangle'); if (k > 0.3) { this.burst(6000, 0.35, k * 0.3, 'highpass'); this.tone(820, 610, 0.3, k * 0.08, 'square'); } }
  knock() { this.burst(900, 0.12, 0.3); this.tone(240, 110, 0.1, 0.2, 'triangle'); }
  boom() { this.burst(2600, 1.3, 1.3); this.tone(110, 28, 0.9, 1, 'sine'); }
  thud() { this.tone(100, 40, 0.25, 0.6); this.burst(400, 0.2, 0.4); }
  notes(list, type = 'triangle') { list.forEach((f, i) => this.tone(f, f, 0.2, 0.22, type, i * 0.075)); }
}
