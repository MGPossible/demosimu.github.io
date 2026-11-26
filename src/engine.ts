import { C, N_SOLUTE, cIn, dVdt, equilibrium, step, turgor, type CellType, type State } from './model';

export type ShapeMode = 'auto' | 'concave' | 'convex';
interface Ion { x: number; y: number; s: 1 | -1 }
const N_IN = 44; // Teilchen innen: Stoffmenge konstant, Dichte ∝ 1/(V - Vb) = Konzentration
const N_PTS = 96;

function inPoly(p: number[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if ((p[i + 1] > y) !== (p[j + 1] > y) && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
  }
  return c;
}

/** Superellipse |x|^p + |y|^p = 1 (p=4 ≈ Zellwand, p=2 Ellipse, p<2 konkave Seiten), skaliert auf die Fläche `area`. */
function shape(p: number, aspect: number, cx: number, cy: number, area: number, wob = 0): number[] {
  const pts: number[] = [], e = 2 / p;
  for (let i = 0; i < N_PTS; i++) {
    const t = (i / N_PTS) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), r = 1 + wob * Math.sin(10 * t);
    pts.push(Math.sign(c) * Math.abs(c) ** e * aspect * r, Math.sign(s) * Math.abs(s) ** e * r);
  }
  let A = 0;
  for (let i = 0; i < N_PTS; i++) { const j = (i + 1) % N_PTS; A += pts[2 * i] * pts[2 * j + 1] - pts[2 * j] * pts[2 * i + 1]; }
  const k = Math.sqrt(area / (Math.abs(A) / 2));
  return pts.map((v, i) => (i % 2 ? cy : cx) + v * k);
}

/** Formexponent: Konkav = Protoplast bleibt an Wandpunkten haften (Hecht'sche Fäden); Konvex = vollständig abgerundet. */
function exponent(type: CellType, v: number, mode: ShapeMode): number {
  if (type === 'animal') return 2;
  if (v >= 1) return 4;
  if (mode === 'convex') return 4 - 2 * Math.min(1, (1 - v) / 0.1);
  const pc = 4 - 2.5 * Math.min(1, (1 - v) / 0.15);
  if (mode === 'concave') return pc;
  const g = Math.min(1, Math.max(0, (0.85 - v) / 0.25)); // auto: erst konkav, bei starker Plasmolyse konvex
  return pc + (2 - pc) * g;
}

export class Engine {
  type: CellType = 'plant'; cOut = 0; mode: ShapeMode = 'auto'; calm = false; W = 600; H = 400;
  st: State = { v: 1, t: 0, lysed: false };
  hist: number[] = [];
  private inP: Ion[] = []; private outP: Ion[] = []; private poly: number[] = []; private free: number[] = []; private lastH = 0;

  private a0(): number { const s = Math.min(this.W, this.H); return (this.type === 'plant' ? 0.3 : 0.24) * s * s; }
  private geom(): void {
    const v = this.st.v, a = this.a0(), asp = this.type === 'plant' ? 1.3 : 1, p = exponent(this.type, v, this.mode);
    const wob = this.type === 'animal' ? Math.max(0, Math.min(0.08, (0.9 - v) * 0.2)) : 0;
    this.poly = shape(p, asp, this.W / 2, this.H / 2, Math.min(v, this.type === 'plant' ? 1 : 9) * a, wob);
    this.free = shape(p, asp, this.W / 2, this.H / 2, (v - C.vb) * a, wob);
  }
  private spot(inside: boolean, s: 1 | -1): Ion {
    for (let k = 0; k < 300; k++) {
      const x = 6 + Math.random() * (this.W - 12), y = 6 + Math.random() * (this.H - 12);
      if (inPoly(inside ? this.free : this.poly, x, y) === inside) return { x, y, s };
    }
    return { x: this.W / 2, y: this.H / 2, s };
  }
  private seed(): void {
    this.geom(); this.outP = []; this.inP = [];
    for (let i = 0; i < N_IN; i++) this.inP.push(this.spot(true, i % 2 ? 1 : -1));
  }
  reset(): void { this.st = { v: equilibrium(this.type, 2 * this.cOut), t: 0, lysed: false }; this.hist = [this.st.v]; this.lastH = 0; this.seed(); }
  resize(w: number, h: number): void { this.W = w; this.H = h; this.seed(); }

  tick(dt: number): void {
    this.st = step(this.type, this.st, 2 * this.cOut, dt); // Außenosmolalität = 2 · c(NaCl) (i = 2, ideal)
    if (this.st.t - this.lastH >= 0.25) { this.lastH = this.st.t; this.hist.push(this.st.v); if (this.hist.length > 240) this.hist.shift(); }
  }

  update(move: boolean): void {
    this.geom();
    const stp = this.calm ? 0.4 : 1.6, a = this.a0();
    const want = Math.min(700, Math.round(((2 * this.cOut) / C.c0) * (N_IN / ((1 - C.vb) * a)) * (this.W * this.H - Math.min(this.st.v, this.type === 'plant' ? 1 : 9) * a)));
    while (this.outP.length < want) this.outP.push(this.spot(false, this.outP.length % 2 ? 1 : -1));
    if (this.outP.length > want) this.outP.length = want;
    if (!move) return;
    for (const q of this.inP) this.move(q, this.free, true, stp);
    for (const q of this.outP) this.move(q, this.poly, false, stp);
  }
  private move(q: Ion, poly: number[], inside: boolean, st: number): void {
    const x = q.x + (Math.random() - 0.5) * 2 * st, y = q.y + (Math.random() - 0.5) * 2 * st;
    if (x > 5 && x < this.W - 5 && y > 5 && y < this.H - 5 && inPoly(poly, x, y) === inside) { q.x = x; q.y = y; return; }
    if (inPoly(poly, q.x, q.y) !== inside) {
      if (inside) { q.x += (this.W / 2 - q.x) * 0.1; q.y += (this.H / 2 - q.y) * 0.1; }
      else { const n = this.spot(false, q.s); q.x = n.x; q.y = n.y; }
    }
  }

  snapshot() {
    const v = this.st.v, rate = this.st.lysed ? 0 : dVdt(this.type, v, 2 * this.cOut);
    return { v, t: this.st.t, ci: cIn(v), co: 2 * this.cOut, P: turgor(this.type, v), rate, lysed: this.st.lysed, hist: this.hist.slice(), n: N_SOLUTE };
  }

  draw(g: CanvasRenderingContext2D, dpr: number): void {
    const { W, H } = this, plant = this.type === 'plant', cx = W / 2, cy = H / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#12313f'; g.fillRect(0, 0, W, H);
    g.fillStyle = `rgba(88,166,214,${0.04 + 0.12 * Math.min(1, this.cOut / 400)})`; g.fillRect(0, 0, W, H); // Mediumfarbe ∝ Konzentration
    const path = (p: number[]) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); };
    let wall: number[] = [];
    if (plant) {
      wall = shape(4, 1.3, cx, cy, this.a0() * 1.03);
      path(wall); g.lineWidth = 9; g.strokeStyle = '#c9892b'; g.stroke();
    }
    path(this.poly);
    g.fillStyle = plant ? 'rgba(76,160,120,0.30)' : 'rgba(232,130,110,0.30)'; g.fill();
    g.lineWidth = 2; g.strokeStyle = '#d7e8ee'; g.stroke();
    if (plant && this.st.v < 1 && exponent('plant', this.st.v, this.mode) < 3) { // Hecht'sche Fäden an den Ecken
      g.lineWidth = 1.2; g.strokeStyle = '#d7e8ee'; g.beginPath();
      for (const i of [12, 36, 60, 84]) { g.moveTo(this.poly[2 * i], this.poly[2 * i + 1]); g.lineTo(wall[2 * i], wall[2 * i + 1]); }
      g.stroke();
    }
    const dot = (q: Ion, col: string) => {
      g.fillStyle = col; g.beginPath(); g.arc(q.x, q.y, 4.5, 0, 6.283); g.fill();
      g.strokeStyle = '#0b1a22'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(q.x - 2, q.y); g.lineTo(q.x + 2, q.y);
      if (q.s > 0) { g.moveTo(q.x, q.y - 2); g.lineTo(q.x, q.y + 2); } g.stroke();
    };
    for (const q of this.inP) dot(q, q.s > 0 ? '#ffd166' : '#f78c6b'); // K⁺ / A⁻
    for (const q of this.outP) dot(q, q.s > 0 ? '#6ec1ff' : '#9be8b0'); // Na⁺ / Cl⁻
    if (this.st.lysed) { g.fillStyle = '#fff'; g.font = '600 16px system-ui'; g.textAlign = 'center'; g.fillText('Zelle geplatzt', cx, 24); }
  }
}
