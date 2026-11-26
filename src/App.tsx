import { useEffect, useRef, useState } from 'react';
import { C, stateLabel, type CellType } from './model';
import { Engine, type ShapeMode } from './engine';

type Snap = ReturnType<Engine['snapshot']>;
const nf = (d: number) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const f0 = nf(0), f2 = nf(2);
const DEF: Record<CellType, number> = { plant: 0, animal: 150 };

function Num(p: { id: string; label: string; unit: string; min: number; max: number; step: number; dec: number; value: number; onChange: (v: number) => void }) {
  const fmt = nf(p.dec);
  const [t, setT] = useState(fmt.format(p.value));
  useEffect(() => setT(fmt.format(p.value)), [p.value]); // eslint-disable-line react-hooks/exhaustive-deps
  const commit = () => {
    const n = parseFloat(t.trim().replace(',', '.')); // Komma und Punkt erlaubt
    if (Number.isFinite(n)) p.onChange(Math.min(p.max, Math.max(p.min, n))); else setT(fmt.format(p.value));
  };
  return (
    <div className="field">
      <label htmlFor={p.id + '-n'}>
        <span>{p.label}</span>
        <span><input id={p.id + '-n'} type="text" inputMode="decimal" value={t} onChange={(e) => setT(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} /> {p.unit}</span>
      </label>
      <input type="range" aria-label={p.label} min={p.min} max={p.max} step={p.step} value={p.value} onChange={(e) => p.onChange(+e.target.value)} />
    </div>
  );
}

function Chart({ s }: { s: Snap }) {
  const pts = s.hist.map((v, i) => `${(5 + (i / 239) * 290).toFixed(1)},${(100 - ((Math.min(v, 1.75) - 0.2) / 1.55) * 90).toFixed(1)}`).join(' ');
  const y1 = 100 - (0.8 / 1.55) * 90;
  return (
    <svg className="chart" viewBox="0 0 300 110" role="img" aria-label={`Verlauf des Zellvolumens, aktuell ${f2.format(s.v)} V₀`}>
      <line x1="5" x2="295" y1={y1} y2={y1} stroke="#6b8794" strokeDasharray="4 3" />
      <polyline points={pts} fill="none" stroke="#1f6f55" strokeWidth="2" />
      <text x="6" y="10" fontSize="8" fill="#123646">V/V₀ (gestrichelt: 1,0) – Zeitfenster 60 s</text>
    </svg>
  );
}

export default function App() {
  const cv = useRef<HTMLCanvasElement>(null);
  const [en] = useState(() => new Engine());
  const [type, setType] = useState<CellType>('plant');
  const [cOut, setCOut] = useState(DEF.plant);
  const [mode, setMode] = useState<ShapeMode>('auto');
  const [speed, setSpeed] = useState(1);
  const [run, setRun] = useState(true);
  const [snap, setSnap] = useState<Snap>(() => en.snapshot());
  const live = useRef({ run: true, speed: 1, dpr: 1 });
  live.current.run = run; live.current.speed = speed;

  useEffect(() => { en.cOut = cOut; en.mode = mode; }, [en, cOut, mode]);
  useEffect(() => { en.type = type; en.cOut = DEF[type]; setCOut(DEF[type]); en.reset(); setSnap(en.snapshot()); }, [en, type]);

  useEffect(() => {
    const c = cv.current!, g = c.getContext('2d')!;
    en.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fit = () => {
      const r = c.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); live.current.dpr = dpr;
      en.resize(r.width, r.height);
    };
    const ro = new ResizeObserver(fit); ro.observe(c); fit();
    let last = performance.now(), acc = 0, lastSnap = 0, raf = 0;
    const loop = (now: number) => {
      const d = Math.min(0.1, (now - last) / 1000); last = now;
      if (live.current.run) { // fester Simulationsschritt, entkoppelt von der Bildrate
        acc += d * live.current.speed; let n = 0;
        while (acc >= C.dt && n++ < 40) { en.tick(C.dt); acc -= C.dt; }
        if (n >= 40) acc = 0;
      }
      en.update(live.current.run); en.draw(g, live.current.dpr);
      if (now - lastSnap > 120) { lastSnap = now; setSnap(en.snapshot()); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [en]);

  const plant = type === 'plant', label = stateLabel(type, snap.v, snap.rate, snap.lysed);
  const reset = () => { en.cOut = DEF[type]; setCOut(DEF[type]); en.reset(); setSnap(en.snapshot()); };
  const mm = (osm: number) => f0.format(osm / 2); // mmol/L je Ionensorte (1:1-Elektrolyt)
  const ion = (bg: string, sign: string, name: string, where: string, c: string) => (
    <tr><td><span className="sw" style={{ background: bg }} aria-hidden="true">{sign}</span>{name}</td><td>{where}</td><td>{c} mmol/L</td></tr>
  );

  return (
    <>
      <header>
        <h1>Plasmolyse &amp; Deplasmolyse</h1>
        <p>Verändere die Salzkonzentration im Außenmedium und beobachte, wie Wasser durch die Membran wandert und die Ionenkonzentrationen sich verschieben.</p>
      </header>
      <main>
        <section className="stage" aria-label="Simulation">
          <canvas ref={cv} role="img" aria-label={`${plant ? 'Pflanzenzelle' : 'Tierzelle'}: ${label}. Volumen ${f2.format(snap.v)} V₀, Innenkonzentration ${f0.format(snap.ci)} mOsm/L, Außenkonzentration ${f0.format(snap.co)} mOsm/L.`} />
          <div className="card">
            <h2>Ionenkonzentrationen (je Ion)</h2>
            <table>
              <thead><tr><th>Ion</th><th>Ort</th><th>Konzentration</th></tr></thead>
              <tbody>
                {ion('#6ec1ff', '+', 'Na⁺', 'außen', mm(snap.co))}
                {ion('#9be8b0', '−', 'Cl⁻', 'außen', mm(snap.co))}
                {ion('#ffd166', '+', 'K⁺', 'innen', mm(snap.ci))}
                {ion('#f78c6b', '−', 'A⁻ (organ. Anionen)', 'innen', mm(snap.ci))}
              </tbody>
            </table>
          </div>
          <div className="card"><Chart s={snap} /></div>
        </section>
        <aside>
          <div className="card" style={{ marginTop: 0 }}>
            <p className="state" role="status" aria-live="polite">{label}</p>
            <dl>
              <dt>Volumen V/V₀</dt><dd>{f2.format(snap.v)}</dd>
              <dt>Osmolalität innen</dt><dd>{f0.format(snap.ci)} mOsm/L</dd>
              <dt>Osmolalität außen</dt><dd>{f0.format(snap.co)} mOsm/L</dd>
              <dt>Osmot. Druck innen π</dt><dd>{f2.format((snap.ci * C.RT) / 1000)} MPa</dd>
              {plant && (<><dt>Turgor P</dt><dd>{f2.format((snap.P * C.RT) / 1000)} MPa</dd></>)}
            </dl>
          </div>
          <div className="card">
            <h2>Zelltyp</h2>
            <div className="row">
              <button aria-pressed={plant} onClick={() => setType('plant')}>Pflanzenzelle</button>
              <button aria-pressed={!plant} onClick={() => setType('animal')}>Tierzelle</button>
            </div>
            <Num id="c" label="NaCl im Außenmedium" unit="mmol/L" min={0} max={400} step={5} dec={0} value={cOut} onChange={setCOut} />
            <div className="row">
              {[['Hypoton', 0], ['Isoton', 150], ['Hyperton', 300]].map(([n, v]) => (
                <button key={n} onClick={() => setCOut(v as number)}>{n} ({v})</button>
              ))}
            </div>
            {plant && (
              <div className="field">
                <label htmlFor="mode">Form der Plasmolyse</label>
                <select id="mode" value={mode} onChange={(e) => setMode(e.target.value as ShapeMode)} style={{ minHeight: 44 }}>
                  <option value="auto">Automatisch (konkav → konvex)</option>
                  <option value="concave">Konkav (Protoplast haftet an der Wand)</option>
                  <option value="convex">Konvex (Protoplast abgerundet)</option>
                </select>
              </div>
            )}
            <Num id="s" label="Geschwindigkeit" unit="×" min={0.25} max={4} step={0.25} dec={2} value={speed} onChange={setSpeed} />
            <div className="row">
              <button className="primary" onClick={() => setRun(!run)}>{run ? 'Pause' : 'Start'}</button>
              <button onClick={reset}>Zurücksetzen</button>
            </div>
          </div>
        </aside>
      </main>
      <details>
        <summary>Was passiert hier?</summary>
        <p>Die Membran lässt Wasser, aber keine Ionen passieren. Ist die Konzentration außen höher als innen (hyperton), strömt Wasser aus der Zelle: Die Tierzelle schrumpft, bei der Pflanzenzelle löst sich der Protoplast von der Zellwand (Plasmolyse). Im Spalt zwischen Wand und Protoplast befindet sich Außenlösung, denn die Zellwand ist für Ionen durchlässig. In hypotoner Lösung strömt Wasser ein: Die Pflanzenzelle wird turgeszent (Deplasmolyse bei Rückführung), die Tierzelle kann platzen.</p>
        <p><strong>Konkav</strong>: Der Protoplast haftet noch an einzelnen Wandpunkten, die Seiten wölben sich nach innen. <strong>Konvex</strong>: Er hat sich vollständig gelöst und rundet sich ab.</p>
      </details>
      <details>
        <summary>Modell und Grenzen</summary>
        <p>c<sub>innen</sub> = N / (V − V<sub>b</sub>) mit konstanter Stoffmenge N. Wasserfluss: dV/dt = k · (c<sub>innen</sub> − c<sub>außen</sub> − P), RK4 mit festem Zeitschritt von 0,01 s. Pflanze: P = ε · max(0, V − 1). Außen: c<sub>Osm</sub> = 2 · c(NaCl) (ideal, ohne Aktivitätskoeffizient). Die Zahlenwerte (V<sub>b</sub> = 0,15, k, ε, Platzgrenze 1,6 V₀) sind didaktisch gewählt. Die Teilchenbewegung ist eine Veranschaulichung; die Teilchenzahl innen ist konstant, die Dichte entspricht der Konzentration. Die konkave/konvexe Form ist eine geometrische Darstellung, kein mechanisches Modell der Hecht'schen Fäden.</p>
      </details>
      <details>
        <summary>Aufgaben zum Experimentieren</summary>
        <ol>
          <li>Pflanzenzelle: Bei welcher NaCl-Konzentration beginnt die Plasmolyse (Grenzplasmolyse)? Begründe mit den Osmolalitäten.</li>
          <li>Erhöhe die Konzentration auf 300 mmol/L und setze sie danach auf 0 zurück. Beschreibe die Deplasmolyse.</li>
          <li>Tierzelle: Vergleiche 0, 150 und 300 mmol/L. Warum gibt es keine Plasmolyse?</li>
        </ol>
      </details>
    </>
  );
}
