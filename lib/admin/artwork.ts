import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { IMAGE_TYPES, InputError, UPLOAD_MAX_BYTES } from "./catalog-input";

// Decode the actual raster rather than trusting an extension/client MIME.
// Re-encoding strips metadata, fixes EXIF orientation and caps public artwork.
export async function normalizeArtwork(
  file: File,
  folder: "games" | "products" = "games",
) {
  if (
    !IMAGE_TYPES.includes(file.type) ||
    file.size <= 0 ||
    file.size > UPLOAD_MAX_BYTES
  )
    throw new InputError(
      "Gunakan PNG, JPG, WebP, AVIF atau GIF maksimal 4 MiB.",
    );
  try {
    const raster = sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 24_000_000,
      failOn: "error",
    });
    const meta = await raster.metadata();
    if (
      !meta.width ||
      !meta.height ||
      !["jpeg", "png", "webp", "heif", "gif"].includes(meta.format || "")
    )
      throw new Error("Unsupported raster");
    const buffer = await raster
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .toBuffer();
    if (buffer.length > UPLOAD_MAX_BYTES)
      throw new InputError("Gambar hasil kompresi terlalu besar.");
    return { buffer, path: folder + "/" + randomUUID() + ".webp" };
  } catch (error) {
    if (error instanceof InputError) throw error;
    throw new InputError(
      "File gambar tidak dapat dibaca atau resolusinya terlalu besar.",
    );
  }
}
