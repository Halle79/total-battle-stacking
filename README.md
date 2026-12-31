# Marchbook · Total Battle Stacking v2 beta

Fristående spelverktyg i React, TypeScript och Vite. Basen är den testade Azure-versionen 11.1 (v1). Marchbook är ett arbetsnamn.

## Starta på Windows

Använd Node.js 24 LTS och Git Bash i projektroten. Stoppa eventuell v1-server med Ctrl+C om den lyssnar på 8080.

```bash
npm ci
npm test
npm run dev
```

I PowerShell kan du skriva npm.cmd. Öppna http://localhost:8080 och välj Testa exempel. Vite laddar ändringar direkt. För att testa produktionsbygget, stoppa Vite och kör npm run build följt av npm start. Starta inte två servrar på samma port.

## Första marschen

1. Välj Leadership, Dominance eller Authority och ange max. Varje mätare visar ett eget tak efter eventuell reservation.
2. Ange antal per nivå eller importera Best Troops under Mitt lager. Endast registrerade positiva saldon kan väljas i v2. Sparade profiler och länkar kontrolleras mot aktuellt lager.
3. Klicka på en rad för att se uträkningen. Kopiera marschen som text eller dela en inställningslänk. Länken innehåller val, kapaciteter, Captain och Epic. Lager, HP, egen Strength och rapporter ingår inte. Mottagaren får sin egen beräkning.
4. Spara en profil för varje kapten och Epic. Registrera utfall i Stridsrapporter. Översikt grupperar rapporter med samma målnamn.
5. Exportera en JSON-kopia i Profiler före byte av enhet eller domän. Förvara filen privat.

## Kodkarta

| Del | Ansvar |
|---|---|
| src/domain.ts | Domänmodeller, Zod-scheman och rena beräkningsfunktioner utan React |
| src/units.json | Grundvärden som motsvarar v1. Ändra även public/guardsmen.js och public/troops.js vid datauppdatering. Test bevakar överensstämmelse. Behåll radordningen eftersom ID använder radindex. |
| src/storage.ts | Lokal lagring och läsning av tidigare data |
| src/Planner.tsx | Val av trupper, begränsningar och marschlista |
| src/Inventory.tsx och src/scan.ts | Lager och adapter för v1:s OCR |
| src/Overview.tsx | Summeringar och historik |
| src/main.tsx och src/ui.tsx | Navigation, profiler, rapporter, språk och gemensamma komponenter |
| src/theme.css | Färger och mobilanpassning |
| public/ | Klassisk app och lokala OCR-resurser. Allt i katalogen kan publiceras. |
| tests/engine.mjs | Enhetstester av v2. Testerna kör TypeScript direkt med Node 24. |
| server.js | HTTP-server för dist, GET och HEAD. Hälsokontroll på /health. |

## Regler och begränsningar

- Lika starka stackar ger alla valda trupper i samma resurs samma totala Strength, oavsett trupptyp och nivå. För Leadership är förhållandet låst: den svagaste nivån är alltid flest inom sin trupptyp, och räcker lagret inte minskar alla stackar tillsammans. Appen visar målet för full marsch och föreslår vilka trupper som kan stanna hemma. För monster och legosoldater skickas en för liten stack hel och de andra delar på platsen.
- Skydda högre nivåer ger lägre nivåer mer HP. Varje nivå får högst föregående nivås HP dividerat med 1 + marginalen. Grundvärden för HP finns inbyggda (3 × Strength, 6 × för belägringsvapen, enligt totalbattlewiki.com). Egna HP inklusive bonusar går före. Detta är en modell, inte en garanti för förlustordningen.
- Styrka per poäng är en girig uppskattning per grupp. Den tar inte hänsyn till motståndarens bonusar eller slagordning och garanterar inget optimum.
- En prioriterad grupp fylls först. Resten delar återstående kapacitet med hänsyn till begränsat lager. Heltalsavrundning kan lämna utrymme. Risk gäller den andel av känt lager som får skickas.
- OCR använder engelska Best Troops. Kontrollera importerade saldon. Start march kräver manuell koppling av porträtt i v2. Classic finns på /classic.html.
- Vid första laddning på samma origin kopieras v1-lager, egna styrkor och resursgränser när de finns. Antal som 1.234, 1,234 och 12k tolkas. Oklara värden, till exempel 12,5, hoppas över och listas i appen medan resten importeras. v2 har en separat nyckel marchbook.v2. Ändringar i v1 och v2 synkas inte. Byt inte mellan localhost och 127.0.0.1 om du vill läsa samma data.

## Azure App Service

Använd en separat Linux App Service eller testslot med Node 24 och startkommando `node server.js`. Kör npm ci och npm run release. Packa endast innehållet i release/ så att server.js, package.json och dist/ ligger direkt i ZIP-roten. Alternativt använd den färdiga Azure-zippen. Deploy.ps1 kör tester och packar bara release/. Förutsätter az login, vald prenumeration och befintlig Linux App Service. Kontrollera målappen med -WhatIf. Den gamla v1-guiden gäller inte för v2.

GitHub Actions testar bygget på push och pull request. Den publicerar ingenting. Använd inte utvecklingsservern som produktionsserver.

## Säkerhet och framtida konton

Inga konton finns i denna beta. Webbläsarens lagring är lokal och läsbar för andra som använder samma profil. Stäng av offentlig åtkomst i Azure eller konfigurera App Service Authentication för privat test. Lägg aldrig hemligheter i public/, VITE-variabler, källkod eller inställningslänkar. Servern skickar säkerhetsrubriker i produktionsläget. Kör HTTPS i Azure. Testa OCR efter varje ändring av CSP.

För framtida användarkonton rekommenderas en OpenID Connect-leverantör och ett separat ASP.NET Core-API med servervaliderad identitet, ägarkontroll per resurs och databas. Ersätt lagringsadaptern med en asynkron klient. Begär aktivt val innan ett lokalt lager förs över till ett konto. Behåll gästanvändning, export och möjlighet att radera konto. Ingen autentisering, fjärrlagring eller åtkomstkontroll simuleras i betan.

### Mitt lager

Hela armén visar alla trupper med positivt saldo, grupperade per typ och nivå.
Välj en kategori eller en specifik typ för att filtrera. Avmarkera ”Visa endast
trupper i lager” för att registrera en ny nivå. Tryck på kortet för att ändra
antal, Strength eller HP. Totalsummorna överst gäller alltid hela lagret.

Vid import av Best Troops sparas en liten JPEG per identifierad trupp i samma
lokala lager som antalet. Porträtten följer med i JSON-säkerhetskopior men
inte i inställningslänkar. Äldre saldon och Start march använder typikoner
tills en bild från Best Troops har importerats.

### Troops in the City (beta)

Importera en fyrkolumnsbild med hela truppkort. Granska alla antal och namn.
Siffermallar och färgmönster används lokalt. Det första urvalet av mallar
täcker nivåmärken III–VI och IX i de två exempelvyerna. Andra nivåer,
beskärningar och skalor kan ge missade eller feltolkade kort.

Välj trupp för okända porträtt. Sparade val följer med i den lokala
säkerhetskopian. Kontrollera föreslagna kopplingar även vid nästa import.
Kort utan val eller antal hoppas över. Spara ersätter bara granskade saldon.
Flera kort av samma Merc på en bild summeras. Vid överlapp mellan bilder,
välj bort dubbletter och ange vid behov det sammanlagda antalet på ett kort.
Endast trupper som syns i staden kan läsas. Kontrollera saldot om en marsch är ute.
