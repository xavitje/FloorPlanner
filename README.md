# Huisplanner

Desktop-app om je huis in 3D in te richten. Gebouwd met **Tauri 2** (Rust) + **three.js**.
Draait op Windows 10/11 en macOS; de app gebruikt de webview van het systeem, dus hij is klein en licht.

## Wat kan het

- **Projecten**: homescherm met al je projecten; nieuw, openen, hernoemen, dupliceren, verwijderen, importeren/exporteren (`.huisplan`). Alles wordt automatisch opgeslagen.
- **Menubalk**: Bestand, Bewerken, Beeld, Invoegen, Help, met snelinstellingen (snappen, kamernamen, muren laag, licht dag/avond/nacht, donker thema) en een instellingenvenster.
- **Taal**: Nederlands en Engels (Instellingen → Taal).
- **Plattegrond importeren**: PNG/JPG/WebP, PDF (met schaal 1:50/1:100/1:200), SVG, DXF (schaal uit het bestand) en Sweet Home 3D `.sh3d` (muren, kamers, ramen, deuren en meubels worden overgenomen).
- **Muren, ramen en deuren**: tekenen met snappen; ramen, deuren (met deurblad, scharnier en draairichting), glazen deuren en openingen teken je over een muur heen. Hoogtes per raam/deur instelbaar.
- **Kamers**: hoekpunten klikken, naam en kleur, m² wordt berekend.
- **Meubels**: 286 modellen in 20 categorieën (banken, tafels, stoelen, bedden, kasten, boekenkasten, bureaus, keuken, keukengerei, badkamer, verlichting, tv & elektronica, planten, wanddecoratie, kleden & gordijnen, decoratie, studio & hobby, sport, buiten, kinderkamer) met previews, zoeken, filteren en sorteren; kleur per meubel, eigen maat waar zinvol, vastzetten. Kleine spullen (keukengerei, tv's, lampen, decoratie) zetten zich vanzelf óp het meubel eronder; hoogte boven de vloer is per item instelbaar.
- **Eigen 3D-modellen** (`.glb`, `.gltf`, `.obj`) en **modelpakketten** (`.zip`, optioneel met `pack.json`) die in al je projecten beschikbaar zijn.
- **Rondlopen**: first-person met WASD en muis, botsing met muren, deuren open/dicht met E.
- **Meten**, **dag/avond/nacht** (lampen gaan 's nachts aan), **rondleiding**, **schermafbeelding**.
- **Plugins**: uitbreidingen als `.hpplugin`-bestand (Instellingen → Plugins). Meegeleverd: **Realistisch** — echte textures voor muren, vloeren en meubels (per kamer en per meubel te kiezen) en belichting met reflecties. Zelf maken: zie [docs/PLUGINS.md](docs/PLUGINS.md).
- **Exporteren**: PDF (instelbaar), 3D-model `.glb`, afbeelding `.png`, projectbestand.

### pack.json (optioneel in een modelpakket)

```json
{ "name": "Mijn meubels", "items": [ { "file": "stoel.glb", "name": "Stoel", "category": "Eten", "h": 90 } ] }
```
Maten in cm; geef er één (h of w) en het model wordt daarop geschaald.

## Downloaden

Kant-en-klare installers staan onder **Releases** op GitHub (Windows `.exe`/`.msi`, Mac `.dmg`).

## Een nieuwe versie uitbrengen

```
npm version patch        # of minor / major: verhoogt het versienummer en maakt een tag
git push --follow-tags   # GitHub bouwt dan Windows + Mac en zet ze in een concept-release
```
Ga daarna op GitHub naar **Releases**, controleer het concept en klik op *Publish*. Het versienummer staat alleen in `package.json`; de app en de installers lezen het daaruit.

## Zelf bouwen

Eenmalig installeren: [Node.js LTS](https://nodejs.org), [Rust](https://rustup.rs) en op Windows de [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) met "Desktop development with C++" (op een Mac: `xcode-select --install`).

```
npm install
npm run tauri dev      # app starten om te ontwikkelen (herlaadt bij wijzigingen)
npm test               # controleert alle meubels
npm run plugins        # pakt plugins/* in tot dist-plugins/*.hpplugin
npm run tauri build    # installer maken: src-tauri/target/release/bundle/
```

## Workflows

| Workflow | Wanneer | Wat |
|---|---|---|
| `ci.yml` | elke push naar `main` en elke pull request | test alle meubels en bouwt de app |
| `release.yml` | bij een tag `v*`, of met de hand | bouwt Windows + Mac en de plugins, en maakt een concept-release |

## Waar staan mijn projecten

Windows: `%APPDATA%\nl.elidrissi.huisplanner\projects\`  ·  macOS: `~/Library/Application Support/nl.elidrissi.huisplanner/projects/`

## Code

| Bestand | Wat |
|---|---|
| `src/home.js` | Homescherm en projectbeheer |
| `src/editor.js` | 3D-editor: camera's, tekenen, selecteren, ongedaan maken, export |
| `src/catalog.js` | Alle meubels (afmetingen + hoe ze opgebouwd worden) |
| `src/world.js` | Muren, kamers, onderlegger en meubels omzetten naar 3D |
| `src/pdf.js` | PDF-export |
| `src/models.js` | 3D-modellen importeren/exporteren |
| `src/store.js` | Opslag (Tauri-bestanden, of IndexedDB in een gewone browser) |
| `src/plans.js` | Plattegrond-import (afbeelding, PDF, SVG, DXF, Sweet Home 3D) |
| `src/library.js` | Modelpakketten (.zip) |
| `src/fp.js` | Rondlopen |
| `src/settings.js`, `src/settings-ui.js` | Instellingen |
| `src/i18n.js`, `src/lang-en.js` | Vertalingen |
| `src/thumbs.js` | Previews in de catalogus |
| `src/sample.js` | Datamodel + voorbeeldappartement |
| `src-tauri/` | Rust-kant: venster, rechten, installer-instellingen |
