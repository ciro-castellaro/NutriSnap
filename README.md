# AI Calorie Tracker

Mobile-first web application for tracking meals and estimating calories and macronutrients from a photo using multimodal AI. There are no accounts and no database: everything you save stays on your device.

## Stack

* Next.js (App Router) + TypeScript
* Tailwind CSS + shadcn/ui
* IndexedDB for on-device storage
* Multimodal AI with fallback between free providers (Gemini → OpenRouter → Groq)
* Installable PWA from a mobile browser

## Requirements

* Node.js 20.9+

## Getting Started

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Your Data

Meals and nutrition goals are stored in the browser's IndexedDB, only on the device where you saved them:

* Clearing the browser's site data deletes them permanently. There is no backup.
* They are not synced between devices, or between browsers on the same device.
* After the first save the app asks the browser to keep the data even when the device is low on space. The browser may decline.

## Project Structure

```text
app/            # routes (App Router): dashboard, meals, settings, api/analyze-food
components/     # UI components (ui/, meals/, nutrition/, dashboard/)
lib/            # business logic: ai/, images/, nutrition/, storage/ (IndexedDB)
types/          # shared types
```

## Scripts

```bash
npm run dev      # development server
npm run build    # production build
npm run lint     # ESLint
```
