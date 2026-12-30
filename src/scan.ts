import { cityCards, type CityItem } from "./city.ts";
import { catalog } from "./domain.ts";
// Adapter till v1:s lokala OCR. Best Troops behöver inga externa API-anrop.
type Picture = { preview: HTMLCanvasElement; read: HTMLCanvasElement };
type WorkerAPI = {
  setParameters: (p: Record<string, string>) => Promise<void>;
  terminate: () => void;
  recognize: (c: HTMLCanvasElement) => Promise<{ data: { text: string } }>;
};
declare const Tesseract: {
  createWorker: (
    lang: string,
    mode: number,
    opts: object,
  ) => Promise<WorkerAPI>;
};
declare function bestRows(c: HTMLCanvasElement, make: typeof canvas): Picture[];
declare function marchRows(
  c: HTMLCanvasElement,
  make: typeof canvas,
): Picture[];
declare function parseAmount(s: string): string;
declare function readBest(
  w: WorkerAPI,
  r: Picture,
  choices: object[],
): Promise<{ id: string; value: string; safe: boolean }>;
function canvas(width: number, height: number) {
  return Object.assign(document.createElement("canvas"), { width, height });
}
// Best Troops normaliseras till 694 px. Behåll bara porträttet till vänster.
function thumbnail(row: HTMLCanvasElement) {
  const tile = canvas(72, 72);
  tile.getContext("2d")!.drawImage(row, 14, 7, 120, 120, 0, 0, 72, 72);
  const image = tile.toDataURL("image/jpeg", 0.76);
  return image.length <= 4200 ? image : undefined;
}
export type Scan = {
  portrait?: string;
  id: string;
  value: string;
  safe: boolean;
  image: string;
};
export async function inspect(files: File[]) {
  if (
    files.length > 10 ||
    files.some(
      (f) =>
        !["image/png", "image/jpeg", "image/webp"].includes(f.type) ||
        f.size > 12 * 1024 * 1024,
    )
  )
    throw Error();
  async function worker() {
    if (typeof Tesseract === "undefined")
      await new Promise<void>((ok, fail) => {
        const script = document.createElement("script");
        script.src = "/ocr/tesseract.min.js";
        script.onload = () => ok();
        script.onerror = fail;
        document.head.append(script);
      });
    const dir = location.origin + "/ocr/";
    return Tesseract.createWorker("eng", 1, {
      workerBlobURL: false,
      workerPath: dir + "worker.min.js",
      corePath: dir + "core.js",
      langPath: dir,
      gzip: false,
      cacheMethod: "none",
    });
  }
  let w: WorkerAPI | undefined;
  const entries: Scan[] = [],
    city: CityItem[] = [];
  const seen = new Set<string>();
  try {
    for (const [index, file] of files.entries()) {
      const hash = crypto.subtle
        ? String(
            new Uint8Array(
              await crypto.subtle.digest("SHA-256", await file.arrayBuffer()),
            ),
          )
        : String(index);
      if (seen.has(hash)) continue;
      seen.add(hash);
      const bitmap = await createImageBitmap(file);
      const height = Math.round((694 * bitmap.height) / bitmap.width);
      if (height > 6000 || bitmap.width * bitmap.height > 32000000) {
        bitmap.close();
        throw Error();
      }
      // Två vanliga fyrkolumnsvyer, med och utan spelets sidokanter.
      const width =
        bitmap.width >= 660 && bitmap.width <= 720 ? bitmap.width : 694;
      const frame = canvas(
        width,
        Math.round((bitmap.height * width) / bitmap.width),
      );
      const ctx = frame.getContext("2d")!;
      ctx.drawImage(bitmap, 0, 0, width, frame.height);
      const cards = cityCards(ctx.getImageData(0, 0, width, frame.height));
      if (cards.length) {
        for (const c of cards) {
          const tile = canvas(136, 136);
          tile
            .getContext("2d")!
            .drawImage(frame, c.x - 20, c.y - 20, 136, 136, 0, 0, 136, 136);
          const thumb = canvas(72, 72);
          thumb
            .getContext("2d")!
            .drawImage(tile, 12, 10, 112, 80, 0, 0, 72, 72);
          const portrait = thumb.toDataURL("image/jpeg", 0.74);
          city.push({
            source: index + 1,
            key: c.key,
            tier: c.tier,
            id: c.id ?? "",
            value: c.value,
            image: tile.toDataURL("image/jpeg", 0.9),
            portrait: portrait.length <= 4200 ? portrait : undefined,
          });
        }
        bitmap.close();
        continue;
      }
      w ??= await worker();
      const img = canvas(694, height);
      img.getContext("2d")!.drawImage(bitmap, 0, 0, 694, height);
      bitmap.close();
      const best = bestRows(img, canvas);
      await w.setParameters({
        tessedit_pageseg_mode: "7",
        tessedit_char_whitelist: best.length ? "" : "0123456789,.",
      });
      for (const row of best.length ? best : marchRows(img, canvas)) {
        const result = best.length
          ? await readBest(
              w,
              row,
              catalog.map((u) => ({
                key: u.group,
                j: Number(u.id.split(":")[1]),
                id: u.id,
              })),
            )
          : {
              id: "",
              safe: false,
              value: parseAmount((await w.recognize(row.read)).data.text),
            };
        entries.push({
          ...result,
          portrait: best.length ? thumbnail(row.preview) : undefined,
          image: row.preview.toDataURL("image/jpeg", 0.88),
        });
      }
    }
    return { entries, city };
  } finally {
    w?.terminate();
  }
}
