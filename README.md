# Plasmolyse & Deplasmolyse – interaktive Simulation

Browser-Simulation (TypeScript, React, Vite) für den Unterricht: Pflanzen- und Tierzelle, Ionen als Teilchen mit angezeigter Konzentration (Na⁺, Cl⁻ außen; K⁺, A⁻ innen), Schieberegler und Zahlenfeld (Komma oder Punkt), konkave/konvexe Plasmolyse, Deplasmolyse, Start/Pause, Zurücksetzen, Geschwindigkeit, Volumenverlauf.

## Entwicklung
```
npm install
npm run dev      # Entwicklungsserver
npm test         # Unit-Tests des Modells (Vitest)
npm run build    # Typprüfung + Produktionsbuild nach dist/
```
## Deployment (GitHub Pages)
`.github/workflows/deploy.yml` baut bei Push auf `main` (Branch ggf. anpassen) und veröffentlicht `dist/`. In den Repository-Einstellungen unter *Pages* als Quelle „GitHub Actions“ wählen. `vite.config.ts` nutzt `base: './'` (relative Pfade, passt für Projekt-, Benutzerseiten und eigene Domain); optional `VITE_BASE=/REPO/`.

## Struktur
`src/model.ts` Berechnung (ohne UI) · `src/model.test.ts` Tests · `src/engine.ts` Zustand, Teilchen, Canvas-Zeichnung · `src/App.tsx` Oberfläche · `src/styles.css`

## Modell
- Van't-Hoff: π = c_Osm · R·T (R·T = 2,437 MPa·L/mol bei 20 °C); nur Wasser passiert die Membran, N (Stoffmenge innen) bleibt konstant.
- c_innen = N/(V − V_b); dV/dt = k·(c_innen − c_außen − P); P = ε·max(0, V − 1) (nur Pflanze); außen c_Osm = 2·c(NaCl).
- Tierzelle platzt didaktisch bei V > 1,6 V₀. Pflanze: V = 1 entspricht der Grenzplasmolyse (c_außen = 300 mOsm/L).
- Parameter (V_b, k, ε, Platzgrenze) sind didaktisch gewählt, keine Messwerte. Ideale Lösung ohne Aktivitätskoeffizienten; Form der Plasmolyse rein geometrisch.

## Stand der Prüfung
Quellen: Grundgleichungen sind Lehrbuchwissen (Van't-Hoff, Wasserpotenzial); konkrete Literaturangaben wurden noch **nicht** geprüft und fehlen deshalb. Reale Gerätetests (iPad Safari, Windows Edge/Chrome/Firefox) stehen aus.
