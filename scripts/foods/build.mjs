// Arma la base de alimentos de la app con los datos oficiales de USDA FoodData Central y los
// alimentos elegidos de la tabla TACO.
// Uso: npm run foods:build
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DATASETS, downloadLatest, readFoods } from "./datasets.mjs";
import { describeDifference, mergeSameNames, normalizeFood, removeDuplicates } from "./normalize.mjs";
import { readTacoFoods } from "./taco.mjs";
import { createAliasFinder, createTranslator, findProblems } from "./translations.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const RAW_FOLDER = path.join(ROOT, "scripts/foods/raw");
const OUTPUT_FOLDER = path.join(ROOT, "public/foods");
const URL_FILE = path.join(ROOT, "lib/foods/catalog-url.ts");
const SERVICE_WORKER = path.join(ROOT, "public/sw.js");
const LIST_LIMIT = 40;
// El límite de la app para el nombre de un alimento guardado (MAX_FOOD_NAME_LENGTH).
const MAX_NAME_LENGTH = 120;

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
const { kept: distinct, duplicates } = removeDuplicates(candidates);

const translate = createTranslator();
const findAliases = createAliasFinder();
const untranslated = [];
const renamed = [];
const problems = [];

const named = distinct.map((food) => {
  const { fdcId, originalName } = food;
  const { translation, previousName } = translate(food);
  // Sin una traducción al día se muestra el nombre original: la vieja puede ser de otra cosa.
  if (!translation) {
    if (previousName) renamed.push(`${fdcId} ${previousName} -> ${originalName}`);
    else untranslated.push(`${fdcId} ${originalName}`);
    return { ...food, name: originalName, aliases: [] };
  }
  const { es, detail, aliases } = translation;
  if (/\d/.test(detail)) problems.push(`${fdcId} ${originalName}: el detalle "${detail}" lleva una cantidad`);
  const found = findProblems(originalName, es);
  if (found.length > 0) problems.push(`${fdcId} ${originalName} => ${es}: ${found.join(", ")}`);
  const name = detail ? `${es}, ${detail}` : es;
  return { ...food, name, aliases: findAliases(name, aliases) };
});
const { kept, merged, sameName } = mergeSameNames(named);
for (const foods of sameName) {
  const details = describeDifference(foods);
  foods.forEach((food, index) => (food.name = `${food.name}, ${details[index]}`));
}
// Aparte de los controles de duplicados: sumar o sacar uno nunca cambia los de USDA. El código de
// fuente sigue a los de DATASETS.
const tacoFoods = readTacoFoods(DATASETS.length).map((food) => ({ ...food, aliases: findAliases(food.name) }));
const foods = [...kept.map(({ fdcId, ...food }) => ({ ...food, id: fdcId })), ...tacoFoods];
checkNames(foods);
const rows = foods.map(({ id, source, name, originalName, aliases, values }) => [
  id,
  source,
  name,
  originalName,
  aliases,
  ...values,
]);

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

console.log(`\n${url}: ${rows.length} alimentos, ${tacoFoods.length} de TACO (${incomplete} incompletos y ${duplicates.length + merged.length} duplicados descartados)`);
report("Sin traducción", untranslated);
report("Cambiaron de nombre: revisar la traducción", renamed);
report("Traducciones para revisar", problems);
report(
  "Mismo nombre y valores distintos: se agregó el dato que los distingue",
  sameName.flat().map((food) => `${food.fdcId} ${food.originalName} => ${food.name} (${food.values.join("/")})`)
);
report("Unidos por tener el mismo nombre y valores similares", merged.map((food) => `${food.fdcId} ${food.originalName} => ${food.name}`));

/** Sin nombres largos ni repetidos: en la app no se podrían guardar o distinguir. */
function checkNames(foods) {
  const names = new Set();
  const errors = [];
  for (const { id, name } of foods) {
    if (name.length > MAX_NAME_LENGTH) errors.push(`${id} ${name}: ${name.length} caracteres`);
    if (names.has(name.toLowerCase())) errors.push(`${id} ${name}: repetido`);
    names.add(name.toLowerCase());
  }
  if (errors.length > 0) throw new Error(`Nombres para corregir (hasta ${MAX_NAME_LENGTH}, sin repetir):\n  ${errors.join("\n  ")}`);
}

function report(title, items) {
  console.log(`\n${title}: ${items.length}`);
  const shown = process.argv.includes("--all") ? items : items.slice(0, LIST_LIMIT);
  for (const item of shown) console.log(`  ${item}`);
  if (shown.length < items.length) console.log(`  ... (--all los muestra todos)`);
}
