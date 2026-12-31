import { getEverydayRank, getLocalNames } from "@/lib/foods/everyday";
import { getPreparation } from "@/lib/foods/preparation";
import { cleanSpaces, removeQuantities } from "@/lib/foods/quantities";
import { forEachInSlices } from "@/lib/foods/slices";
import type { CatalogFood } from "@/lib/foods/types";

/**
 * Qué tan bien responde a lo escrito: es ese alimento y tiene todas las palabras, o es lo más
 * parecido (es otro alimento, le faltan palabras o las tiene suponiendo un error de tipeo).
 */
export type MatchQuality = "full" | "closest";

export interface FoodMatch {
  food: CatalogFood;
  score: number;
  /** Si tiene todo lo que se escribió, aunque sea otro alimento. */
  hasEveryWord: boolean;
}

export interface FoodMatches {
  quality: MatchQuality;
  /** Del más al menos relevante. */
  matches: FoodMatch[];
}

/** Busca en un conjunto fijo de alimentos. */
export type FoodSearch = (query: string, limit: number) => FoodMatches;

export const NO_MATCHES: FoodMatches = { quality: "full", matches: [] };

const NAME_START_SCORE = 100;
/** Dice qué alimento es sin ser la primera palabra: "Queso cheddar" o "Carne vacuna, peceto". */
const KIND_SCORE = 65;
/** Hasta acá, la palabra acompaña: un ingrediente, una marca, cómo se preparó. */
const NAME_SCORE = 60;
const ALIAS_SCORE = 50;
/** Ni describe al alimento: con qué se preparó, o de qué tiene menos. */
const DETAIL_SCORE = 40;
const ORIGINAL_NAME_SCORE = 30;
/** Un sinónimo vale casi como la palabra del nombre a la que reemplaza. */
const ALIAS_FACTOR = 0.95;
/** Una palabra a medio escribir vale menos que una completa en el mismo lugar. */
const PREFIX_FACTOR = 0.6;
/** Y mucho menos si también es una palabra entera: "sal" no es el comienzo de "salchicha". */
const WHOLE_WORD_PREFIX_FACTOR = 0.2;
const TYPO_FACTOR = 0.4;
/** En lo más parecido, tener más palabras pesa más que cualquier otra cosa. */
const PARTIAL_WORD_BONUS = 200;

/** Escribir el nombre completo de un alimento siempre lo trae primero. */
const WHOLE_NAME_BONUS = 1000;
/** "Leche entera, 3,25% de grasa" para "leche entera". */
const MAIN_SEGMENT_BONUS = 100;
const SAME_FOOD_BONUS = 25;
/** Con una sola palabra no alcanza: "queso" es la mozzarella antes que "Queso, blanco seco". */
const ONE_WORD_SEGMENT_BONUS = 40;

const EXTRA_WORD_PENALTY = 4;
const MAX_LENGTH_PENALTY = 32;
const BABY_FOOD_PENALTY = 30;
/** El cuajo es para hacer postre, no un postre. */
const RENNET = /\bcuajo\b/;
/** Las achuras solo van primero si se piden. */
const OFFAL_PENALTY = 60;
/** Un plato armado va después del alimento solo. */
const DISH_PENALTY = 10;
/** "Caldo de pollo" es el listo para tomar, no el de cubitos. */
const UNWANTED_FORM_PENALTY = 40;
/** Lo que es otro alimento va después de todo lo que sí es el buscado. */
const OTHER_FOOD_PENALTY = 500;
const CUSTOM_BONUS = 50;
const EVERYDAY_BONUS = 30;
/** Ordena entre sí los de todos los días sin pesar más que las palabras que coinciden. */
const EVERYDAY_RANK_BONUS = 15;

const STOP_WORDS = new Set([
  "a", "al", "con", "de", "del", "el", "en", "la", "las", "los", "o", "para", "por", "que", "un",
  "una", "unas", "unos", "y",
]);
/** Un texto larguísimo no describe mejor un alimento y haría lenta la búsqueda. */
const MAX_QUERY_WORDS = 8;
/** Con menos letras, un error de tipeo se parece a cualquier cosa. */
const MIN_TYPO_LENGTH = 5;

/** Otras palabras del catálogo para lo mismo, y cuánto valen. Las claves van como raíz. */
const EQUIVALENTS = new Map<string, Array<[word: string, factor: number]>>([
  ["plancha", [["parrilla", 0.9], ["grill", 0.9]]],
  ["parrilla", [["grill", 0.9], ["plancha", 0.9]]],
  ["horno", [["asado", 0.8]]],
  ["hervid", [["guisado", 0.8], ["cocido", 0.7]]],
  ["milanesa", [["rebozado", 0.7], ["empanado", 0.7]]],
  ["sin azucar", [["diet", 0.9], ["sin endulzar", 0.9]]],
]);

/** Lo que dice "hervido" va antes que lo que solo dice "cocido", por largo que sea su nombre. */
const BOILED_FACTOR = 3;
/** Un alimento "cocido, asado" no es hervido. */
const DRY_COOKING = [
  "asado", "frito", "parrilla", "grill", "plancha", "horno", "rebozado", "spiedo", "revuelto",
];

/** Adjetivos que cambian de género. Los participios ("asado", "hervido") se reconocen solos. */
const ADJECTIVES = new RegExp(
  "^(amarill|baj|blanc|bland|caser|complet|cremos|crud|dur|enter|espes|fin|fresc|frit|grieg|" +
    "grues|integr|italian|larg|livian|magr|mexican|negr|oscur|roj|rubi|sec|suiz|vegetarian)[oa]$"
);

/** Otras formas de escribir lo mismo que en el catálogo. */
const PHRASES: Array<[RegExp, string]> = [
  [/\ben latas?\b/g, "enlatado"],
  [/\bsin t\.?a\.?c\.?c\b/g, "sin gluten"],
  [/\bmedias? lunas?\b/g, "medialuna"],
  [/\bbon o bon\b/g, "bombon"],
  [/\b7 up\b/g, "7up"],
  [/\bmil hojas\b/g, "milhojas"],
  [/\bcaesar\b/g, "cesar"],
  [/\bpie de\b/g, "tarta de"],
  // La masa, no la tapa de cuadril.
  [/\btapas? de (?=empanada|pascualina|tarta)/g, "tapas de "],
  [/(?<!aceites |esteroles )\bvegetales\b/g, "verduras"],
];

/** El corte con su grasa: no es una "carne magra". */
const LEAN_AND_FAT = /\bmagr[oa] y grasa\b/g;

/** "Queso en fetas" no es queso feta. */
const SLICED = /\ben fetas?\b/g;
/** En "hecho con leche", la leche no es lo que se come. */
const MADE_WITH = /\b(?:hech|preparad|cocid|cocinad|frit)[oa]s? con ([^,]+)/g;
/** Una sola palabra, como "sin azúcar": lo "reducido en azúcar" no es algo con azúcar. */
const REDUCED_IN = /\b(?:baj|reducid)[oa]s? en ([a-z]+)/g;
/** Después de la coma, otro plato que también lo tiene: "Pollo o pavo, ensalada César". */
const OTHER_DISH = /, (?:con )?(?:ensalada|sandwich|sopa|guiso)\b[^,]*/g;

/**
 * Comidas y marcas que USDA no tiene (el mate sale de TACO). Solo sirve la palabra exacta, que puede ser de un
 * alimento propio: "mate" traería "leche materna", y "tang", "tangerina".
 */
const NOT_IN_USDA = new Set([
  "mate", "yerba", "choripan", "faina", "aperol", "carbonada", "speed",
  "mantecol", "chipa", "tang", "ser", "tapas",
]);

/** "Manzana chica" es una manzana. */
const SIZE_WORDS = /\b(?:grande|median[oa]|chic[oa]|pequen[oa]|gigante)s?\b/g;

/** Después de una de estas palabras ya no se dice qué es, sino de qué o con qué. */
const PREPOSITION = /\s(?:a|al|con|de|del|en|para|sabor|sin|sobre|y)\s/;
/** En "Pechuga de pollo", el pollo también es el alimento. */
const CUTS =
  /^(?:ala|alita|bife|carne|clara|costilla|filet|lomo|muslo|pata|pechuga|semilla|yema)s? (?:y \w+ )?de (\w+)/;
/** Un "pan de carne" no es un pan con carne, ni la "pasta de maní" es pasta. */
const COMPOUND = /^(\w+)(?:,? \w+)? (?:de|para) (\w+(?: (?!con )\w+)*)/;
const STAPLES = new Set(["bebida", "harina", "leche", "pan", "pasta", "queso", "yogur"]);
/** Los que dicen qué es recién después de la coma: "Carne vacuna, peceto", "Postre, flan". */
const CATEGORIES =
  /^(?:bebida|cafe|carne|cerdo|cereal|cordero|edulcorante|golosina|pavo|pollo|postre|ternera)\b/;
/** Hay que prepararlos o diluirlos, salvo que el nombre diga que ya están listos. */
const DRY_FORM =
  /\b(?:en polvo|en cubos?|(?<!en )sec[oa]s?\b|secad|deshidratad|concentrad|condensad|(?<!sin )mezcla)/;
const OFFAL = new RegExp(
  "^(?:carne|cerdo|cordero|pollo|ternera)\\b.*\\b(?:achuras|bazo|corazon|higados?|lengua|" +
    "mollejas?|mondongo|pancreas|pulmon|rinon(?:es)?|sesos)\\b"
);
const DISH = /^[^,]* (?:con|y) /;
const READY_FORM = /(?<!sin )(?:preparad|reconstituid)[oa]|\blist[oa]s? para/;

interface Term {
  text: string;
  stem: string;
  /** Qué letras tiene, un bit por cada una: descarta rápido las que no se parecen. */
  letters: number;
  /** Pares alimento, puntaje. */
  postings: number[];
}

/** Un nombre de varias palabras que no está en el del alimento. */
interface Phrase {
  words: string[];
  stems: string[];
  score: number;
  foodIndexes: number[];
}

/** Si hay que prepararlo, o si dice que ya se preparó. */
type Form = "dry" | "prepared" | null;

/** Un detalle no describe al alimento: "hecho con leche", o una palabra que está solo en inglés. */
const DETAIL = 0;
/** Lo describe: un ingrediente a la vista, cómo es. */
const DESCRIBES = 1;
/** Dice qué alimento es. */
const NAMES = 2;

interface WordMatches {
  /** Cuánto coincide cada alimento con la palabra. */
  scores: Float32Array;
  /** Qué dice la palabra de cada alimento. */
  roles: Uint8Array;
  /** Si la palabra existe tal cual. */
  isKnown: boolean;
}

export function normalizeText(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function replacePhrases(text: string): string {
  return PHRASES.reduce((result, [phrase, word]) => result.replace(phrase, word), text);
}

/** Las palabras que dicen qué alimento es, además de la primera. */
function getKindWords(name: string): string[] {
  const [main, ...details] = normalizeText(name).split(", ");
  // Entre paréntesis va otro nombre: "Bebida energizante (Monster)".
  const synonyms = [...main.matchAll(/\(([a-z0-9]+)\)/g)].map((match) => match[1]);
  const start = main.replace(/ \(.*?\)/g, "").replace("cereal de desayuno", "cereal");
  const cutOf = CUTS.exec(start)?.[1];
  // En "Carne vacuna, fideos, y verduras" la carne es solo una parte.
  const isDish = PREPOSITION.test(start) || details.some((detail) => detail.startsWith("y "));
  const kinds = CATEGORIES.test(main) && !isDish ? details : [];
  const words = [
    ...toWords(start.split(PREPOSITION)[0]),
    ...(cutOf ? [cutOf] : []),
    ...synonyms,
    ...kinds.flatMap((kind) => toWords(` ${kind}`.split(PREPOSITION)[0]).slice(0, 1)),
  ];
  // "Yogur helado" no es un helado, ni "bife, empanado" una empanada.
  return words.filter((word) => !/(?:[ai]d|frit|crud|magr)[oa]s?$/.test(word));
}

/** Las palabras que están en el nombre pero no describen al alimento. */
function getDetailWords(name: string): string[] {
  const text = normalizeText(name);
  const details = [...text.matchAll(MADE_WITH)].map((match) => match[1]);
  const dishes = text.match(OTHER_DISH) ?? [];
  return [...details, ...(text.startsWith("lechuga") ? [] : dishes)].flatMap(toWords);
}

/** Para comparar nombres enteros sin que importen tildes, mayúsculas ni signos. */
function toKey(text: string): string {
  return (normalizeText(text).match(/[a-z0-9%]+/g) ?? []).join(" ");
}

/**
 * Las palabras que importan. "sin sal" queda como una sola, para no confundirla con "sal";
 * "sin especificar" no dice nada del alimento. "2%" conserva el signo: no es una cantidad.
 */
function toWords(text: string): string[] {
  const normalized = replacePhrases(normalizeText(text))
    .replace(LEAN_AND_FAT, "grasa")
    .replace(SLICED, "feteado")
    .replace(REDUCED_IN, "bajoEn$1")
    .replace(/\byogh?urts?\b/g, "yogur")
    // La "masa de empanada" es de la comida, no una forma de preparar.
    .replace(/\bde empanada\b/g, "de empanadas");
  const all = normalized.match(/\d+(?:[.,]\d+)?%|[a-z0-9]+(?:En[a-z]+)?/g) ?? [];
  const meaningful = all.filter((word) => !STOP_WORDS.has(word));
  const words: string[] = [];
  for (let i = 0; i < meaningful.length; i++) {
    // Como primera palabra es la comida; después, la forma de preparar una carne.
    if (meaningful[i] === "empanada" && i > 0) words.push("empanado");
    else if (meaningful[i] !== "sin") words.push(meaningful[i]);
    else if (i + 1 < meaningful.length && meaningful[++i] !== "especificar") {
      words.push(`sin ${meaningful[i]}`);
    }
  }
  return words;
}

/** Como `toKey`, pero "zanahoria" y "zanahorias" son iguales. */
function toStems(text: string): string {
  return toWords(text).map(toStem).join(" ");
}

function toQueryWords(text: string): string[] {
  const words = toWords(text);
  // Si solo hay palabras que se ignoran, puede ser el comienzo de otra: "la" de "lata".
  const searched = words.length > 0 ? words : (text.match(/[a-z0-9]+/g) ?? []);
  return [...new Set(searched)].slice(0, MAX_QUERY_WORDS);
}

/**
 * Iguala singular y plural ("panes" y "pan", "nueces" y "nuez") y el género ("asada" y
 * "asado", "negra" y "negro"). "Empanada" no: no es lo mismo que "empanado".
 */
function toStem(word: string): string {
  if (/\d/.test(word) || word.length < 3) return word;
  let stem = word;
  if (stem.length > 3) stem = stem.replace(/s$/, "");
  const isParticiple = stem.length > 4 && /[ai]d[oa]$/.test(stem) && stem !== "empanada";
  if (isParticiple || ADJECTIVES.test(stem)) return stem.slice(0, -1);
  if (stem.length > 3) stem = stem.replace(/e$/, "");
  return stem.replace(/z$/, "c");
}

function toLetters(word: string): number {
  let letters = 0;
  for (let i = 0; i < word.length; i++) letters |= 1 << (word.charCodeAt(i) & 31);
  return letters;
}

function countBits(bits: number): number {
  let count = 0;
  for (let rest = bits; rest !== 0; rest &= rest - 1) count++;
  return count;
}

/** Para el catálogo: arma el índice de a tramos. */
export async function createFoodSearch(foods: CatalogFood[]): Promise<FoodSearch> {
  const index = new FoodIndex(foods);
  await forEachInSlices(foods, (food) => index.readAliases(food));
  await forEachInSlices(foods, (_, i) => index.add(i));
  return (query, limit) => index.search(query, limit);
}

/** Para listas cortas, como la de alimentos propios. */
export function createFoodSearchSync(foods: CatalogFood[]): FoodSearch {
  const index = new FoodIndex(foods);
  foods.forEach((food) => index.readAliases(food));
  foods.forEach((_, i) => index.add(i));
  return (query, limit) => index.search(query, limit);
}

export interface MergedFoods {
  foods: CatalogFood[];
  /** Desde qué lugar son solo parecidos a lo que se escribió. */
  similarFrom: number;
}

/**
 * Junta los alimentos propios con los del catálogo. Los propios que tienen todo lo escrito van
 * primero, pero nunca sacan a los del catálogo.
 */
export function mergeMatches(own: FoodMatches, catalog: FoodMatches, limit: number): MergedFoods {
  const isCatalogFull = catalog.quality === "full" && catalog.matches.length > 0;
  const isOwnFull = own.quality === "full" && own.matches.length > 0;
  const maxOwn = catalog.matches.length > 0 ? Math.ceil(limit / 2) : limit;
  const first = own.matches.filter((match) => match.hasEveryWord).slice(0, maxOwn);
  // Los propios que apenas se parecen no aportan si en el catálogo está lo que se busca.
  const similarOwn = isCatalogFull ? [] : own.matches.filter((match) => !match.hasEveryWord);
  const rest = [...similarOwn, ...catalog.matches].sort((a, b) => b.score - a.score);
  const foods = [...first, ...rest].slice(0, limit).map((match) => match.food);
  if (isCatalogFull) return { foods, similarFrom: foods.length };
  return { foods, similarFrom: isOwnFull ? first.length : 0 };
}

interface RankedFood extends FoodMatch {
  /** Si es el alimento que se busca, y no otro que lo tiene. */
  isNamed: boolean;
}

class FoodIndex {
  private readonly terms = new Map<string, Term>();
  /**
   * Las palabras del nombre original, con los alimentos que las tienen. Aparte y sin pasarlas a
   * raíz, porque están en inglés: "salad" no es "salado".
   */
  private readonly originalTerms = new Map<string, number[]>();
  /** Lo que se suma a cada alimento sin importar qué se busque. */
  private readonly baseScores: Float32Array;
  private readonly forms: Form[] = [];
  private readonly isDish: boolean[] = [];
  private readonly compounds: Array<RegExpExecArray | null> = [];
  private readonly foods: CatalogFood[];
  /** De cada sinónimo, en cuántos alimentos está y con qué palabras del nombre. */
  private readonly aliasUses = new Map<string, { foods: number; words: Map<string, number> }>();
  /** El nombre de cada alimento y los que tiene acá, para reconocerlos escritos enteros. */
  private readonly nameKeys: string[][] = [];
  private readonly nameStems: string[] = [];
  private readonly mainSegments: string[] = [];
  /** Los nombres de acá y los sinónimos de más de una palabra. */
  private readonly phrases = new Map<string, Phrase>();

  constructor(foods: CatalogFood[]) {
    this.foods = foods;
    this.baseScores = new Float32Array(foods.length);
  }

  readAliases(food: CatalogFood) {
    if (food.aliases.length === 0) return;
    const stems = new Set(toWords(food.name).map(toStem));
    for (const alias of food.aliases) {
      let uses = this.aliasUses.get(alias);
      if (!uses) this.aliasUses.set(alias, (uses = { foods: 0, words: new Map() }));
      uses.foods++;
      for (const stem of stems) uses.words.set(stem, (uses.words.get(stem) ?? 0) + 1);
    }
  }

  /**
   * Dónde está en el nombre la palabra que reemplaza un sinónimo: la que aparece casi siempre
   * que está él. Así "aguacate" trae la palta antes que el aceite de palta. -1 si no se sabe.
   */
  private findReplacedWord(alias: string, nameStems: string[]): number {
    const uses = this.aliasUses.get(alias);
    if (!uses) return -1;
    return nameStems.findIndex((stem) => (uses.words.get(stem) ?? 0) >= uses.foods * 0.8);
  }

  add(foodIndex: number) {
    const food = this.foods[foodIndex];
    const localNames = food.originalName ? getLocalNames(food.originalName) : [];
    this.nameKeys[foodIndex] = [food.name, ...localNames].map(toKey);
    this.nameStems[foodIndex] = [food.name, ...localNames].map(toStems).join("|");
    this.mainSegments[foodIndex] = toStems(food.name.split(",")[0]);
    const nameWords = toWords(food.name);
    const nameStems = nameWords.map(toStem);
    // Una palabra repetida cuenta una sola vez, en su mejor lugar.
    const scores = new Map<string, number>();
    const addWord = (word: string, score: number) => {
      if (score > (scores.get(word) ?? 0)) scores.set(word, score);
    };
    const kindStems = new Set(getKindWords(food.name).map(toStem));
    const mainWords = new Set(toWords(food.name.split(",")[0]));
    const detailWords = new Set(
      getDetailWords(food.name).filter((word) => !mainWords.has(word))
    );
    const scoreAt = (position: number) => {
      if (position === 0) return NAME_START_SCORE;
      if (kindStems.has(nameStems[position])) return KIND_SCORE;
      return detailWords.has(nameWords[position]) ? DETAIL_SCORE : NAME_SCORE;
    };

    nameWords.forEach((word, i) => addWord(word, scoreAt(i)));
    // En "Zapallo (calabaza)" las dos palabras nombran lo mismo.
    const synonym = /^\p{L}+ \((\p{L}+)\)/u.exec(food.name)?.[1];
    if (synonym) addWord(normalizeText(synonym), NAME_START_SCORE);
    for (const alias of food.aliases) {
      const position = this.findReplacedWord(alias, nameStems);
      const words = toWords(alias);
      const score = position < 0 ? ALIAS_SCORE : scoreAt(position) * ALIAS_FACTOR;
      if (words.length > 1) this.addPhrase(foodIndex, words, score);
      else words.forEach((word) => addWord(word, score));
    }
    for (const name of localNames) {
      const words = toWords(name);
      addWord(words[0], NAME_START_SCORE * ALIAS_FACTOR);
      if (words.length > 1) this.addPhrase(foodIndex, words, NAME_START_SCORE * ALIAS_FACTOR);
    }
    // USDA lo dice en inglés aunque el nombre no: "cooked, hard-boiled" es "cocido, duro".
    if (/\bboiled\b/i.test(food.originalName ?? "")) addWord("hervido", NAME_SCORE * ALIAS_FACTOR);
    // "Fideos crudos" son los secos, que en el nombre no dicen "crudo".
    if (getPreparation(food) === "Crudo") addWord("crudo", NAME_SCORE * ALIAS_FACTOR);

    for (const [word, score] of scores) {
      let term = this.terms.get(word);
      if (!term) {
        term = { text: word, stem: toStem(word), letters: toLetters(word), postings: [] };
        this.terms.set(word, term);
      }
      term.postings.push(foodIndex, score);
    }
    for (const word of new Set(toWords(food.originalName ?? ""))) {
      const indexes = this.originalTerms.get(word);
      if (indexes) indexes.push(foodIndex);
      else this.originalTerms.set(word, [foodIndex]);
    }
    this.baseScores[foodIndex] = getBaseScore(food, nameWords.length);
    this.forms[foodIndex] = getForm(food);
    const name = normalizeText(food.name);
    this.isDish[foodIndex] = DISH.test(name);
    this.compounds[foodIndex] = CUTS.test(name) || isEveryday(food) ? null : COMPOUND.exec(name);
  }

  private addPhrase(foodIndex: number, words: string[], score: number) {
    const key = `${score} ${words.join(" ")}`;
    const phrase = this.phrases.get(key);
    if (phrase) phrase.foodIndexes.push(foodIndex);
    else {
      const stems = words.map(toStem);
      this.phrases.set(key, { words, stems, score, foodIndexes: [foodIndex] });
    }
  }

  search(query: string, limit: number): FoodMatches {
    const text = removeQuantities(replacePhrases(normalizeText(query)), {
      isNameStart: (start) => this.isNameStart(start),
      isEverydayFood: (name) => this.isEverydayFood(name),
    });
    const withoutSize = text.replace(SIZE_WORDS, "").trim();
    const key = toKey(text);
    if (withoutSize !== text && !this.nameKeys.some((names) => names.includes(key))) {
      const found = this.searchText(cleanSpaces(withoutSize), limit);
      if (found.quality === "full" && isEveryday(found.matches[0]?.food)) return found;
    }
    return this.searchText(text, limit);
  }

  private searchText(text: string, limit: number): FoodMatches {
    const words = toQueryWords(text);
    if (words.length === 0) return NO_MATCHES;

    const literal = this.scoreWords(words, false);
    // "Sin azúcar" no dice qué alimento es.
    const foodWord = Math.max(0, words.findIndex((word) => !word.startsWith("sin ")));
    const isAnyFood = words[foodWord].startsWith("sin ");
    // Cada palabra tiene que decir algo del alimento, y la primera, cuál es.
    const isNamed = (food: number) =>
      literal[foodWord].roles[food] === NAMES &&
      literal.every(({ roles }) => roles[food] !== DETAIL);
    const literalSums = sumIfAll(literal);
    const hasEveryWord = (food: number) => literalSums[food] > 0;
    const full = this.rank(literalSums, isNamed, words, limit, text, "full", hasEveryWord);
    if (full.length > 0 && (isAnyFood || full[0].isNamed)) return toMatches("full", full);

    const similar = this.scoreWords(words, true);
    const unwanted = words
      .filter((word) => word.startsWith("sin "))
      .map((word) => this.scoreWord(word.slice(4), false));
    const sums = sumClosest(similar, unwanted);
    const isSimilar = (food: number) => similar[0].roles[food] === NAMES;
    const closest = this.rank(sums, isSimilar, words, limit, text, "closest", hasEveryWord);
    if (closest.length > 0) return toMatches("closest", closest);

    // Quizás la primera palabra no era el alimento: "matambre de cerdo", "sobrecito de azúcar".
    if (words.length === 1 || isNotInUsda(words[0])) return NO_MATCHES;
    const rest = this.searchText(words.slice(1).join(" "), limit);
    // "Bizcochitos de grasa" no se parece a la grasa.
    if (rest.quality !== "full" || !isEveryday(rest.matches[0]?.food)) return NO_MATCHES;
    return { ...rest, quality: "closest" };
  }

  private scoreWords(words: string[], allowTypos: boolean): WordMatches[] {
    const matches = words.map((word) => this.scoreWord(word, allowTypos));
    this.addPhrases(words, matches);
    return matches;
  }

  private scoreWord(word: string, allowTypos: boolean): WordMatches {
    const scores = new Float32Array(this.foods.length);
    const roles = new Uint8Array(this.foods.length);
    const stem = toStem(word);
    const equivalents = (EQUIVALENTS.get(stem) ?? []).map(([text, factor]) => ({
      stem: toStem(text),
      factor,
    }));
    const prefixes: Term[] = [];
    const similar: Array<{ term: Term; factor: number }> = [];
    let isKnown = false;
    let isWholeWord = false;

    const addScore = (food: number, score: number) => {
      if (score > scores[food]) scores[food] = score;
    };
    const addTerm = ({ postings }: Term, factor: number) => {
      for (let i = 0; i < postings.length; i += 2) {
        addScore(postings[i], postings[i + 1] * factor);
        let role = DETAIL;
        if (postings[i + 1] > NAME_SCORE) role = NAMES;
        else if (postings[i + 1] > DETAIL_SCORE) role = DESCRIBES;
        roles[postings[i]] = Math.max(roles[postings[i]], role);
      }
    };

    for (const term of this.terms.values()) {
      const equivalent = equivalents.find((other) => other.stem === term.stem);
      if (term.text === word || (term.stem === stem && !isNotInUsda(word))) {
        addTerm(term, stem === "hervid" ? BOILED_FACTOR : 1);
        isKnown = true;
        isWholeWord ||= term.postings.some((value, i) => i % 2 === 1 && value > KIND_SCORE);
      } else if (equivalent) similar.push({ term, factor: equivalent.factor });
      else if (term.text.startsWith(word)) prefixes.push(term);
    }
    if (stem === "hervid") {
      this.addWetCooking(similar, (food, score) => {
        addScore(food, score);
        roles[food] = Math.max(roles[food], DESCRIBES);
      });
    }
    else similar.forEach(({ term, factor }) => addTerm(term, factor));
    if (isNotInUsda(word)) return { scores, roles, isKnown };

    // "sin sal" ya está completo: no es el comienzo de "sin salsa".
    if (!isKnown || !word.startsWith("sin ")) {
      if (!isWholeWord) prefixes.forEach((term) => addTerm(term, PREFIX_FACTOR));
      else prefixes.forEach(({ postings }) => {
        for (let i = 0; i < postings.length; i += 2) {
          addScore(postings[i], postings[i + 1] * WHOLE_WORD_PREFIX_FACTOR);
        }
      });
    }
    for (const [text, indexes] of this.originalTerms) {
      // Tres o cuatro letras coinciden de casualidad: "mate" y "mature".
      const isPrefix = word.length > 4 && text.startsWith(word);
      if (text !== word && !isPrefix) continue;
      const score = ORIGINAL_NAME_SCORE * (text === word ? 1 : PREFIX_FACTOR);
      indexes.forEach((food) => addScore(food, score));
    }
    // Una palabra que existe está bien escrita: "pollo" no es "polvo".
    if (allowTypos && !isKnown) this.addTypos(word, addTerm);
    return { scores, roles, isKnown };
  }

  private addTypos(word: string, addTerm: (term: Term, factor: number) => void) {
    const maxTypos = getMaxTypos(word);
    const letters = toLetters(word);
    const withH = toStem(`h${word}`);
    for (const term of this.terms.values()) {
      if (term.stem === withH) addTerm(term, TYPO_FACTOR);
      if (maxTypos === 0 || !hasSameStart(word, term.text)) continue;
      if (countBits(letters & ~term.letters) > maxTypos) continue;
      const typos = countTypos(word, term.text, maxTypos);
      if (typos <= maxTypos) addTerm(term, TYPO_FACTOR / typos);
    }
  }

  /** Lo guisado o cocido vale como hervido, salvo que el nombre diga que se hizo de otra forma. */
  private addWetCooking(
    similar: Array<{ term: Term; factor: number }>,
    addScore: (food: number, score: number) => void
  ) {
    const dryStems = new Set(DRY_COOKING.map(toStem));
    const dryFoods = new Set<number>();
    for (const { stem, postings } of this.terms.values()) {
      if (!dryStems.has(stem)) continue;
      for (let i = 0; i < postings.length; i += 2) dryFoods.add(postings[i]);
    }
    for (const { term, factor } of similar) {
      for (let i = 0; i < term.postings.length; i += 2) {
        if (!dryFoods.has(term.postings[i])) addScore(term.postings[i], term.postings[i + 1] * factor);
      }
    }
  }

  private isNameStart(text: string): boolean {
    const start = toStems(text);
    if (start === "") return false;
    return this.nameStems.some((names) => names.startsWith(start) || names.includes(`|${start}`));
  }

  /** Si es el nombre de un alimento de todos los días, sin detalles: "huevo", "fideos". */
  private isEverydayFood(text: string): boolean {
    const name = toStems(text);
    if (name === "") return false;
    return this.foods.some((food, i) => {
      if (!isEveryday(food)) return false;
      return this.mainSegments[i] === name || this.nameStems[i].split("|").includes(name);
    });
  }

  /**
   * Las palabras de estos nombres valen solo si se está escribiendo ese nombre, desde el
   * principio y en orden: "vaca" lleva a la "carne de vaca", pero "leche de vaca" no.
   */
  private addPhrases(words: string[], matches: WordMatches[]) {
    const stems = words.map(toStem);
    const typed = ` ${stems.join(" ")} `;
    for (const phrase of this.phrases.values()) {
      const isStarted = words.every(
        (word, i) =>
          stems[i] === phrase.stems[i] ||
          (i > 0 && i === words.length - 1 && phrase.words[i]?.startsWith(word))
      );
      if (!isStarted && !typed.includes(` ${phrase.stems.join(" ")} `)) continue;
      const isName = phrase.score > NAME_SCORE;
      words.forEach((word, i) => {
        const isWhole = phrase.stems.includes(stems[i]);
        if (!isWhole && !phrase.words.some((other) => other.startsWith(word))) return;
        const score = Math.min(phrase.score, NAME_SCORE) * (isWhole ? 1 : PREFIX_FACTOR);
        for (const food of phrase.foodIndexes) {
          matches[i].scores[food] = Math.max(matches[i].scores[food], score);
          matches[i].roles[food] = isName ? NAMES : Math.max(matches[i].roles[food], DESCRIBES);
        }
      });
    }
  }

  private rank(
    scores: Float32Array,
    isSought: (foodIndex: number) => boolean,
    words: string[],
    limit: number,
    text: string,
    quality: MatchQuality,
    hasEveryWord: (foodIndex: number) => boolean
  ): RankedFood[] {
    const key = toKey(text);
    // "Budín de limón" se parece más a un budín que al "Budín de fideos".
    const foodKey = quality === "closest" && words.length > 1 ? toKey(words[0]) : null;
    const segment = toStems(text);
    const segmentBonus = segment.includes(" ") ? MAIN_SEGMENT_BONUS : ONE_WORD_SEGMENT_BONUS;
    const typed = segment.split(" ");
    const hasAddition = / con /.test(text) && !COMPOUND.test(text);
    const isAskingForDish = words.length === 1 || / (?:con|y) /.test(text);
    const unwantedForm: Form = asksForDryForm(text) ? "prepared" : "dry";
    const matches: RankedFood[] = [];
    scores.forEach((wordsScore, i) => {
      if (wordsScore === 0) return;
      let score = wordsScore / words.length + this.baseScores[i];
      const isWholeName = this.nameKeys[i].includes(key);
      if (isWholeName) score += WHOLE_NAME_BONUS;
      else if (this.mainSegments[i] === segment) score += segmentBonus;
      else if (foodKey && this.nameKeys[i].includes(foodKey)) score += SAME_FOOD_BONUS;
      let isNamed = isWholeName || isSought(i);
      const compound = this.compounds[i];
      if (!isWholeName && compound && isOtherCompound(compound, typed, hasAddition, quality)) {
        isNamed = false;
      }
      if (!isAskingForDish && this.isDish[i]) score -= DISH_PENALTY;
      if (!isWholeName && this.forms[i] === unwantedForm) {
        score -= UNWANTED_FORM_PENALTY;
        // "Tomate con aceite" no son los tomates secos en aceite, ni una sopa es su polvo.
        if (words.length > 1) isNamed = false;
      }
      if (!isNamed) score -= OTHER_FOOD_PENALTY;
      matches.push({ food: this.foods[i], score, isNamed, hasEveryWord: hasEveryWord(i) });
    });
    return matches.sort((a, b) => b.score - a.score).slice(0, limit);
  }
}

function toMatches(quality: MatchQuality, ranked: RankedFood[]): FoodMatches {
  const matches = ranked.map(({ food, score, hasEveryWord }) => ({ food, score, hasEveryWord }));
  return { quality, matches };
}

/**
 * Si el alimento es "X de Z" y no se escribió Z es otra cosa: "leche light" no es "leche de
 * soja". Tampoco un "pan con carne" es un "pan de carne", pero sí un plato ("ensalada con atún").
 */
function isOtherCompound(
  [, head, of]: RegExpExecArray,
  typed: string[],
  hasAddition: boolean,
  quality: MatchQuality
): boolean {
  if (hasAddition && STAPLES.has(head)) return true;
  // Entre los parecidos no hace falta: "dulce de membrillo" se parece al dulce de leche.
  if (typed.length === 1 || (quality === "closest" && !hasAddition)) return false;
  return !toStems(of).split(" ").some((stem) => typed.includes(stem));
}

function isEveryday(food: CatalogFood | undefined): boolean {
  return food !== undefined && getEverydayRank(food.originalName) !== null;
}

function isNotInUsda(word: string): boolean {
  return NOT_IN_USDA.has(word) || NOT_IN_USDA.has(word.replace(/s$/, ""));
}

/**
 * Suma lo que coincide, siempre que esté la primera palabra: es la que dice qué alimento es, y
 * sin ella no se parece en nada.
 */
function sumClosest([first, ...rest]: WordMatches[], unwanted: WordMatches[]): Float32Array {
  const bestFirst = first.scores.reduce((best, score) => Math.max(best, score), 0);
  return first.scores.map((firstScore, food) => {
    if (firstScore === 0) return 0;
    // Al que pide algo "sin azúcar" no le sirve lo que la tiene en el nombre.
    if (unwanted.some(({ scores }) => scores[food] > ORIGINAL_NAME_SCORE)) return 0;
    let total = firstScore;
    for (const { scores, roles, isKnown } of rest) {
      if (scores[food] === 0 || roles[food] === DETAIL) {
        // "Wok de verduras" no se parece al aceite para wok.
        if (first.roles[food] !== NAMES && scores[food] === 0) return 0;
        continue;
      }
      total += scores[food];
      // Un posible error de tipeo solo pesa si el alimento es el que se busca: "azúcar rubia"
      // no es "pomelo rubí con azúcar".
      if (isKnown || firstScore >= bestFirst * ALIAS_FACTOR) total += PARTIAL_WORD_BONUS;
    }
    return total;
  });
}

/** Suma los puntajes de cada palabra, con cero para los alimentos a los que les falta una. */
function sumIfAll([first, ...rest]: WordMatches[]): Float32Array {
  return first.scores.map((firstScore, food) => {
    let total = firstScore;
    for (const { scores } of rest) {
      if (total === 0 || scores[food] === 0) return 0;
      total += scores[food];
    }
    return total;
  });
}

function getBaseScore(food: CatalogFood, nameWordCount: number): number {
  if (food.source === "custom") return CUSTOM_BONUS;
  const everydayRank = getEverydayRank(food.originalName);
  if (everydayRank !== null) return EVERYDAY_BONUS + everydayRank * EVERYDAY_RANK_BONUS;
  const lengthPenalty = Math.min((nameWordCount - 1) * EXTRA_WORD_PENALTY, MAX_LENGTH_PENALTY);
  const babyPenalty = /bebé|infantil/i.test(food.name) ? BABY_FOOD_PENALTY : 0;
  const name = normalizeText(food.name);
  const offalPenalty = OFFAL.test(name) || RENNET.test(name) ? OFFAL_PENALTY : 0;
  return -lengthPenalty - babyPenalty - offalPenalty;
}

/** Los de todos los días y los propios se muestran tal como están. */
function getForm(food: CatalogFood): Form {
  const name = normalizeText(food.name);
  if (food.source === "custom" || isEveryday(food)) return null;
  if (!DRY_FORM.test(name)) return null;
  return READY_FORM.test(name) ? "prepared" : "dry";
}

/** "Leche en polvo" o "fideos crudos". */
function asksForDryForm(text: string): boolean {
  return DRY_FORM.test(text) || /\bcrud[oa]s?\b/.test(text);
}

function getMaxTypos(word: string): number {
  // "sin gas" y "sin grasa" se escriben parecido y no son lo mismo.
  if (word.startsWith("sin ")) return word.length < 10 ? 0 : 1;
  if (word.length < MIN_TYPO_LENGTH || /\d/.test(word)) return 0;
  return word.length < 9 ? 1 : 2;
}

/**
 * En una palabra corta, la primera letra casi nunca es la equivocada: "yerba" no es "hierba".
 * Salvo la hache, que se olvida.
 */
function hasSameStart(word: string, term: string): boolean {
  if (word.length > 6 || word[0] === term[0]) return true;
  return term[0] === "h" && term[1] === word[0];
}

/**
 * Letras cambiadas, de más, de menos o invertidas entre lo escrito y el comienzo de
 * `term` (que puede seguir: todavía se está escribiendo). Corta al pasarse de `max`.
 */
function countTypos(word: string, term: string, max: number): number {
  if (term.length < word.length - max) return max + 1;
  const columns = Math.min(term.length, word.length + max);
  let beforePrevious: number[] = [];
  let previous = Array.from({ length: columns + 1 }, (_, j) => j);
  for (let i = 1; i <= word.length; i++) {
    const current = [i];
    let rowMin = i;
    for (let j = 1; j <= columns; j++) {
      const same = word[i - 1] === term[j - 1];
      let cost = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && word[i - 1] === term[j - 2] && word[i - 2] === term[j - 1]) {
        cost = Math.min(cost, beforePrevious[j - 2] + 1);
      }
      current.push(cost);
      if (cost < rowMin) rowMin = cost;
    }
    if (rowMin > max) return max + 1;
    beforePrevious = previous;
    previous = current;
  }
  return Math.min(...previous);
}
