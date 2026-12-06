import { createWorker } from "tesseract.js";

/**
 * Runs OCR over a poster image, English + Tamil. tesseract.js downloads its
 * language data on first use (cached under node_modules/.cache or the
 * configured cache path) — this needs network access the first time it
 * runs. If it fails or times out, we fail soft: the submission form always
 * also accepts pasted text as a fallback input, so OCR is a convenience,
 * not a hard dependency.
 */
export async function recognizePosterText(imagePath: string, timeoutMs = 25_000): Promise<string> {
  const worker = await createWorker(["eng", "tam"]);
  try {
    const result = await Promise.race([
      worker.recognize(imagePath),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("OCR timed out")), timeoutMs)),
    ]);
    return result.data.text ?? "";
  } finally {
    await worker.terminate().catch(() => {});
  }
}
