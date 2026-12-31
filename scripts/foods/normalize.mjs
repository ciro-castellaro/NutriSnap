// Pasa los alimentos de USDA a los valores que usa la app y descarta duplicados.

// Ids de nutrientes de FoodData Central. Los tres conjuntos informan por cada 100 g.
// Foundation reemplazó la energía 1008 por dos cálculos: se prefiere el de factores
// específicos de cada alimento (2048), que es el método de SR Legacy, y si no está el de
// factores generales 4-9-4 (2047).
const ENERGY = [1008, 2048, 2047];
const PROTEIN = [1003];
const CARBS = [1005];
const FAT = [1004];
// 2033 no sirve de reemplazo: su método (AOAC 2011.25) da mucho más en alimentos con almidón.
const FIBER = [1079];
const WATER = [1051];

const STATE_WORDS =
  /^(raw|uncooked|unprepared|cooked|prepared|dry|dried|frozen|canned|fresh|boiled|braised|roasted|grilled|fried|baked|broiled|stewed|toasted)$/;
const LINK_WORDS = /^(with|without|no|not|non|including|excluding|and|or|added|from|made|un\w+)$/;

/** Alimento con sus valores, o null si a la fuente le falta alguno indispensable. */
export function normalizeFood(raw, source) {
  const amounts = new Map(raw.foodNutrients.map((item) => [item.nutrient?.id, item.amount]));
  const read = (ids) => {
    const id = ids.find((candidate) => typeof amounts.get(candidate) === "number");
    return id === undefined ? null : Math.round(amounts.get(id) * 100) / 100;
  };

  const values = [ENERGY, PROTEIN, CARBS, FAT].map(read);
  // Los carbohidratos "por diferencia" pueden dar negativos por el error de medición. No
  // es un valor utilizable, y pasarlo a cero sería completarlo a mano.
  if (values.some((value) => value === null || value < 0)) return null;

  const fiber = read(FIBER);
  return {
    fdcId: raw.fdcId,
    ndb: raw.ndbNumber ? Number(raw.ndbNumber) : null,
    source,
    originalName: cleanName(raw.description),
    water: read(WATER),
    values: [...values, fiber !== null && fiber < 0 ? null : fiber],
  };
}

function cleanName(description) {
  return description
    .replace(/\s*\(includes foods for usda's food distribution program\)/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Palabras del nombre en singular, en su orden. */
function toWords(name) {
  const words = name.toLowerCase().replace(/&/g, " and ").match(/[a-z0-9%]+/g) ?? [];
  return words.map((word) => (word.length > 3 ? word.replace(/s$/, "") : word));
}

const toSegments = (name) =>
  name.split(/[,;]/).map((segment) => toWords(segment).join(" ")).sort().join("|");

const only = (words, pattern) => words.filter((word) => pattern.test(word)).join(" ");

/**
 * Saca los alimentos que ya están en una fuente preferida. `foods` viene ordenado por
 * preferencia. Crudo, cocido o preparado siempre cuentan como alimentos distintos, y también
 * los que se llaman igual pero tienen otros valores.
 * De dos iguales queda uno entero, sin mezclar valores: ver `pickBetter`.
 */
export function removeDuplicates(foods) {
  const groups = [];
  const byWords = new Map();
  const byNdb = new Map();
  const duplicates = [];

  for (const food of foods) {
    const words = toWords(food.originalName).sort();
    const key = words.join(" ");
    const group = [
      ...(byWords.get(key) ?? []).filter(({ best }) => isSameName(best.originalName, food.originalName)),
      ...(byNdb.get(food.ndb) ?? []).filter(({ best }) =>
        isSameWording(words, toWords(best.originalName).sort())
      ),
    ].find(({ best }) => hasSimilarValues(best, food));

    if (group) {
      const previous = group.best;
      group.best = pickBetter(previous, food);
      duplicates.push({ food: group.best === food ? previous : food, original: group.best });
      if (group.best !== food) continue;
    }
    const target = group ?? { best: food };
    if (!group) groups.push(target);
    addTo(byWords, key, target);
    if (food.ndb !== null) addTo(byNdb, food.ndb, target);
  }
  return { kept: groups.map(({ best }) => best), duplicates };
}

function addTo(index, key, group) {
  const groups = index.get(key) ?? index.set(key, []).get(key);
  if (!groups.includes(group)) groups.push(group);
}

// Las mismas palabras en otro orden ("Apples, raw, fuji" y "Apples, fuji, raw"). Con un
// "con" o "sin" el orden cambia el sentido: ahí tienen que coincidir los segmentos.
const isSameName = (a, b) => !only(toWords(a), LINK_WORDS) || toSegments(a) === toSegments(b);

/** El que informa la fibra; si no, el de la fuente preferida o el más nuevo de la misma. */
function pickBetter(preferred, other) {
  const hasFiber = (food) => food.values[4] !== null;
  if (hasFiber(preferred) !== hasFiber(other)) return hasFiber(preferred) ? preferred : other;
  return other.source === preferred.source && other.fdcId > preferred.fdcId ? other : preferred;
}

/** Diferencias chicas, de medición o de método: 10 kcal (o el 6%) y 2,5 g de cada macro. */
const hasSimilarValues = (a, b) =>
  a.values.slice(0, 4).every((value, index) => {
    const tolerance = index === 0 ? Math.max(10, Math.max(value, b.values[0]) * 0.06) : 2.5;
    return Math.abs(value - b.values[index]) <= tolerance;
  });

/**
 * USDA llama distinto al mismo alimento en cada fuente ("Catsup" y "Ketchup"): si coinciden el
 * nombre en español y los valores, queda uno. Si los valores difieren quedan todos, y el nombre
 * dice en qué se distinguen.
 */
export function mergeSameNames(foods) {
  const groups = new Map();
  for (const food of foods) {
    const key = food.name.toLowerCase();
    const group = groups.get(key) ?? groups.set(key, []).get(key);
    const index = group.findIndex((item) => item.source !== food.source && hasSimilarValues(item, food));
    if (index === -1) group.push(food);
    else group[index] = pickBetter(group[index], food);
  }
  const kept = new Set([...groups.values()].flat());
  return {
    kept: foods.filter((food) => kept.has(food)),
    merged: foods.filter((food) => !kept.has(food)),
    sameName: [...groups.values()].filter((group) => group.length > 1),
  };
}

const DETAILS = [
  { read: (food) => food.values[3], write: (value) => `${value}% de grasa` },
  { read: (food) => food.water, write: (value) => `${value}% de agua` },
  { read: (food) => food.values[2], write: (value) => `${value}% de carbohidratos` },
  { read: (food) => food.values[1], write: (value) => `${value}% de proteínas` },
];

/**
 * El dato que más separa a alimentos que se llaman igual, uno por alimento. Sale de los valores
 * de USDA que se están publicando, así no queda viejo cuando cambian. Si la composición es la
 * misma, solo las calorías los distinguen.
 */
export function describeDifference(foods) {
  let best = null;
  for (const { read, write } of DETAILS) {
    const amounts = foods.map(read);
    if (amounts.includes(null)) continue;
    const rounded = amounts.map(Math.round);
    // "90% magra / 10% grasa, 13% de grasa" confundiría.
    if (/% (de )?grasa/.test(foods[0].name) && write === DETAILS[0].write) continue;
    const sorted = amounts.toSorted((a, b) => a - b);
    const gap = Math.min(...sorted.slice(1).map((amount, index) => amount - sorted[index]));
    if (gap < 1 || new Set(rounded).size < rounded.length) continue;
    if (!best || gap > best.gap) best = { gap, details: rounded.map(write) };
  }
  return best?.details ?? foods.map((food) => `${Math.round(food.values[0])} kcal cada 100 g`);
}

// El número NDB no alcanza: USDA a veces lo repite en otra variedad del mismo alimento.
function isSameWording(a, b) {
  if (only(a, STATE_WORDS) !== only(b, STATE_WORDS)) return false;
  if (only(a, LINK_WORDS) !== only(b, LINK_WORDS)) return false;
  const [setA, setB] = [new Set(a), new Set(b)];
  const shared = [...setA].filter((word) => setB.has(word)).length;
  return shared / (setA.size + setB.size - shared) >= 0.6;
}
