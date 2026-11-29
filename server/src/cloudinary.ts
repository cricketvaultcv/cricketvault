import { v2 as cloudinary } from "cloudinary";
import type { Express } from "express";

const maxImageBytes = 8 * 1024 * 1024;
const maxPdfBytes = 20 * 1024 * 1024;

function configured() {
  return Boolean(process.env.CLOUDINARY_URL || (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET));
}

function ensureConfigured() {
  if (!configured()) throw Object.assign(new Error("Cloudinary uploads are not configured on this server"), { status: 503 });
  cloudinary.config({ secure: true, ...(process.env.CLOUDINARY_URL ? { cloudinary_url: process.env.CLOUDINARY_URL } : {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  }) });
}

export type StoredMedia = { secureUrl: string; publicId: string };

export async function uploadImage(file: Express.Multer.File, folder: string): Promise<StoredMedia> {
  if (!file.mimetype.startsWith("image/") || file.size > maxImageBytes) throw Object.assign(new Error("Upload a supported image up to 8 MB"), { status: 400 });
  return uploadBuffer(file.buffer, folder, "image");
}

export async function uploadPdf(file: Express.Multer.File, folder: string): Promise<StoredMedia> {
  if (file.mimetype !== "application/pdf" || file.size > maxPdfBytes) throw Object.assign(new Error("Upload a PDF file up to 20 MB"), { status: 400 });
  return uploadBuffer(file.buffer, folder, "raw");
}

function uploadBuffer(buffer: Buffer, folder: string, resourceType: "image" | "raw") {
  ensureConfigured();
  return new Promise<StoredMedia>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder, resource_type: resourceType, use_filename: false, unique_filename: true }, (error, result) => {
      if (error || !result?.secure_url || !result.public_id) return reject(Object.assign(new Error("Cloud media upload failed"), { status: 502 }));
      resolve({ secureUrl: result.secure_url, publicId: result.public_id });
    });
    stream.end(buffer);
  });
}
