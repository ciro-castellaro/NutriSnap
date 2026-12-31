// Alimentos elegidos de la tabla TACO (taco.json), con sus valores tal como están publicados.
import fs from "node:fs";

const FILE = new URL("./taco.json", import.meta.url);

/**
 * Los alimentos con la forma que usa el armado. En la tabla "Tr" es una traza y "NA", que no
 * corresponde analizarlo: no se cargan como cero. Sin dato solo puede quedar la fibra.
 */
export function readTacoFoods(source) {
  const isAmount = (value) => typeof value === "number" && value >= 0;
  const { foods } = JSON.parse(fs.readFileSync(FILE, "utf8"));
  return foods.map(([id, originalName, name, ...values]) => {
    const fiber = values[4];
    if (!Number.isInteger(id) || !originalName || !name || values.length !== 5) {
      throw new Error(`taco.json: fila incompleta (${id})`);
    }
    if (!values.slice(0, 4).every(isAmount) || !(fiber === null || isAmount(fiber))) {
      throw new Error(`taco.json: valores inválidos en ${id} ${name}`);
    }
    return { id, source, name, originalName, values };
  });
}
