// Arma la base de alimentos de la app con los datos oficiales de USDA FoodData Central.
// Uso: npm run foods:build
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DATASETS, downloadLatest, readFoods } from "./datasets.mjs";
import { normalizeFood, removeDuplicates } from "./normalize.mjs";
import { createAliasFinder, findProblems, readTranslations } from "./translations.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const RAW_FOLDER = path.join(ROOT, "scripts/foods/raw");
const OUTPUT_FOLDER = path.join(ROOT, "public/foods");
const URL_FILE = path.join(ROOT, "lib/foods/catalog-url.ts");
const SERVICE_WORKER = path.join(ROOT, "public/sw.js");
const LIST_LIMIT = 40;

const files = await downloadLatest(RAW_FOLDER);
const candidates = [];
let incomplete = 0;
files.forEach(({ file, published }, source) => {
  const raw = readFoods(file);
  // Por FDC ID, para que el resultado no dependa del orden en que vienen.
  const foods = raw.map((food) => normalizeFood(food, source)).filter(Boolean);
  foods.sort((a, b) => a.fdcId - b.fdcId);
  candidates.push(...foods);
  incomplete += raw.length - foods.length;
  console.log(`${DATASETS[source].source} (${published}): ${raw.length} alimentos, ${foods.length} completos`);
});
const { kept, duplicates } = removeDuplicates(candidates);

const translations = readTranslations();
const findAliases = createAliasFinder();
const untranslated = [];
const renamed = [];
const problems = [];
const byName = new Map();

const rows = kept.map(({ fdcId, source, originalName, values }) => {
  const translation = translations[fdcId];
  if (!translation) untranslated.push(`${fdcId} ${originalName}`);
  else if (translation.en !== originalName) renamed.push(`${fdcId} ${translation.en} -> ${originalName}`);

  // Sin una traducción al día se muestra el nombre original: la vieja puede ser de otra cosa.
  const isCurrent = translation?.en === originalName;
  const name = isCurrent ? translation.es : originalName;
  if (isCurrent) {
    const found = findProblems(originalName, name);
    if (found.length > 0) problems.push(`${fdcId} ${originalName} => ${name}: ${found.join(", ")}`);
    byName.set(name.toLowerCase(), [...(byName.get(name.toLowerCase()) ?? []), fdcId]);
  }
  return [fdcId, source, name, originalName, isCurrent ? findAliases(name, translation.aliases) : [], ...values];
});
const repeated = [...byName].filter(([, ids]) => ids.length > 1).map(([name, ids]) => `${ids.join(", ")} ${name}`);

const content = JSON.stringify({ format: 1, foods: rows }).replaceAll("],[", "],\n[") + "\n";
// El nombre cambia solo si cambia el contenido: así se puede guardar para siempre.
const fileName = `catalog-${createHash("sha256").update(content).digest("hex").slice(0, 12)}.json`;
const url = `/foods/${fileName}`;

fs.mkdirSync(OUTPUT_FOLDER, { recursive: true });
for (const name of fs.readdirSync(OUTPUT_FOLDER)) {
  if (/^catalog-[0-9a-f]+\.json$/.test(name) && name !== fileName) fs.unlinkSync(path.join(OUTPUT_FOLDER, name));
}
fs.writeFileSync(path.join(OUTPUT_FOLDER, fileName), content);
fs.writeFileSync(
  URL_FILE,
  `// Lo escribe scripts/foods/build.mjs: no editar a mano.\nexport const CATALOG_URL = "${url}";\n`
);
const worker = fs.readFileSync(SERVICE_WORKER, "utf8");
const updatedWorker = worker.replace(/^const FOODS_URL = ".*";/m, () => `const FOODS_URL = "${url}";`);
if (!updatedWorker.includes(`"${url}"`)) throw new Error("No se encontró FOODS_URL en public/sw.js");
if (updatedWorker !== worker) fs.writeFileSync(SERVICE_WORKER, updatedWorker);

console.log(`\n${url}: ${rows.length} alimentos (${incomplete} incompletos y ${duplicates.length} duplicados descartados)`);
report("Sin traducción", untranslated);
report("Cambiaron de nombre: revisar la traducción", renamed);
report("Traducciones para revisar", problems);
report("Nombres en español repetidos", repeated);

function report(title, items) {
  console.log(`\n${title}: ${items.length}`);
  const shown = process.argv.includes("--all") ? items : items.slice(0, LIST_LIMIT);
  for (const item of shown) console.log(`  ${item}`);
  if (shown.length < items.length) console.log(`  ... (--all los muestra todos)`);
}
