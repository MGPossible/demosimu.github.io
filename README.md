# Lysozym-Labor – Denaturierung und Renaturierung mit GdmCl

Interaktive, responsive 3D-Websimulation für den naturwissenschaftlichen Unterricht. Die Anwendung nutzt React, TypeScript, Vite und Three.js.

## Wissenschaftliche Grundlage

- **Protein:** nicht reduziertes Hühnereiweiß-Lysozym (HEWL), PDB **1LYZ**, Kette A, 129 Aminosäuren.
- **Native Referenz:** experimentelle Röntgenstruktur aus der RCSB Protein Data Bank (2,00 Å Auflösung).
- **Bedingungen des didaktischen Modells:** 20 °C, pH 4,5; die vier Disulfidbrücken bleiben erhalten.
- **Denaturierungsmittel:** Guanidiniumchlorid (GdmCl/GdnHCl), nicht Natriumchlorid.

Die 3D-Startkonformation wird aus den Cα-Koordinaten der PDB-Datei aufgebaut. Helices und Faltblätter werden aus den HELIX-/SHEET-Annotationen des PDB-Eintrags eingefärbt. Die Verformung bei steigender Konzentration ist ein kontinuierliches, parametrisches Lehrmodell – keine Molekulardynamik und keine experimentell bestimmten Zwischenstrukturen.

**Wichtig zu den Messanzeigen:** Die Kurve und die Kennzahlen sind normalisierte Modellindizes (0–100), keine gemessenen Populationsanteile. Die sigmoidale Übergangsfunktion ist illustrativ und nicht an eine bestimmte Lysozym-Messreihe angepasst. Aus der Studie von Shi et al. zur Renaturierung reduzierten Lysozyms wird keine Ausbeute auf das nicht reduzierte Modell übertragen. Ein willkürlicher irreversibler Verlustanteil wird nicht eingebaut.

## Starten

Voraussetzung: Node.js 20 oder neuer.

```bash
npm install
npm run prepare:structure
npm run dev
```

Für eine vollständige Produktions-Build-Ausgabe wird die originale PDB-Datei einmalig lokal bereitgestellt und validiert:

```bash
npm run prepare:structure
npm run validate:structure
npm run build
```

`npm run build` führt `prepare:structure` und `validate:structure` automatisch als Prebuild aus. Das Skript lädt die offizielle Datei von `https://files.rcsb.org/download/1LYZ.pdb` in `public/data/1LYZ.pdb`. Damit befindet sich die Strukturdatei im Build-Ordner `dist/data/1LYZ.pdb`; die veröffentlichte Anwendung benötigt zur Laufzeit keine RCSB-API und lädt keine Struktur von externen Diensten nach.

Falls der Download in einer Umgebung nicht möglich ist, kann die Datei manuell unter `public/data/1LYZ.pdb` abgelegt werden. Die App bietet zusätzlich eine lokale Dateiauswahl an. Sie zeigt keine erfundene Ersatzstruktur, wenn die originale Datei fehlt.

## Bedienung

- Konzentrationsregler: 0,00–8,00 mol/L, stufenlos; Maus und Touch.
- 3D-Navigation: Ziehen zum Rotieren, Mausrad bzw. Pinch zum Zoomen; Kamerazurücksetzung über die ↺-Schaltfläche.
- Native Referenz: transparente Überlagerung der nativen 1LYZ-Konformation.
- Strukturkomponenten: α-Helices, β-Faltblätter und Disulfidbrücken einzeln ein-/ausblendbar.
- Wiedergabe, Pause, Reset und Animationsgeschwindigkeit.
- Interaktive Modellkurve und Strukturindikatoren.

## GitHub Pages

Das Repository enthält einen GitHub-Actions-Workflow unter `.github/workflows/deploy.yml`. Nach dem Push auf `main` lädt der Workflow die lokale PDB-Ressource, validiert 129 Cα-Residuen und baut die Website. In den Repository-Einstellungen unter **Settings → Pages** muss als Quelle **GitHub Actions** ausgewählt sein.

## Grenzen und Modellannahmen

1. Die native Ausgangsstruktur ist experimentell; Zwischenkonformationen werden didaktisch deformiert.
2. Die parametrische Verformung erhält eine zusammenhängende Cα-Kette und koppelt die Bewegung über Disulfid-verknüpfte Cysteinreste. Sie löst aber keine atomaren Kräfte, solventen Effekte oder Faltungskinetik.
3. Die Übergangskurve ist nicht linear, aber auch kein fit an experimentelle Daten. Die genaue Denaturierung hängt von Protein-, Puffer-, pH-, Temperatur- und Konzentrationsbedingungen ab.
4. Die 2018er Lysozym-Studie beschreibt eine Aktivitätsabnahme bei GdmCl-Konzentrationen unter 4 M, obwohl die native Faltung dabei nicht zwingend signifikant gestört ist. Enzymaktivität und strukturelle Entfaltung sind deshalb nicht gleichzusetzen.
5. Die 2001er Renaturierungsstudie untersuchte denaturiertes, **reduziertes** Lysozym; ihre Ausbeuten sind nicht unmittelbar auf das hier verwendete nicht reduzierte Protein übertragbar.

## Quellen

- RCSB PDB 1LYZ: <https://www.rcsb.org/structure/1LYZ>
- Contrasting Effects of Guanidinium Chloride and Urea on the Activity and Unfolding of Lysozyme, ACS Omega (2018): <https://doi.org/10.1021/acsomega.8b01911>
- Effect of Guanidinium Chloride Concentration on the Renaturation of Denatured Lysozyme (2001): <https://pubmed.ncbi.nlm.nih.gov/12040421/>
- Kinetics of secondary structure recovery during refolding of reduced hen egg white lysozyme (1997): <https://pubmed.ncbi.nlm.nih.gov/9312083/>
