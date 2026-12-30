# Total Battle – Stacking v11

Lägg alla HTML-, CSS- och JS-filer i samma katalog på webbservern. Öppna index.html.
Den här versionen använder fortfarande tbMarch5 i localStorage för att behålla lagret
på samma webbplats och i samma webbläsarprofil.

## Leadership

Snabbval, Epic-plan och Kalkylator delar arméns Leadership-tak. Ändra det när du
byter kapten. Övrig Leadership gäller bara Snabbval och dras av före fördelningen.
Räkna bara trupper utanför planen här. Tomt lager på högre nivåer betyder okänt.
Välj Soldater enbart för jämförelser utan Leadership-tak.

## Kodguide

- main.js växlar vyer. state.js läser data och controls.js hanterar fält och talformat.
- quick.js bygger Snabbval och läser den faktiska kostnaden från troops.js.
- formation.js fördelar kapaciteten och väljer största möjliga basstack.
- guardsmen.js och troops.js innehåller grunddata från TB Wiki.
- inventory.js hanterar lager. planner.js och classic.js använder calc.js.
- manual.html och manual.js jämför styrka utan att planera marschkapacitet.
- base.css och views.css styr utseendet.

Kör node test.cjs i den uppackade katalogen för att testa Leadership-gränsen.
README.md och test.cjs behöver inte publiceras.

## Bildimport

Kopiera även hela mappen ocr till servern. Öppna sidan via HTTP eller HTTPS.
Servern ska leverera .js som JavaScript och .traineddata som application/octet-stream.
Tillåt en lokal Web Worker och WebAssembly om du använder en egen CSP.

Mitt lager läser stående mobilbilder av Start march med samma layout som referensbilden.
Behåll hela bredden och välj rätt flik innan du importerar. Kontrollera porträtt, nivå
och siffror innan du sparar. Om skärmbilder överlappar ska samma enhet bara väljas en gång.
Vyn tolkar det högra talet som tillgängligt antal. Det kan avvika från totalt ägande.
Lagringen sker i webbläsaren. Originalbilden sparas inte.

scan.js hittar rader och skapar en sifferbild. import.js hanterar granskning,
lokala färgsignaturer samt uppdatering av saldon. OCR använder Tesseract.js 6,
tesseract.js-core och eng.traineddata från @tesseract.js-data/eng (best_int).
Licenser ligger i ocr. Ingen extern bildtjänst eller API-nyckel behövs.

## Automatisk lagerimport i version 10

Öppna Mitt lager och välj en eller flera skärmbilder från Best Troops på engelska.
Behåll hela listans bredd, inklusive porträtt och gröna fält. Du kan beskära ovanför
och nedanför listan. Använd bilder med kompletta rader.

best.js hittar de gröna fälten, läser namn och romersk nivå samt You have med
Tesseract och matchar mot registret. Importen ersätter tidigare saldon, adderar
inte till dem. Upprepade identiska rader sammanförs. Kontrollera alltid resultatet.
Otydliga värden eller motstridiga saldon får granskas separat. Senaste automatiska
importen kan ångras så länge saldona inte ändrats efteråt.
Version 11 läser svårtolkade saldon en andra gång med annan kontrast. Kontrollera osäkra träffar före sparande.
