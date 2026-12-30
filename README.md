# Total Battle Stacking på Azure

Version 11.1 bygger på v11. Appens beräkningar och bildimport är oförändrade.
Välj en av driftformerna nedan. Använd en separat app för kalkylatorn.
Publicering till en befintlig app kan ersätta tidigare innehåll.

## Azure App Service på Linux

1. Skapa en Web App i Azure Portal eller välj en befintlig app avsedd för kalkylatorn.
   Välj Code, Linux och en stödd Node.js LTS från version 22. Paketet är testat med Node 24.
   Kontrollera abonnemang, region och kostnad för App Service-planen före skapandet.
2. Ange startkommandot `node server.js` i webbappens konfiguration och spara.
   Servern lyssnar på Azure-variabeln PORT. ZIP-filen är körklar utan npm install.
   Använd HTTPS. För privat åtkomst, konfigurera Authentication i Azure med
   Microsoft Entra ID, kräv inloggning och begränsa åtkomst till rätt användare.
   Appen har ingen egen inloggning.
3. Kör i PowerShell med Azure CLI i mappen som innehåller ZIP-filen.
   Ersätt värdena inom vinkelparenteser. Kontrollera målappen innan du kör deploy.

```powershell
az login
az account set --subscription "<prenumerations-id>"
az webapp deploy --resource-group "<resursgrupp>" --name "<appnamn>" --src-path ./Total-Battle-Azure-v11.1.zip --type zip
```

4. Öppna den domän som visas under Overview. Kontrollera att /health svarar OK.
   Testa Snabbval och import av Best Troops i Mitt lager.
   Vid fel, kontrollera startkommandot och Log stream i Azure Portal.

## Vidareutveckling på Windows

Packa upp ZIP-filen i en egen projektmapp. Kör i mappen med package.json.

```powershell
npm test
npm start
```

Öppna http://localhost:8080 och avsluta servern med Ctrl+C.
Filerna under public är själva klienten. APP.md beskriver dess struktur.
För att publicera efter ändringar, kör az login och sedan följande kommando.

```powershell
./Deploy.ps1 -Subscription "<prenumerations-id>" -ResourceGroup "<resursgrupp>" -AppName "<appnamn>" -WhatIf
```

Ta bort -WhatIf för att bekräfta och publicera. Skriptet testar och packar hela
projektmappen. Håll den fri från hemligheter, bilder, .git och lokala filer.
Du kan också köra Azure CLI med en ny ZIP där package.json ligger i roten.

## Azure Static Web Apps eller IIS

För Azure Static Web Apps publicerar du endast public via exempelvis SWA CLI
med en redan konfigurerad målapp. Från projektmappen kan du köra
`swa deploy ./public --env production` efter autentisering och val av mål.
Ingen byggprocess behövs. Behåll staticwebapp.config.json för OCR-filens MIME-typ.
På en Windows-server med IIS och Static Content används public som webbrot.
web.config ingår. Ingen Node-server eller /health används i dessa två fall.

## Data

Lagret sparas i localStorage för aktuell webbläsarprofil och webbplats.
Ett domänbyte skapar ett separat lager. Behåll gamla sidan tills du verifierat
importen i den nya. Du kan fylla på via Best Troops-bilder. Servern har ingen
databas eller automatisk synkronisering. Bilder behandlas i webbläsaren.
