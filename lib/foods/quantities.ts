const NUMBER_WORDS =
  "un|una|unos|unas|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|" +
  "quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|treinta|cuarenta|cincuenta|cien|" +
  "medio|media|cuarto";
const MEASURES = "g|gr|gramo|kg|kilo|kilogramo|mg|ml|cc|cl|l|lt|litro|oz|onza|lb|libra";
const CONTAINERS =
  "taza|tacita|vaso|vasito|copa|plato|porcion|racion|cucharada|cucharadita|cda|cdta|feta|rodaja|" +
  "rebanada|tajada|trozo|pedazo|unidad|docena|punado|pizca|lata|botella|paquete|pote|bowl";
const ANY_UNIT = `(?:${MEASURES}|${CONTAINERS})(?:es|s)?`;
/** "2%" es parte del nombre, y "00" y "000" son tipos de harina. */
const DIGITS = "(?!00)\\d+(?:[.,/]\\d+)*(?! ?%)";
const NUMBER = `(?:(?:x ?)?${DIGITS}|(?:${NUMBER_WORDS})(?= ))`;
const AND_HALF = "(?: y (?:medi[oa]|cuarto))?";

/**
 * Un número con su unidad, si tiene: "2", "150g", "una taza y media", "tres cuartos de taza".
 * En "7up" no hay: después del número sigue el nombre.
 */
function createAmount(units: string): RegExp {
  return new RegExp(
    `(?<![a-z0-9.,/-])${NUMBER}(?: (?:cuarto|tercio|medio)s?)?${AND_HALF}(?:(?: de)? ?${units})?` +
      `(?![a-z0-9]|[.,/]\\d)${AND_HALF}(?: de(?= |$))?`,
    "g"
  );
}

const LEADING_NUMBER = new RegExp(`^${NUMBER} `);
const MEASURED_AMOUNT = createAmount(`(?:${MEASURES})s?`);
const AMOUNT = createAmount(ANY_UNIT);
/**
 * Sin número también puede decir cuánto. Pero "feta" sola, o en "queso feta", es el queso, y
 * "en lata" es enlatado.
 */
const LEADING_UNIT = new RegExp(`^(?:feta de|(?!feta)${ANY_UNIT}(?: de)?) (?=.)`);
const ONLY_UNIT = new RegExp(`^${ANY_UNIT}(?: de)?$`);
const TRAILING_UNIT = new RegExp(`(?<=.)(?<! en) (?!feta)${ANY_UNIT}$`);

/**
 * Saca cuánto se comió y deja qué: "2 huevos", "100 g de pollo" o "arroz con 2 huevos". Recibe
 * texto ya normalizado. Queda vacío si solo había cantidades.
 *
 * Saca lo menos posible: si con parte de lo escrito ya empieza el nombre de un alimento, lo
 * demás no es una cantidad ("copa helada", "1 bowl de burrito").
 */
export function removeQuantities(text: string, isNameStart: (text: string) => boolean): string {
  const typed = cleanSpaces(text.replace(/[½¼¾]/g, " 1/2 "));
  const withoutAmounts = cleanSpaces(typed.replace(AMOUNT, " "))
    .replace(LEADING_UNIT, "")
    .replace(TRAILING_UNIT, "");
  if (withoutAmounts === typed) return typed;
  const candidates = [
    typed,
    typed.replace(LEADING_NUMBER, ""),
    cleanSpaces(typed.replace(MEASURED_AMOUNT, " ")),
  ];
  // "100 g" no es el comienzo de "galletitas".
  const isName = (candidate: string) => !ONLY_UNIT.test(candidate) && isNameStart(candidate);
  return candidates.find(isName) ?? withoutAmounts;
}

function cleanSpaces(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
