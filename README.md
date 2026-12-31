# AI Calorie Tracker

Mobile-first web application for tracking meals and estimating calories and macronutrients from a photo using multimodal AI, or entering them by hand. There are no accounts and no database: everything you save stays on your device.

## Stack

* Next.js (App Router) + TypeScript
* Tailwind CSS + shadcn/ui
* IndexedDB for on-device storage
* Multimodal AI called from the browser with the user's own API keys, with fallback between providers (Gemini → OpenRouter → Groq)
* Installable PWA that works offline after the first visit; only photo analysis needs a connection. The service worker (`public/sw.js`, production only) saves every page listed in `PAGES`, so add new routes there

## Requirements

* Node.js 20.9+

## Getting Started

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Your Data

Meals, custom foods and nutrition goals are stored in the browser's IndexedDB, only on the device where you saved them:

* Clearing the browser's site data deletes them permanently, and iOS may do it on its own for sites that go unused and are not on the home screen.
* The settings page exports them to a JSON file and imports it back. Importing adds the missing meals and custom foods, keeps the existing ones, and replaces the goals only if you choose to. AI keys are never included. Files exported by older versions can still be imported, but older versions cannot read new files.
* On iOS the home screen app has its own storage and starts empty: export from the browser first, then import the file in the installed app.
* They are not synced between devices, or between browsers on the same device.
* After the first save the app asks the browser to keep the data even when the device is low on space. The browser may decline.

### Adding foods by hand

The add food dialog searches the food catalog and the custom foods together, on the device and without a connection. It ignores accents, word order, plurals and quantities ("2 huevos", "100 g de pollo"), tolerates a typo when nothing else matches, and otherwise shows the closest foods with a notice. The first word typed says which food it is and every other word has to describe it: a food that only contains one of them, such as a sandwich for "pan con manteca" or a pudding made with milk for "banana con leche", also counts as closest. Your own foods that contain everything you typed go first, followed by the ones in the catalog, which are never hidden. Powders and concentrates go after ready foods unless they are asked for. "Sin X" is treated as one term, so "sin sal" never matches foods with salt. After choosing a food only the grams are needed: calories, macros and fiber are calculated from its values per 100 g. If a food is missing it can be created there, and entering the totals directly is still possible.

`lib/foods/everyday.ts` lists the common foods that are shown first, and the local names of some of them ("asado", "tuco", "coca"). They are matched by their original name in USDA or TACO, so check that they still exist after updating the catalog.

### Custom foods and fiber

* Custom foods are created, edited and deleted in the settings page, with their values per 100 g. They have their own IndexedDB database (`nutrisnap-foods`), so the version of the meals database does not change and an older copy of the app saved for offline use can still open it. Changing or deleting one never modifies meals that were already saved.
* Fiber is optional. When it is not known (photos, meals saved before it existed, labels that omit it) it is shown as "Sin dato", never as 0, and a meal total that includes unknown values is marked as partial.

## AI Keys

The app has no AI keys of its own. To analyze photos, each user adds at least one in the settings page (`/settings`); meals can be entered by hand without any key:

| Provider | Get a key | Model |
| --- | --- | --- |
| Gemini (recommended) | https://aistudio.google.com/apikey | `gemini-3.8-flash`, with `gemini-3.5-flash-lite` as the alternate |
| OpenRouter | https://openrouter.ai/keys | `google/gemma-4-31b-it:free` |
| Groq | https://console.groq.com/keys | `qwen/qwen3.8-27b` |

* Keys are stored in the browser's `localStorage`, only on that device.
* Photos are compressed in the browser and sent directly to the provider. Neither photos nor keys go through the app's server.
* Providers with a saved key are tried in the order above; if one fails, the next one is used right away. If none could answer, those that failed temporarily (overloaded, timed out or over a per-minute limit) are retried up to 5 times, 5 seconds apart. Losing the connection between retries does not stop them. Invalid keys, daily usage limits and other permanent failures are not retried. For Gemini, retries alternate between its two models, and if one reaches its usage limit or is not available the other is used right away. Each request has a 60-second limit, and no new one starts after 3 minutes.
* Models are constants in `lib/ai/providers/`. The browser can only call the origins listed in the Content-Security-Policy in `next.config.ts`; add the origin there when adding a provider.

## Food Database

The app ships with 13,291 foods from [USDA FoodData Central](https://fdc.nal.usda.gov/) and 20 from the Brazilian TACO table, with Spanish names and values per 100 g. The USDA data is in the public domain ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)). Source: U.S. Department of Agriculture, Agricultural Research Service, FoodData Central.

* Datasets: Foundation Foods (2026-10-29), SR Legacy (2018-04) and Survey Foods/FNDDS (2024-10-31). Branded Foods is not included.
* Each food keeps its FDC ID and its original name. Foods without calories, protein, carbohydrates or fat are left out, and missing fiber stays empty: nothing is estimated. Fiber measured with AOAC 2011.25 is not used, because it is not comparable with the rest. When two datasets have the same food, one whole row is kept, preferring the one that reports fiber.
* The TACO foods are common in Argentina and missing, or less well described, in USDA. Values are the ones printed in the table and only the names are translated. A trace ("Tr") or a value that was not analyzed is never entered as 0: fiber stays empty and a food without calories or a macro is not included. TACO allows reproduction as long as the source is cited, so keep the credit here and in the settings page: *Tabela brasileira de composição de alimentos / NEPA – UNICAMP. 4. ed. rev. e ampl. Campinas: NEPA-UNICAMP, 2011. 161 p.* ([PDF](https://nepa.unicamp.br/publicacoes/tabela-taco-pdf/)). "É permitida a reprodução total ou parcial do material, desde que seja citada a fonte."
* Beef cuts were matched by the muscles that define them in the official standards of [Argentina](https://www.argentina.gob.ar/normativa/nacional/norma-60581/texto) (Resolution 1128/1999) and [Brazil](https://wikisda.agricultura.gov.br/dipoa_baselegal/por_05-1988_padroniza_cortes_bovinos.pdf) (Ordinance 5/1988). The exception is *miolo de alcatra*, a trade name that is not in the Brazilian standard; it is part of the rump, so it is only called "cuadril".
* It is a static file, `public/foods/catalog-<hash>.json` (2 MB, about 440 KB compressed). The service worker saves it on the first visit and downloads it again only when its contents change; while a new version is slow to arrive, the saved one is used. It is separate from the user's data, so updating it never touches saved meals.

To update it when USDA publishes a new version, or after editing a translation:

```bash
npm run foods:build
```

The script downloads the latest datasets to `scripts/foods/raw/` (not in Git; only the files that are missing), rebuilds the catalog and lists the foods that need a translation, the ones USDA renamed, the translations that look wrong and the foods that share a name but have different values (`-- --all` shows the full lists). Untranslated foods keep their English name.

* `scripts/foods/translations.json`: Spanish name of each food by FDC ID. `en` is the USDA name it was translated from, and also finds the translation when USDA gives the food a new ID; `detail` (optional) is a USDA fact, without amounts, that sets the food apart from another with the same name (if there is none, the build adds a current figure such as the fat content); `aliases` (optional) adds search terms for that food. Names over 120 characters or repeated make the build fail.
* `scripts/foods/taco.json`: the TACO foods, with their number, original name, Spanish name and values per 100 g.
* `scripts/foods/aliases.json`: search terms added to every food whose name contains a word, such as `palta` → `aguacate`.

In the app, `loadCatalog()` in `lib/foods/catalog.ts` returns the foods.

## Project Structure

```text
app/            # routes (App Router): dashboard, meals, settings
components/     # UI components (ui/, meals/, foods/, nutrition/, settings/, dashboard/)
lib/            # business logic: ai/, foods/, images/, nutrition/, storage/ (IndexedDB)
scripts/foods/  # builds the food database
types/          # shared types
```

## Scripts

```bash
npm run dev      # development server
npm run build    # production build
npm run lint     # ESLint
npm run foods:build  # update the food database
```
