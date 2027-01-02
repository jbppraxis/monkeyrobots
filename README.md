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

## Gnome Wars

- **Venstre/højre-pil eller A/D:** Bevæg Santa gennem byen.
- **Pil ned:** Sæt dig på knæ; du kan stadig skyde og dukke dig for snemændenes snebolde.
- **Pil op:** Hop hen over fjender. Et nyt hop kræver, at du slipper pil op mellem hop.
- **Mellemrum:** Skyd i den retning, Santa vender.
- **Shift+L:** Snyd-genvej til næste område; på torvet starter den bosskampen.
- **Escape:** Pause/genoptag. Touchknapper kan bruges på mobil.
- Knytnæveslag rammer længere væk og lammer fjender kortvarigt, så de ikke kan angribe eller gøre skade.
- Snemænd kaster snebolde, og sure gamle damer kaster tasker med varierende retning og fart. Nogle grønne nisser spurter hurtigt mod Santa. Hop helt over en sprinter for at få den til at tabe et hjerte, hvis Santa mangler liv; hjerter kan ikke give mere end de oprindelige tre liv.
- Saml våben op for at aktivere dem og få ammunition. Når et våben løber tør, skifter Santa automatisk til det senest samlede våben med ammunition; knytnæverne er altid til rådighed.
- Besejr fjender for point, og nå enden af den snedækkede rute, før du løber tør for liv.

Spillets pixelgrafik, preview og 8-bit-lyde er originale og genereres lokalt eller i browseren.

Gnome Wars har tre områder: Main Street, Villa Road og Town Square. Med konstant fremdrift tager det cirka ét minut per område; Grinch King venter på torvet efter omtrent tre minutters spil. Bossen skifter mellem store snebolde, hop med chokbølger og ildkuglesalver, og hans angreb bliver hurtigere, når han mister liv.

## Gnome Karate

- **Venstre/højre-pil eller A/D:** Bevæg dig i dojoen.
- **Pil op eller W:** Hop.
- **Z:** Slå. **X:** Højt spark. **C:** Lavt spark. **V eller mellemrum:** Blokér.
- **Escape:** Pause/genoptag. På mobil bruges touchknapperne.
- **Shift + L:** Vind den aktive kamp og gå direkte til næste modstander uden bonusrunde. Virker ikke i pause, menuer eller bonusrunder; tast gentagelse ignoreres. Cheat giver ingen ekstra point og deaktiverer highscore for hele gennemspilningen.
- **Shift + B:** Testgenvej direkte til næste bonusrunde: først Snowball Catch, derefter Brick Breaker. Bruges den under Brick Breaker, gås der til finalen. Virker ikke på menu, i pause eller efter spillet; hele gennemspillet markeres som cheat uden highscore.

Turneringen har fem modstandere i samme jule-dojo: **Grinch → Snowman → Viking → Grandma → Evil Santa**. De har forskellige udseender, bevægelseshastigheder og kampstile med stigende sværhedsgrad. Vind ved at nå 3 point eller ved at føre, når 60-sekunders timeren løber ud. Uafgjort går til sudden death. Angreb skal ramme inden for rækkevidde og timing; blokering og velplacerede counters betyder noget. Efter et træf er den ramte kæmper beskyttet mod nye træf i 1,1 sekund.

Efter kamp 1 går du direkte videre til kamp 2. En normal sejr i kamp 2 giver 30 sekunders **Snowball Catch**: fang gaver og undgå snebolde. Kamp 3 går direkte videre til kamp 4, hvor en sejr giver **Brick Breaker**: tryk hurtigt på Space eller PUNCH i fire sekunder. Et speedometer viser kraften; 16 gyldige tryk knuser alle 8 sten og giver 800 bonuspoint. Holdte taster tæller kun én gang. Finalen mod Evil Santa går derefter direkte til mesterskabs- og præmieskærmen.

**SKIP BONUS ROUND** afslutter begge bonusspil og beholder kun allerede optjente bonuspoint. Efter en afsluttet bonus eller et direkte kamplevel vises resultatet og næste modstander; tryk **NEXT MATCH** for at fortsætte. Et nederlag afslutter turneringen. Samlet score er spillerens kamppoint × 1000 plus bonuspoint, inklusive kamppoint fra et nederlag. Highscore gemmes lokalt ved turneringens afslutning, medmindre cheat har været brugt. **PLAY AGAIN** starter fra kamp 1 og nulstiller cheat.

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
