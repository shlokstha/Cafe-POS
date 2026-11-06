import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Request, RequestHandler, Response } from "express";
import multer from "multer";
import { env } from "../config.js";
import { ApiError, sendCreated } from "../lib/http.js";

export const uploadDir = path.resolve(env.UPLOAD_DIR);
fs.mkdirSync(uploadDir, { recursive: true });

// SVG is intentionally excluded (it can carry scripts).
const ALLOWED: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
};

/** Checks magic bytes so a renamed file cannot masquerade as an image. */
function matchesSignature(file: string, mime: string) {
  const buf = Buffer.alloc(12);
  const fd = fs.openSync(file, "r");
  fs.readSync(fd, buf, 0, 12, 0);
  fs.closeSync(fd);
  switch (mime) {
    case "image/jpeg":
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case "image/png":
      return buf
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    case "image/webp":
      return buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP";
    case "application/pdf":
      return buf.subarray(0, 4).toString() === "%PDF";
    default:
      return false;
  }
}

const multerSingle = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${ALLOWED[file.mimetype] ?? ""}`),
  }),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED[file.mimetype]) cb(null, true);
    else cb(ApiError.badRequest("Only JPEG, PNG, WebP images and PDF files are allowed"));
  },
}).single("file");

/** Single file in the "file" field, written to the upload directory. */
export const uploadSingle: RequestHandler = (req, res, next) => {
  multerSingle(req, res, (err?: unknown) => {
    // A malformed multipart body (no boundary, cut-off upload) is the client's fault: 400, not 500.
    // Disk errors carry a system `code` (ENOSPC, EACCES…) and still surface as 500.
    const malformed =
      err instanceof Error &&
      !(err instanceof ApiError) &&
      !(err instanceof multer.MulterError) &&
      !("code" in err);
    next(malformed ? ApiError.badRequest("File upload failed") : err);
  });
};

export function upload(req: Request, res: Response) {
  const file = req.file;
  if (!file) throw ApiError.badRequest("Attach a file in the 'file' field");
  if (!matchesSignature(file.path, file.mimetype)) {
    fs.rmSync(file.path, { force: true });
    throw ApiError.badRequest("The file content does not match its type");
  }
  sendCreated(
    res,
    { url: `/uploads/${file.filename}`, size: file.size, mimeType: file.mimetype },
    "File uploaded",
  );
}
