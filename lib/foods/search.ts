import { getEverydayRank } from "@/lib/foods/everyday";
import type { CatalogFood } from "@/lib/foods/types";

export interface FoodMatch {
  food: CatalogFood;
  score: number;
  /** Si solo coincide suponiendo que hubo un error de tipeo. */
  isGuess: boolean;
}

/** Busca en un conjunto fijo de alimentos. Devuelve los mejores, del más al menos relevante. */
export type FoodSearch = (query: string, limit: number) => FoodMatch[];

/** Dónde aparece un término: cuanto más arriba, más dice sobre qué alimento es. */
const FIELD = { nameStart: 0, name: 1, wholeAlias: 2, alias: 3, original: 4 } as const;
type Field = (typeof FIELD)[keyof typeof FIELD];

const EXACT_SCORE: Record<Field, number> = {
  [FIELD.nameStart]: 100,
  [FIELD.wholeAlias]: 95,
  [FIELD.name]: 60,
  [FIELD.alias]: 50,
  [FIELD.original]: 30,
};
/** Una palabra a medio escribir vale menos que una completa en el mismo lugar. */
const PREFIX_FACTOR = 0.6;
const TYPO_FACTOR = 0.4;

const EXTRA_WORD_PENALTY = 4;
const MAX_LENGTH_PENALTY = 32;
const BABY_FOOD_PENALTY = 30;
const CUSTOM_BONUS = 50;
const EVERYDAY_BONUS = 30;
/** Ordena entre sí los de todos los días sin pesar más que las palabras que coinciden. */
const EVERYDAY_RANK_BONUS = 15;

const STOP_WORDS = new Set(["a", "al", "con", "de", "del", "el", "en", "la", "las", "los", "o", "para", "por", "y"]);

interface Term {
  text: string;
  stem: string;
  /** Pares alimento, campo. */
  postings: number[];
}

// Mientras se arma el índice, cada cuánto se le devuelve el control al navegador.
const INDEX_SLICE_MS = 8;

export function normalizeText(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function toWords(text: string): string[] {
  return normalizeText(text).match(/[a-z0-9]+/g) ?? [];
}

function withoutStopWords(words: string[]): string[] {
  return words.filter((word) => !STOP_WORDS.has(word));
}

/** Iguala singular y plural: "fideos" y "fideo", "panes" y "pan", "nueces" y "nuez". */
function toStem(word: string): string {
  if (/\d/.test(word) || word.length < 3) return word;
  let stem = word;
  if (stem.length > 3) stem = stem.replace(/s$/, "");
  if (stem.length > 3) stem = stem.replace(/e$/, "");
  return stem.replace(/z$/, "c");
}

/**
 * Arma el índice de a tramos, para no congelar la pantalla en un teléfono con los miles
 * de alimentos del catálogo.
 */
export async function createFoodSearch(foods: CatalogFood[]): Promise<FoodSearch> {
  const index = new FoodIndex(foods);
  let sliceStart = performance.now();
  for (let i = 0; i < foods.length; i++) {
    index.add(i);
    if (performance.now() - sliceStart > INDEX_SLICE_MS) {
      await new Promise((resolve) => setTimeout(resolve));
      sliceStart = performance.now();
    }
  }
  return (query, limit) => index.search(query, limit);
}

/** Para listas cortas, como la de alimentos propios. */
export function createFoodSearchSync(foods: CatalogFood[]): FoodSearch {
  const index = new FoodIndex(foods);
  foods.forEach((_, i) => index.add(i));
  return (query, limit) => index.search(query, limit);
}

/** Une resultados de varias búsquedas en un solo orden. */
export function mergeMatches(groups: FoodMatch[][], limit: number): CatalogFood[] {
  const matches = groups.flat();
  const literal = matches.filter((match) => !match.isGuess);
  return (literal.length > 0 ? literal : matches)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((match) => match.food);
}

class FoodIndex {
  private readonly terms = new Map<string, Term>();
  /** Lo que se suma a cada alimento sin importar qué se busque. */
  private readonly baseScores: Float32Array;
  private readonly foods: CatalogFood[];

  constructor(foods: CatalogFood[]) {
    this.foods = foods;
    this.baseScores = new Float32Array(foods.length);
  }

  add(foodIndex: number) {
    const food = this.foods[foodIndex];
    const nameWords = withoutStopWords(toWords(food.name));
    // Una palabra repetida cuenta una sola vez, en su mejor lugar.
    const fields = new Map<string, Field>();
    const addWord = (word: string, field: Field) => {
      const current = fields.get(word);
      if (current === undefined || EXACT_SCORE[field] > EXACT_SCORE[current]) fields.set(word, field);
    };

    nameWords.forEach((word, i) => {
      // "sin sal" no es sal: se encuentra, pero después de los que sí la tienen en el nombre.
      if (nameWords[i - 1] === "sin") addWord(word, FIELD.original);
      else addWord(word, i === 0 ? FIELD.nameStart : FIELD.name);
    });
    for (const alias of food.aliases) {
      const words = withoutStopWords(toWords(alias));
      for (const word of words) addWord(word, words.length === 1 ? FIELD.wholeAlias : FIELD.alias);
    }
    if (food.originalName) {
      for (const word of toWords(food.originalName)) addWord(word, FIELD.original);
    }

    for (const [word, field] of fields) {
      let term = this.terms.get(word);
      if (!term) {
        term = { text: word, stem: toStem(word), postings: [] };
        this.terms.set(word, term);
      }
      term.postings.push(foodIndex, field);
    }
    this.baseScores[foodIndex] = getBaseScore(food, nameWords.length);
  }

  search(query: string, limit: number): FoodMatch[] {
    const allWords = toWords(query);
    const words = withoutStopWords(allWords);
    const terms = words.length > 0 ? words : allWords;
    if (terms.length === 0) return [];
    const literal = this.find(terms, false);
    if (literal) return this.rank(literal, terms.length, false, limit);
    const guesses = this.find(terms, true);
    return guesses ? this.rank(guesses, terms.length, true, limit) : [];
  }

  /** Puntaje de los alimentos que tienen todas las palabras, o null si no hay ninguno. */
  private find(words: string[], allowTypos: boolean): Float32Array | null {
    let total: Float32Array | null = null;
    for (const word of words) {
      const scores = this.scoreWord(word, allowTypos);
      if (total) {
        for (let i = 0; i < scores.length; i++) {
          scores[i] = scores[i] > 0 && total[i] > 0 ? scores[i] + total[i] : 0;
        }
      }
      total = scores;
    }
    return total?.some((score) => score > 0) ? total : null;
  }

  private scoreWord(word: string, allowTypos: boolean): Float32Array {
    const scores = new Float32Array(this.foods.length);
    const stem = toStem(word);
    const maxTypos = allowTypos ? getMaxTypos(word) : 0;
    for (const term of this.terms.values()) {
      let factor = 0;
      if (term.text === word || term.stem === stem) factor = 1;
      else if (term.text.startsWith(word)) factor = PREFIX_FACTOR;
      else if (maxTypos > 0) {
        const typos = countTypos(word, term.text, maxTypos);
        if (typos <= maxTypos) factor = TYPO_FACTOR / typos;
      }
      if (factor === 0) continue;
      for (let i = 0; i < term.postings.length; i += 2) {
        const food = term.postings[i];
        const score = EXACT_SCORE[term.postings[i + 1] as Field] * factor;
        if (score > scores[food]) scores[food] = score;
      }
    }
    return scores;
  }

  private rank(
    scores: Float32Array,
    wordCount: number,
    isGuess: boolean,
    limit: number
  ): FoodMatch[] {
    const matches: FoodMatch[] = [];
    scores.forEach((score, i) => {
      if (score > 0) {
        matches.push({
          food: this.foods[i],
          score: score / wordCount + this.baseScores[i],
          isGuess,
        });
      }
    });
    return matches.sort((a, b) => b.score - a.score).slice(0, limit);
  }
}

function getBaseScore(food: CatalogFood, nameWordCount: number): number {
  if (food.source === "custom") return CUSTOM_BONUS;
  const everydayRank = getEverydayRank(food.originalName);
  if (everydayRank !== null) return EVERYDAY_BONUS + everydayRank * EVERYDAY_RANK_BONUS;
  const lengthPenalty = Math.min((nameWordCount - 1) * EXTRA_WORD_PENALTY, MAX_LENGTH_PENALTY);
  return -lengthPenalty - (/bebé|infantil/i.test(food.name) ? BABY_FOOD_PENALTY : 0);
}

function getMaxTypos(word: string): number {
  if (word.length < 4) return 0;
  return word.length < 8 ? 1 : 2;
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
