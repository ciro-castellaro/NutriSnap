const NUMBER_WORDS =
  "un|una|unos|unas|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|" +
  "quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|treinta|cuarenta|cincuenta|cien|" +
  "medio|media|cuarto";
const UNITS =
  "(?:g|gr|gramo|kg|kilo|kilogramo|mg|ml|cc|cl|l|lt|litro|oz|onza|lb|libra|taza|tacita|vaso|" +
  "vasito|copa|plato|porcion|racion|cucharada|cucharadita|cda|cdta|feta|rodaja|rebanada|tajada|" +
  "trozo|pedazo|unidad|docena|punado|pizca|lata|botella|paquete|pote|bowl)(?:es|s)?";
/** "2%" es parte del nombre, y "00" y "000" son tipos de harina. */
const DIGITS = "(?!00)\\d+(?:[.,/]\\d+)*(?! ?%)";
const AND_HALF = "(?: y (?:medi[oa]|cuarto))?";

/** Un número con su unidad, si tiene. En "7up" no hay: después del número sigue el nombre. */
const AMOUNT = new RegExp(
  `(?<![a-z0-9.,/-])(?:(?:x ?)?${DIGITS}|(?:${NUMBER_WORDS})(?= ))${AND_HALF}(?: ?${UNITS})?` +
    `(?![a-z0-9]|[.,/]\\d)${AND_HALF}(?: de(?= ))?`,
  "g"
);
/** Sin número también puede decir cuánto. Pero "feta" sola, o en "queso feta", es el queso, y "en lata" es enlatado. */
const LEADING_UNIT = new RegExp(`^(?:feta de|(?!feta)${UNITS}(?: de)?) (?=.)`);
const TRAILING_UNIT = new RegExp(`(?<=.)(?<! en) (?!feta)${UNITS}$`);

/**
 * Saca cuánto se comió y deja qué: "2 huevos", "100 g de pollo" o "arroz con 2 huevos". Recibe
 * texto ya normalizado. Queda vacío si solo había cantidades.
 */
export function removeQuantities(text: string): string {
  return cleanSpaces(cleanSpaces(text.replace(/[½¼¾]/g, " 1/2 ")).replace(AMOUNT, " "))
    .replace(LEADING_UNIT, "")
    .replace(TRAILING_UNIT, "");
}

function cleanSpaces(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
