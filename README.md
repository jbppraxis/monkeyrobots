# Monkey Robots Arcade

En statisk retro-spilportal bygget med TypeScript, Phaser 4 og Vite. Der er ingen backend eller eksterne runtime-API'er.

## Kom i gang

Brug Node.js 24 LTS (Node 22.12 eller nyere understøttes også) og npm:

```sh
npm ci
npm run dev
```

Åbn adressen, som Vite viser i terminalen. `npm run build` typekontrollerer og bygger til `dist`, og `npm run preview` viser produktionsbygget lokalt. Kør de automatiske regler-tests med `npm test`.

## Paperboy Retro

- **Venstre/højre-pil:** Styr cyklen.
- **Mellemrum:** Kast en avis mod den nærmeste side af vejen. Kast, når du er ud for en postkasse.
- **Escape:** Pause/genoptag. Der findes også en synlig pauseknap.
- **Touch:** Brug knapperne under spillet til bevægelse og kast.

Ram postkasser for point, undgå forhindringer, og gennemfør ruten, før du løber tør for liv. Spillet kan genstartes efter både sejr og Game Over. Lyd kan slås til og fra.

Grafikken er skabt specifikt til projektet: previewet er en lokal SVG, og spillets pixelgrafik og korte lyde genereres i browseren. Original grafik og lyd fra Paperboy er ikke anvendt. **Paperboy Retro er en arbejdstitel**, som bør vurderes før offentlig lancering.

## Tilføj et spil

Tilføj et selvstændigt modul under `src/games` med en `mount(container)`-funktion, som returnerer et objekt med `destroy()`. Funktionen skal rydde spilets canvas, lyttere og øvrige ressourcer op. Registrér spillets id, navn, beskrivelse, preview, status og lazy import i `src/games.ts`. Status `coming-soon` viser et kort uden en Play-knap.

## GitHub Pages

Workflowet `.github/workflows/deploy.yml` bygger ved push til `main` og bruger GitHubs officielle Pages-actions. Brug et godkendt **offentligt** repository til gratis GitHub Pages, og vælg **Settings → Pages → Build and deployment → Source → GitHub Actions**. Offentliggørelse af et eksisterende privat repository kræver særskilt godkendelse.

Workflowet bygger med base path `/` til det tilknyttede domæne `monkeyrobots.dk`. Hvis siden senere udgives direkte på `https://<ejer>.github.io/<repository>/` uden et custom domæne, skal workflowets base path ændres til `/<repository>/`. Navigationen bruger hash-links, så direkte spillinks også fungerer på statisk hosting.

For at teste et projekt-repositories base path lokalt:

```powershell
$env:VITE_BASE_PATH = '/mit-repository/'
npm run build
npm run preview
```

Åbn derefter den viste adresse med `/mit-repository/` tilføjet, og kontrollér portal, spil og assets. Fjern miljøvariablen igen med `Remove-Item Env:VITE_BASE_PATH`. Et succesfuldt lokalt build er ikke en bekræftelse på, at Pages-deployment er kørt.

Browser-smoketests bruger Playwright og et produktionsbuild under en base path:

```powershell
npx playwright install chromium
$env:VITE_BASE_PATH = '/retro-arcade/'
npm run build
npm run test:browser
Remove-Item Env:VITE_BASE_PATH
```
