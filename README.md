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

The add food dialog searches the USDA catalog and the custom foods together, on the device and without a connection. It ignores accents, word order and plurals, and tolerates a typo when nothing else matches. After choosing a food only the grams are needed: calories, macros and fiber are calculated from its values per 100 g. If a food is missing it can be created there, and entering the totals directly is still possible.

`lib/foods/everyday.ts` lists the common foods that are shown first. They are matched by their original USDA name, so check that they still exist after updating the catalog.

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

## Project Structure

```text
app/            # routes (App Router): dashboard, meals, settings
components/     # UI components (ui/, meals/, foods/, nutrition/, settings/, dashboard/)
lib/            # business logic: ai/, images/, nutrition/, foods/, storage/ (IndexedDB)
types/          # shared types
```

## Scripts

```bash
npm run dev      # development server
npm run build    # production build
npm run lint     # ESLint
```
