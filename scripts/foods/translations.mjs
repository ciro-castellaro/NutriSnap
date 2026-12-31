// Traducciones al español (translations.json) y controles que se corren al armar la base.
import fs from "node:fs";

const FILE = new URL("./translations.json", import.meta.url);
const ALIASES_FILE = new URL("./aliases.json", import.meta.url);

const toKey = (name) => name.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Lee { [FDC ID]: { en, es, detail?, aliases? } }. `en` es el nombre de USDA que se tradujo y
 * `detail` un dato de USDA que lo distingue de otro con el mismo nombre. No lleva cantidades,
 * que cambian con cada versión: las agrega el armado (`describeDifference`).
 */
export function createTranslator() {
  const byId = JSON.parse(fs.readFileSync(FILE, "utf8"));
  const byName = new Map();
  for (const translation of Object.values(byId)) {
    if (!byName.has(toKey(translation.en))) byName.set(toKey(translation.en), translation);
  }

  // USDA le da otro FDC ID a cada alimento que actualiza: ahí vale la del mismo nombre.
  return ({ fdcId, originalName }) => {
    const own = byId[fdcId];
    if (own && toKey(own.en) === toKey(originalName)) return { translation: own };
    return { translation: byName.get(toKey(originalName)), previousName: own?.en };
  };
}

/** Agrega a un alimento los otros nombres que corresponden a las palabras del suyo. */
export function createAliasFinder() {
  const rules = Object.entries(JSON.parse(fs.readFileSync(ALIASES_FILE, "utf8"))).map(
    ([term, aliases]) => ({ pattern: new RegExp(`(?<![\\p{L}])${term}(?![\\p{L}])`, "iu"), aliases })
  );
  return (name, own = []) => {
    // "Sin papas" no tiene que aparecer al buscar "patata".
    const contents = name.replace(/(?<!\p{L})(sin|ni|no)(?!\p{L})((?! con )[^,;()])*/giu, "");
    const found = rules.filter(({ pattern }) => pattern.test(contents)).flatMap(({ aliases }) => aliases);
    const lowerName = name.toLowerCase();
    return [...new Set([...own, ...found])].filter((alias) => !lowerName.includes(alias.toLowerCase()));
  };
}

const ENGLISH_WORDS =
  /(?<![\p{L}'’&-])(with|without|and|or|the|of|from|raw|cooked|boiled|roasted|baked|fried|dried|dry|frozen|canned|fresh|fat|meat|skin|bone|lean|only|added|salt|sugar|sweetened|unsweetened|milk|cheese|bread|rice|beef|pork|chicken|turkey|fish|lamb|egg|eggs|beans|seeds|nuts|juice|water|sauce|soup|oil|flour|whole|white|brown|green|yellow|black|sweet|plain|flavored|cream|butter|cake|cookies|pie|apple|orange|corn|wheat|potato|potatoes|tomato|vegetables|fruit|made|prepared|ready|eaten|not|no added|drained|chopped|sliced|mix|powder|low|reduced|free)(?![\p{L}'’&-])/u;

// Nombres que en español se usan así.
const KEPT_IN_ENGLISH = /\b(corned beef|roast beef|(trail|fruit) mix|mix de|cream soda|boston cream pie|lemon pie|frito pie|green goddess|cream of wheat|gefilte fish|seven and seven|frozen)\b/gi;

// Cada regla compara el nombre de USDA con el traducido.
const CHECKS = [
  ["crudo", /\braw\b(?!.*\bcooked\b)/i, /\bcrud[oa]s?\b/i],
  ["cocido", /\bcooked\b(?! ham)/i, /\b(precocid|cocid|cocinad|cocci[oó]n)/i],
  ["sin cocinar", /\buncooked\b/i, /\b(crud[oa]s?|sin cocinar|sin cocción)\b/i],
  ["sin", /\b(without|no(?!\.)|unsalted|unsweetened|skinless|boneless|uncreamed)\b(?! name)/i, /\b(sin|no|ningún)\b/i],
  ["con", /\bwith\b/i, /\b(con|sabor|al|a la|a las|y|en|de)\b/i],
  ["seco", /\bdried\b/i, /\b(sec[oa]s?|desecad|deshidratad|en polvo|pasas?|orejones|secad|liofilizad|semisec)/i],
  ["congelado", /\bfrozen\b(?! (yogurt|dessert|drink|novelties|daiquiri|margarita|custard|dairy))/i, /\b(congelad|helad|frozen|granizad)/i],
  ["enlatado", /\bcanned\b/i, /\b(enlatad|en lata|lata|en conserva|envasad)/i],
  ["hojas", /\b(leaf|leaves)\b/i, /\b(hojas?|hebras|laurel|en rama)\b/i],
  ["piel o cáscara", /\b(skins?|skinless|peels?|peeled|unpeeled|rinds?)\b/i, /(piel|cáscara|pelad|pelar|chicharr)/i],
  ["hueso", /\b((?<!t-)bones?(?! health)|bone-in|boneless|deboned)\b/i, /(hues|espina|médula)/i],
  ["semillas", /\b(?<!pumpkin )(seeds?|seeded|seedless)\b/i, /(semilla|pepita|sésamo)/i],
  ["jugo", /\bjuices?\b(?! drink)/i, /(jugo|juice|néctar)/i],
  ["aceite", /\boils?\b/i, /aceite/i],
  ["jarabe", /\bsyrup\b(?!\/caramel)/i, /(jarabe|almíbar|salsa de chocolate)/i],
  ["en polvo o seco", /\b(powder|powdered|dry)\b/i, /(polvo|impalpable|powder|\bsec[oa]s?\b)/i],
  ["mezcla", /\bmix\b/i, /(mezcla|mix|\bpolvo|de paquete|de caja)/i],
  ["concentrado", /\bconcentrated?\b/i, /concentrad/i],
  ["sin diluir", /\bundiluted\b/i, /sin diluir/i],
  ["sin preparar", /\bunprepared\b/i, /sin preparar/i],
  ["reconstituido", /\breconstituted\b/i, /reconstitu/i],
  ["escurrido", /\bdrained\b/i, /escurrid/i],
  ["endulzado", /\bsweetened\b/i, /(endulz|azúcar|edulcor|sweetened)/i],
  ["sin endulzar", /\bunsweetened\b/i, /sin (endulzar|azúcar)/i],
  ["solo", /\b(meat|skin|lean|fat|white|yolk) only\b/i, /\bsol[oa]\b/i],
];

// Lo que cambia mucho las calorías y no puede aparecer si USDA no lo dice.
const EXTRAS = [
  ["cocido", /(?<!\p{L})(cocid|hervid)[oa]s?(?!\p{L})/iu, /\b(cooked|boiled|boiling|simmered|steamed|hard-boiled|heated|microwaved|baked)\b|^oatmeal,/i],
  ["en polvo", /en polvo/i, /\b(powder|powdered|dry|mix|granules|instant|cocoa)\b/i],
  ["seco", /(?<!\p{L})(?<!frut[oa]s )sec[oa]s?(?!\p{L})/iu, /\b(dry|dried|dehydrated|prunes?|jerky|desiccated|instant oatmeal|au jus)\b/i],
  ["jugo", /(?<!\p{L})jugos?(?!\p{L})/iu, /\b(juices?|limeade)\b/i],
  ["aceite", /(?<!\p{L})aceites?(?!\p{L})/iu, /\b(oils?|filled|oil-\w+)\b/i],
  ["concentrado", /concentrad/i, /concentrate/i],
  ["escurrido", /escurrid/i, /drained/i],
  ["edulcorante", /edulcorante/i, /\b(sweeteners?|sugar substitute|aspartame|low.calorie)\b/i],
];

const numbers = (text) =>
  (text.replace(/(\d),(?=\d)/g, "$1.").match(/\d+(?:\.\d+)?|\.\d+/g) ?? []).map(Number).sort((a, b) => a - b).join(" ");

/** Problemas de una traducción; vacío si no se detectó ninguno. */
export function findProblems(en, es) {
  const problems = CHECKS.filter(([, original, translated]) => original.test(en) && !translated.test(es)).map(
    ([label]) => `falta "${label}"`
  );
  if (/\bcrud[oa]s?\b/i.test(es) && !/\b(raw|uncooked|unprepared|prosciutto)/i.test(en)) problems.push('sobra "crudo"');
  for (const [label, translated, original] of EXTRAS)
    if (translated.test(es) && !original.test(en)) problems.push(`sobra "${label}"`);
  if (/\bsin\b/i.test(es.replace(/\([^)]*\)/g, "")) && !/\b(without|no|not|non|free|un\w+|less|only|NFS|NS|calorie|\w+less|excluding|non\w+|off|removed|pitted|crude|trimmed|low calorie|hulled|dehulled|debranned|seeded|cider|pone|batter or dough)\b/i.test(en))
    problems.push('sobra "sin"');
  // Sin grasa externa ya dice que es 0".
  if (numbers(en.replace(/trimmed to 0" fat/i, "")) !== numbers(es)) problems.push("no coinciden los números");
  const english = es.replace(/\([^)]*\)/g, "").replace(KEPT_IN_ENGLISH, "").match(ENGLISH_WORDS);
  if (english) problems.push(`quedó en inglés "${english[0]}"`);
  return problems;
}
