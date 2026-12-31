import { getEverydayRank, getLocalNames } from "@/lib/foods/everyday";
import { getPreparation } from "@/lib/foods/preparation";
import { removeQuantities } from "@/lib/foods/quantities";
import { forEachInSlices } from "@/lib/foods/slices";
import type { CatalogFood } from "@/lib/foods/types";

/**
 * Qué tan bien responde a lo escrito: tiene todas las palabras, o es lo más parecido (le
 * faltan algunas, o las tiene suponiendo un error de tipeo).
 */
export type MatchQuality = "full" | "closest";

export interface FoodMatches {
  quality: MatchQuality;
  /** Del más al menos relevante. */
  matches: Array<{ food: CatalogFood; score: number }>;
}

/** Busca en un conjunto fijo de alimentos. */
export type FoodSearch = (query: string, limit: number) => FoodMatches;

const NO_MATCHES: FoodMatches = { quality: "full", matches: [] };

const NAME_START_SCORE = 100;
const NAME_SCORE = 60;
const ALIAS_SCORE = 50;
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
/** Con una sola palabra no alcanza: "queso" es la mozzarella antes que "Queso, blanco seco". */
const ONE_WORD_SEGMENT_BONUS = 40;

const EXTRA_WORD_PENALTY = 4;
const MAX_LENGTH_PENALTY = 32;
const BABY_FOOD_PENALTY = 30;
const CUSTOM_BONUS = 50;
const EVERYDAY_BONUS = 30;
/** Ordena entre sí los de todos los días sin pesar más que las palabras que coinciden. */
const EVERYDAY_RANK_BONUS = 15;

const STOP_WORDS = new Set([
  "a", "al", "con", "de", "del", "el", "en", "la", "las", "los", "o", "para", "por", "un", "una",
  "unas", "unos", "y",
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
const DRY_COOKING = ["asado", "frito", "parrilla", "grill", "plancha", "horno", "rebozado", "spiedo", "revuelto"];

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
];

/**
 * Comidas de acá que USDA no tiene. Solo sirve la palabra exacta, que puede ser de un
 * alimento propio: "mate" traería "leche materna".
 */
const NOT_IN_USDA = new Set(["mate", "yerba", "choripan"]);

interface Term {
  text: string;
  stem: string;
  /** Qué letras tiene, un bit por cada una: descarta rápido las que no se parecen. */
  letters: number;
  /** Pares alimento, puntaje. */
  postings: number[];
}

export function normalizeText(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function replacePhrases(text: string): string {
  return PHRASES.reduce((result, [phrase, word]) => result.replace(phrase, word), text);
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
  const all =
    replacePhrases(normalizeText(text)).match(/\d+(?:[.,]\d+)?%|[a-z0-9]+/g) ?? [];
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

/** Une varias búsquedas en un solo orden. Solo quedan las que mejor responden a lo escrito. */
export function mergeMatches(
  groups: FoodMatches[],
  limit: number
): { foods: CatalogFood[]; quality: MatchQuality } {
  const found = groups.filter((group) => group.matches.length > 0);
  const isFull = found.length === 0 || found.some((group) => group.quality === "full");
  const quality = isFull ? "full" : "closest";
  const foods = found
    .filter((group) => group.quality === quality)
    .flatMap((group) => group.matches)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((match) => match.food);
  return { foods, quality };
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
  private readonly foods: CatalogFood[];
  /** De cada sinónimo, en cuántos alimentos está y con qué palabras del nombre. */
  private readonly aliasUses = new Map<string, { foods: number; words: Map<string, number> }>();
  /** El nombre de cada alimento y los que tiene acá, para reconocerlos escritos enteros. */
  private readonly nameKeys: string[][] = [];
  private readonly nameStems: string[] = [];
  private readonly mainSegments: string[] = [];
  /** Los nombres de acá de más de una palabra, como raíces. */
  private readonly localNames: Array<{ foodIndex: number; stems: string[] }> = [];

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
    const scoreAt = (position: number) => (position === 0 ? NAME_START_SCORE : NAME_SCORE);

    nameWords.forEach((word, i) => addWord(word, scoreAt(i)));
    // En "Zapallo (calabaza)" las dos palabras nombran lo mismo.
    const synonym = /^\p{L}+ \((\p{L}+)\)/u.exec(food.name)?.[1];
    if (synonym) addWord(normalizeText(synonym), NAME_START_SCORE);
    for (const alias of food.aliases) {
      const position = this.findReplacedWord(alias, nameStems);
      const words = toWords(alias);
      // Una parte sola dice menos: "manteca de maní" no es lo que busca quien escribe "manteca".
      const replaced = words.length > 1 ? NAME_SCORE : scoreAt(position);
      const score = position < 0 ? ALIAS_SCORE : replaced * ALIAS_FACTOR;
      for (const word of words) addWord(word, score);
    }
    for (const name of localNames) {
      const words = toWords(name);
      addWord(words[0], NAME_START_SCORE * ALIAS_FACTOR);
      if (words.length > 1) this.localNames.push({ foodIndex, stems: words.map(toStem) });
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
  }

  search(query: string, limit: number): FoodMatches {
    const text = removeQuantities(replacePhrases(normalizeText(query)), (start) =>
      this.isNameStart(start)
    );
    const words = toQueryWords(text);
    if (words.length === 0) return NO_MATCHES;

    const literal = words.map((word) => this.scoreWord(word, false).scores);
    this.addLocalNames(words, literal);
    const full = this.rank(sumIfAll(literal), words.length, limit, text);
    if (full.length > 0) return { quality: "full", matches: full };
    return { quality: "closest", matches: this.rank(this.sumClosest(words), words.length, limit) };
  }

  /**
   * Suma lo que coincide, siempre que esté la primera palabra: es la que dice qué alimento
   * es, y sin ella no se parece en nada.
   */
  private sumClosest(words: string[]): Float32Array {
    const [first, ...rest] = words.map((word) => this.scoreWord(word, true));
    // Al que pide algo "sin azúcar" no le sirve lo que la tiene en el nombre.
    const unwanted = words
      .filter((word) => word.startsWith("sin "))
      .map((word) => this.scoreWord(word.slice(4), false).scores);
    const bestFirst = first.scores.reduce((best, score) => Math.max(best, score), 0);
    return first.scores.map((firstScore, food) => {
      if (firstScore === 0) return 0;
      if (unwanted.some((scores) => scores[food] > ORIGINAL_NAME_SCORE)) return 0;
      let total = firstScore;
      for (const { scores, isKnown } of rest) {
        if (scores[food] === 0) continue;
        total += scores[food];
        // Un posible error de tipeo solo pesa si el alimento es el que se busca: "azúcar rubia"
        // no es "pomelo rubí con azúcar".
        if (isKnown || firstScore >= bestFirst * ALIAS_FACTOR) total += PARTIAL_WORD_BONUS;
      }
      return total;
    });
  }

  /** Cuánto coincide cada alimento con una palabra, y si la palabra existe tal cual. */
  private scoreWord(
    word: string,
    allowTypos: boolean
  ): { scores: Float32Array; isKnown: boolean } {
    const scores = new Float32Array(this.foods.length);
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
      for (let i = 0; i < postings.length; i += 2) addScore(postings[i], postings[i + 1] * factor);
    };

    for (const term of this.terms.values()) {
      const equivalent = equivalents.find((other) => other.stem === term.stem);
      if (term.text === word || term.stem === stem) {
        addTerm(term, stem === "hervid" ? BOILED_FACTOR : 1);
        isKnown = true;
        isWholeWord ||= term.postings.some((value, i) => i % 2 === 1 && value > NAME_SCORE);
      } else if (equivalent) similar.push({ term, factor: equivalent.factor });
      else if (term.text.startsWith(word)) prefixes.push(term);
    }
    if (stem === "hervid") this.addWetCooking(similar, addScore);
    else similar.forEach(({ term, factor }) => addTerm(term, factor));
    if (NOT_IN_USDA.has(word.replace(/s$/, ""))) return { scores, isKnown };

    // "sin sal" ya está completo: no es el comienzo de "sin salsa".
    if (!isKnown || !word.startsWith("sin ")) {
      const factor = isWholeWord ? WHOLE_WORD_PREFIX_FACTOR : PREFIX_FACTOR;
      prefixes.forEach((term) => addTerm(term, factor));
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
    return { scores, isKnown };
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

  /**
   * Las demás palabras de un nombre de acá valen solo junto a la primera: "sin azúcar" lleva al
   * yogur en "yogur sin azúcar", pero no en "leche sin azúcar".
   */
  private addLocalNames(words: string[], scores: Float32Array[]) {
    const stems = words.map(toStem);
    for (const { foodIndex, stems: localStems } of this.localNames) {
      if (!stems.includes(localStems[0])) continue;
      stems.forEach((stem, i) => {
        if (localStems.includes(stem)) {
          scores[i][foodIndex] = Math.max(scores[i][foodIndex], NAME_SCORE * ALIAS_FACTOR);
        }
      });
    }
  }

  private rank(
    scores: Float32Array,
    wordCount: number,
    limit: number,
    text = ""
  ): FoodMatches["matches"] {
    const key = toKey(text);
    const segment = toStems(text);
    const segmentBonus = segment.includes(" ") ? MAIN_SEGMENT_BONUS : ONE_WORD_SEGMENT_BONUS;
    const matches: FoodMatches["matches"] = [];
    scores.forEach((wordsScore, i) => {
      if (wordsScore === 0) return;
      let score = wordsScore / wordCount + this.baseScores[i];
      if (this.nameKeys[i].includes(key)) score += WHOLE_NAME_BONUS;
      else if (this.mainSegments[i] === segment) score += segmentBonus;
      matches.push({ food: this.foods[i], score });
    });
    return matches.sort((a, b) => b.score - a.score).slice(0, limit);
  }
}

/** Suma los puntajes de cada palabra, con cero para los alimentos a los que les falta una. */
function sumIfAll(scores: Float32Array[]): Float32Array {
  const [first, ...rest] = scores;
  return first.map((firstScore, food) => {
    let total = firstScore;
    for (const wordScores of rest) {
      if (total === 0 || wordScores[food] === 0) return 0;
      total += wordScores[food];
    }
    return total;
  });
}

function getBaseScore(food: CatalogFood, nameWordCount: number): number {
  if (food.source === "custom") return CUSTOM_BONUS;
  const everydayRank = getEverydayRank(food.originalName);
  if (everydayRank !== null) return EVERYDAY_BONUS + everydayRank * EVERYDAY_RANK_BONUS;
  const lengthPenalty = Math.min((nameWordCount - 1) * EXTRA_WORD_PENALTY, MAX_LENGTH_PENALTY);
  return -lengthPenalty - (/bebé|infantil/i.test(food.name) ? BABY_FOOD_PENALTY : 0);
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
