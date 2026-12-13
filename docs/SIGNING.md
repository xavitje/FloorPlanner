# Updates en code signing

## Automatische updates (staat aan)

De app zoekt bij het starten (en via **Help → Zoeken naar updates…**) naar `latest.json` in de nieuwste
**gepubliceerde** release op GitHub. Updates zijn ondertekend: de app installeert alleen bestanden die met
de geheime updatesleutel zijn gemaakt. De publieke sleutel staat in `src-tauri/tauri.conf.json`.

GitHub-secrets die de release-workflow gebruikt:

| Secret | Inhoud |
|---|---|
| `TAURI_SIGNING_PRIVATE_KEY` | inhoud van `huisplanner-updater.key` |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | het wachtwoord van die sleutel |

Bewaar de sleutel en het wachtwoord ook ergens veilig buiten GitHub (bijvoorbeeld een wachtwoordmanager).
Kwijt = geïnstalleerde apps kunnen geen updates meer krijgen; dan moet iedereen één keer handmatig de nieuwe
installer draaien. Zet de sleutel nooit in de repo.

Een release komt pas bij gebruikers als je de concept-release op GitHub **publiceert**.

## Code signing (voorbereid, gaat vanzelf aan)

Zonder handtekening waarschuwen Windows (SmartScreen) en macOS (Gatekeeper) bij het installeren.
De release-workflow ondertekent zodra deze secrets bestaan; zonder secrets bouwt hij gewoon ongetekend.

### Windows: Azure Trusted Signing

1. Maak in Azure een *Trusted Signing*-account en een certificaatprofiel (Public Trust); daarvoor doet Microsoft
   een identiteits- of bedrijfscontrole. Kosten: rond € 9 per maand.
2. Maak een app-registratie (service principal) met de rol *Trusted Signing Certificate Profile Signer*.
3. Zet als GitHub-secrets:

| Secret | Voorbeeld |
|---|---|
| `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, `AZURE_TENANT_ID` | van de app-registratie |
| `AZURE_SIGNING_ENDPOINT` | `https://weu.codesigning.azure.net` |
| `AZURE_SIGNING_ACCOUNT` | naam van het Trusted Signing-account |
| `AZURE_CERT_PROFILE` | naam van het certificaatprofiel |

### macOS: Apple Developer ID

Vraagt een Apple Developer-account (€ 99 per jaar). Secrets:
`APPLE_CERTIFICATE` (base64 van de .p12), `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`
(bijv. `Developer ID Application: Naam (TEAMID)`), `APPLE_ID`, `APPLE_PASSWORD` (app-specifiek wachtwoord) en `APPLE_TEAM_ID`.
