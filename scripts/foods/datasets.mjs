// Descarga y lectura de los archivos oficiales de USDA FoodData Central.
import fs from "node:fs";
import path from "node:path";
import { inflateRawSync } from "node:zlib";

const SITE = "https://fdc.nal.usda.gov";
// La barra final evita una redirección a http, que el sitio rechaza.
const DOWNLOADS_PAGE = `${SITE}/download-datasets/`;

// En orden de preferencia: ante un duplicado queda el de la primera fuente. La posición
// es también el código de la fuente en el archivo de la app (SOURCES en lib/foods/catalog.ts).
export const DATASETS = [
  { source: "usda-foundation", slug: "foundation" },
  { source: "usda-sr-legacy", slug: "sr_legacy" },
  { source: "usda-survey", slug: "survey" },
];

async function request(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(300_000) });
  if (!response.ok) throw new Error(`${url} respondió ${response.status}`);
  return response;
}

/** Baja la última versión publicada de cada conjunto, salvo que ya esté en la carpeta. */
export async function downloadLatest(folder) {
  fs.mkdirSync(folder, { recursive: true });
  const page = await (await request(DOWNLOADS_PAGE)).text();

  return Promise.all(
    DATASETS.map(async ({ slug }) => {
      const pattern = new RegExp(`FoodData_Central_${slug}_food_json_(\\d{4}-\\d{2}(?:-\\d{2})?)\\.zip`, "g");
      const [latest] = [...page.matchAll(pattern)].sort((a, b) => (a[1] < b[1] ? 1 : -1));
      if (!latest) throw new Error(`No se encontró el conjunto "${slug}" en ${DOWNLOADS_PAGE}`);

      const [name, published] = latest;
      const file = path.join(folder, name);
      if (!fs.existsSync(file)) {
        console.log(`Descargando ${name}`);
        const content = Buffer.from(await (await request(`${SITE}/fdc-datasets/${name}`)).arrayBuffer());
        // Con otro nombre hasta tenerlo entero: una descarga cortada no pasa por buena.
        fs.writeFileSync(`${file}.part`, content);
        fs.renameSync(`${file}.part`, file);
      }
      return { file, published };
    })
  );
}

export function readFoods(file) {
  const json = JSON.parse(unzipSingleFile(fs.readFileSync(file)).toString("utf8"));
  const [foods] = Object.values(json);
  if (!Array.isArray(foods)) throw new Error(`${file} no tiene una lista de alimentos`);
  return foods.filter(Boolean);
}

// Cada zip trae un solo JSON. Se lee del directorio central, que siempre tiene los tamaños.
function unzipSingleFile(zip) {
  const end = zip.lastIndexOf(Buffer.from("PK\x05\x06", "latin1"));
  if (end < 0) throw new Error("El archivo descargado no es un zip válido");
  let entry = zip.readUInt32LE(end + 16);
  for (let i = 0; i < zip.readUInt16LE(end + 10); i++) {
    const nameLength = zip.readUInt16LE(entry + 28);
    const name = zip.toString("utf8", entry + 46, entry + 46 + nameLength);
    if (name.endsWith(".json")) {
      const method = zip.readUInt16LE(entry + 10);
      const size = zip.readUInt32LE(entry + 20);
      const header = zip.readUInt32LE(entry + 42);
      const start = header + 30 + zip.readUInt16LE(header + 26) + zip.readUInt16LE(header + 28);
      const data = zip.subarray(start, start + size);
      return method === 0 ? data : inflateRawSync(data);
    }
    entry += 46 + nameLength + zip.readUInt16LE(entry + 30) + zip.readUInt16LE(entry + 32);
  }
  throw new Error("El zip descargado no trae ningún JSON");
}
