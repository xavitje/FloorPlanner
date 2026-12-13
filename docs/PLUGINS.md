# Plugins maken voor Huisplanner

Een plugin is een `.hpplugin`-bestand: een zip met bovenin

- `plugin.json` met `id` (kleine letters, cijfers, `-`), `name`, `version`, `author`, `description`, `main`, `apiVersion` (nu `1`) en eventueel `minApp` (laagste Huisplanner-versie, bijvoorbeeld `"0.4.2"`; een oudere app weigert de plugin dan met een duidelijke melding);
- het hoofdbestand (`main`): een ES-module met `export default function activate(api) { … }`;
- eventuele bestanden die de plugin nodig heeft (textures, modellen).

Installeren: **Instellingen → Plugins → Plugin installeren**. Een plugin draait met dezelfde rechten als de app; installeer alleen wat je vertrouwt. Het hoofdbestand moet op zichzelf staan (geen `import` van andere bestanden); gebruik `api.THREE` voor three.js.

Inpakken: zet de map in `plugins/<id>/` en draai `npm run plugins`; het resultaat staat in `dist-plugins/`.

## Autocomplete

Kopieer `docs/huisplanner-plugin.d.ts` naast je `main.js` en zet bovenaan:

```js
/** @param {import('./huisplanner-plugin').PluginApi} api */
export default function activate(api) { /* … */ }
```

VS Code geeft dan aanvulling en controle op de hele API (installeer `@types/three` voor de three.js-typen).

## De `api`

| | |
|---|---|
| `api.THREE` | three.js (zelfde versie als de app) |
| `api.lib.RoomEnvironment` | studio-omgeving voor reflecties |
| `api.lib.RoundedBoxGeometry` | blok met afgeronde randen (zachte kussens) |
| `api.lib.GLTFLoader` | 3D-modellen (.glb) uit de plugin laden, met `api.asset('models/x.glb')` |

Materiaalnaam `deco` = boeken, sierkussens en vazen.
| `api.materials` | gedeelde materialen van de catalogus (`wood`, `oak`, `metal`, `glass`, …) |
| `api.catalog` | de meubelcatalogus (lezen, of uitbreiden met `addCatalog`) |
| `api.asset(pad)` | URL van een bestand in je plugin, bijv. `api.asset('tex/hout.jpg')` |
| `api.addTranslations({ 'Nederlandse tekst': 'English text' })` | vertalingen voor je labels |
| `api.addCatalog(key, def)` | eigen meubel, zelfde vorm als in `src/catalog.js`; komt als `<id>:<key>` in de catalogus |
| `api.lang()`, `api.t(tekst)` | huidige taal, vertalen |

### Haken

Elke haak krijgt het 3D-object, de gegevens en een `ctx` met `ctx.project`, `ctx.get(obj, key, standaard)` (een optie van jouw plugin op een kamer of meubel) en `ctx.setting(key, standaard)` (een projectoptie van jouw plugin).

| | wordt aangeroepen |
|---|---|
| `api.onWall((groep, muur, ctx) => …)` | voor elk muurdeel (ook ramen en deuren) |
| `api.onRoom((mesh, kamer, ctx) => …)` | voor elke vloer |
| `api.onItem((groep, item, ctx) => …)` | voor elk meubel |
| `api.onScene(({ scene, renderer, camera, ...ctx }) => …)` | bij openen van een project en na het wijzigen van projectopties |

Materialen herken je aan `material.name`: muren `wall`, muurbovenkant `wallcap`, vloer `floor`, kozijn `frame`, deurblad `doorleaf`, vensterbank `sill`, drempel `threshold`, het hoofdmateriaal van een meubel `main`, en `wood`, `oak`, `stone`, `cream`, `white`, `metal`, `mirror`, `glass`, `glow`, `screen`.

### Opties in de app

```js
api.projectOptions([{ key: 'kleur', type: 'color', label: 'Muurkleur', default: '#ffffff' }]); // menu Plugins → Plugin-instellingen
api.roomOptions(kamer => [{ key: 'vloer', label: 'Vloer', options: [['hout', 'Hout'], ['tegel', 'Tegels']], default: 'hout' }]);
api.itemOptions(item => [{ key: 'mat', label: 'Materiaal', type: 'select', options: [...], default: '…' }]);
```
Typen: `select` (standaard), `color`, `check`. Waarden worden in het project bewaard onder `opt.<plugin-id>.<key>`.

Zie `plugins/realistisch/main.js` voor een volledig voorbeeld.
