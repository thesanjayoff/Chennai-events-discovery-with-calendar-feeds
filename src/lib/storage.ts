import fs from "node:fs";
import path from "node:path";
import sharp, { type Sharp } from "sharp";
import crypto from "node:crypto";

// Served directly by Next's static file handling (anything under public/).
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");
const MAX_BYTES = 8 * 1024 * 1024; // 8 MB
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

export interface SavedUpload {
  path: string; // served path, e.g. /uploads/abc123.jpg
  absolutePath: string;
}

/**
 * Validates and saves a poster upload: checks size and *actual* decoded
 * image content (via sharp — not just the client-supplied MIME type, which
 * is trivially spoofable), strips EXIF/metadata, and re-encodes to a fixed
 * format so embedded scripts or malformed structures in the original file
 * can't survive into storage. Never trusts the browser-supplied filename.
 */
export async function savePosterUpload(file: File): Promise<SavedUpload> {
  if (file.size > MAX_BYTES) throw new Error("File too large (max 8 MB).");
  if (!ALLOWED_MIME.has(file.type)) throw new Error("Unsupported file type — please upload a JPEG, PNG, or WebP image.");

  const buffer = Buffer.from(await file.arrayBuffer());
  let image: Sharp;
  try {
    image = sharp(buffer, { failOn: "error" });
    await image.metadata(); // throws if the bytes aren't actually a decodable image
  } catch {
    throw new Error("That file doesn't look like a valid image.");
  }

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const name = `${crypto.randomUUID()}.jpg`;
  const absolutePath = path.join(UPLOAD_DIR, name);
  await image
    .rotate() // apply EXIF orientation, then...
    .resize({ width: 1600, withoutEnlargement: true })
    .jpeg({ quality: 85 }) // ...strip all other metadata by re-encoding
    .toFile(absolutePath);

  return { path: `/uploads/${name}`, absolutePath };
}
