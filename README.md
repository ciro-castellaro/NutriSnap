# AI Calorie Tracker

Mobile-first web application for tracking meals and estimating calories and macronutrients from a photo using multimodal AI.

## Stack

* Next.js (App Router) + TypeScript
* Tailwind CSS + shadcn/ui
* PostgreSQL + Prisma
* Auth.js (NextAuth)
* Multimodal AI called from the browser with the user's own API keys, with fallback between providers (Gemini → OpenRouter → Groq)
* Installable PWA from a mobile browser

## Requirements

* Node.js 20.9+
* PostgreSQL running locally

## Getting Started

```bash
npm install
cp .env.example .env   # fill in the required variables (DB, auth)
npm run dev
```

Open http://localhost:3000.

## AI Keys

The app has no AI keys of its own. Each user adds at least one in the settings page (`/settings`):

| Provider | Get a key | Model |
| --- | --- | --- |
| Gemini (recommended) | https://aistudio.google.com/apikey | `gemini-3.8-flash` |
| OpenRouter | https://openrouter.ai/keys | `google/gemma-4-31b-it:free` |
| Groq | https://console.groq.com/keys | `qwen/qwen3.8-27b` |

* Keys are stored in the browser's `localStorage`, only on that device.
* Photos are compressed in the browser and sent directly to the provider. Neither photos nor keys go through the app's server.
* Providers with a saved key are tried in the order above; if one fails, the next one is used. The whole analysis has a 90-second limit: up to 60 seconds for the first provider, and the rest is split between the others.
* Models are constants in `lib/ai/providers/`.

## Project Structure

```text
app/            # routes (App Router): dashboard, meals, settings
components/     # UI components (ui/, meals/, nutrition/, settings/, dashboard/)
lib/            # business logic: ai/, db/, auth/, images/, nutrition/
prisma/         # schema and migrations
types/          # shared types
```

## Scripts

```bash
npm run dev      # development server
npm run build    # production build
npm run lint     # ESLint
```
