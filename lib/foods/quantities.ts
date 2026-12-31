const NUMBER = /^x?\d+(?:[.,/]\d+)*$/;
/** "00" y "000" son tipos de harina, no cantidades. */
const FLOUR_TYPE = /^0{2,}(?:\/0{2,})*$/;
const NUMBER_WORDS = new Set([
  "un", "una", "unos", "unas", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho",
  "nueve", "diez", "doce", "medio", "media", "cuarto",
]);
const MEASURES = [
  "g", "gr", "gramo", "kg", "kilo", "kilogramo", "mg", "ml", "cc", "cl", "l", "lt", "litro",
  "oz", "onza", "lb", "libra",
];
const UNITS = new Set([
  ...MEASURES, "taza", "tacita", "vaso", "vasito", "copa", "plato", "porcion", "racion",
  "cucharada", "cucharadita", "cda", "cdta", "feta", "rodaja", "rebanada", "tajada", "trozo",
  "pedazo", "unidad", "docena", "punado", "pizca", "lata", "botella", "paquete", "pote", "bowl",
]);
const MEASURED = new RegExp(`^\\d+(?:${MEASURES.join("|")})s?$`);

function isUnit(word: string | undefined): boolean {
  if (word === undefined) return false;
  return UNITS.has(word) || UNITS.has(word.replace(/s$/, "")) || UNITS.has(word.replace(/es$/, ""));
}

/** Sin una cantidad al lado, "feta" es el queso. */
function isPlainUnit(word: string | undefined): boolean {
  return isUnit(word) && word !== "feta";
}

function isNumber(word: string | undefined): boolean {
  if (word === undefined || FLOUR_TYPE.test(word)) return false;
  return NUMBER.test(word) || MEASURED.test(word);
}

/**
 * Saca cuánto se comió y deja qué: "2 huevos", "100 g de pollo" o "arroz 150g". Los números
 * que son parte del nombre quedan: "leche 2%", "7up", "harina 000". Recibe texto ya
 * normalizado. Queda vacío si solo había cantidades.
 */
export function removeQuantities(text: string): string {
  const words =
    text
      .replace(/[½¼¾]/g, " 1 ")
      .match(/\d+(?:[.,/]\d+)*(?:\s*%|(?![\da-z]))|[a-z0-9]+/g) ?? [];

  let start = 0;
  for (let previous = -1; previous !== start; ) {
    previous = start;
    while (
      isNumber(words[start]) ||
      (start + 1 < words.length && NUMBER_WORDS.has(words[start])) ||
      (start > 0 && words[start] === "y" && NUMBER_WORDS.has(words[start + 1]))
    ) {
      start++;
    }
    const next = words[start + 1];
    if (start > previous ? isUnit(words[start]) : next && isPlainUnit(words[start])) start++;
    else if (words[start] === "feta" && next === "de") start++;
    if (start > previous && words[start] === "de") start++;
  }

  const kept: string[] = [];
  for (let i = start; i < words.length; i++) {
    const isLast = i === words.length - 1;
    if (words[i] === "x" && isNumber(words[i + 1])) continue;
    if ((isNumber(words[i]) || NUMBER_WORDS.has(words[i])) && isUnit(words[i + 1])) i++;
    else if (MEASURED.test(words[i]) || (isLast && isNumber(words[i]))) continue;
    else if (isLast && kept.length > 0 && isPlainUnit(words[i])) continue;
    else kept.push(words[i]);
  }
  return kept.join(" ");
}
