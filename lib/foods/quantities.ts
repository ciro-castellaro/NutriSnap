const UNITS = "un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve";
const TENS =
  "diez|quince|veinte|veinticinco|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa";
const HUNDREDS =
  "cien|ciento|(?:dos|tres|cuatro|seis|sete|ocho|nove)cient[oa]s|quinient[oa]s|mil";
const TENS_AND_UNITS = `(?:${TENS})(?: y (?:${UNITS}))?`;
const NUMBER_WORDS =
  `${TENS_AND_UNITS}|` +
  "un|una|unos|unas|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|once|doce|trece|catorce|" +
  "dieciseis|diecisiete|dieciocho|diecinueve|" +
  "medio|media|cuarto";
const MEASURES = "g|gr|gramo|kg|kilo|kilogramo|mg|ml|cc|cm3|cl|l|lt|litro|oz|onza|lb|libra";
const CONTAINERS =
  "taza|tacita|vaso|vasito|copa|copita|plato|porcion|racion|" +
  "cuchara(?:da|dita)?s?(?: soperas?| de te)?|" +
  "cucharita|cda|cdta|cdita|feta|rodaja|lonja|jarra|tazon|diente|chorro|chorrito|sobre|sobrecito|" +
  "rebanada|tajada|trozo|pedazo|unidad|docena|punado|pizca|lata|botella|paquete|pote|bowl";
const ANY_UNIT = `(?:${MEASURES}|${CONTAINERS})(?:es|s)?`;
/** "2%" es parte del nombre, y "00" y "000" son tipos de harina. */
const DIGITS = "(?!00)\\d+(?:[.,/]\\d+)*(?! ?%)";
/** "Ciento cincuenta gramos". Sin una medida no es una cantidad: "mil hojas". */
const BIG_NUMBER = `(?:${HUNDREDS})(?: ${TENS_AND_UNITS})?(?= ${ANY_UNIT}(?![a-z0-9]))`;
const NUMBER = `(?:(?:x ?)?${DIGITS}|${BIG_NUMBER}|(?:${NUMBER_WORDS})(?= ))`;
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
const LEADING_UNIT = new RegExp(`^(?:fetas? de|(?!feta)${ANY_UNIT}(?: de)?) (?=.)`);
const ONLY_UNIT = new RegExp(`^${ANY_UNIT}(?: de)?$`);
const TRAILING_UNIT = new RegExp(`(?<=.)(?<! en| al) (?!feta)${ANY_UNIT}$`);

/**
 * Saca cuánto se comió y deja qué: "2 huevos", "100 g de pollo" o "arroz con 2 huevos". Recibe
 * texto ya normalizado. Queda vacío si solo había cantidades.
 *
 * Saca lo menos posible: si con parte de lo escrito ya empieza el nombre de un alimento, lo
 * demás no es una cantidad ("copa helada", "1 bowl de burrito").
 */
export function removeQuantities(
  text: string,
  names: { isNameStart(text: string): boolean; isEverydayFood(text: string): boolean }
): string {
  const typed = cleanSpaces(text.replace(/[½¼¾]/g, " 1/2 "));
  const withoutAmounts = cleanSpaces(typed.replace(AMOUNT, " "))
    .replace(LEADING_UNIT, "")
    .replace(TRAILING_UNIT, "");
  if (withoutAmounts === typed) return typed;
  const withoutMeasures = cleanSpaces(typed.replace(MEASURED_AMOUNT, " "));
  // "Plato de fideos" son fideos, aunque haya comidas congeladas que se llamen así.
  const isServing = withoutMeasures.endsWith(` de ${withoutAmounts}`);
  if (isServing && names.isEverydayFood(withoutAmounts)) return withoutAmounts;
  const candidates = [typed, typed.replace(LEADING_NUMBER, ""), withoutMeasures];
  // "100 g" no es el comienzo de "galletitas".
  const isName = (candidate: string) => !ONLY_UNIT.test(candidate) && names.isNameStart(candidate);
  return candidates.find(isName) ?? withoutAmounts;
}

export function cleanSpaces(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
