import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Request, RequestHandler, Response } from "express";
import multer from "multer";
import { env } from "../config.js";
import { ApiError, sendCreatedResponse } from "../lib/http.js";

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
function matchesFileSignature(filePath: string, mimeType: string) {
  const signatureBytes = Buffer.alloc(12);
  const fileDescriptor = fs.openSync(filePath, "r");
  fs.readSync(fileDescriptor, signatureBytes, 0, 12, 0);
  fs.closeSync(fileDescriptor);
  switch (mimeType) {
    case "image/jpeg":
      return signatureBytes[0] === 0xff && signatureBytes[1] === 0xd8 && signatureBytes[2] === 0xff;
    case "image/png":
      return signatureBytes
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    case "image/webp":
      return signatureBytes.subarray(0, 4).toString() === "RIFF" && signatureBytes.subarray(8, 12).toString() === "WEBP";
    case "application/pdf":
      return signatureBytes.subarray(0, 4).toString() === "%PDF";
    default:
      return false;
  }
}

const parseSingleFileUpload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (_request, file, callback) => callback(null, `${crypto.randomUUID()}${ALLOWED[file.mimetype] ?? ""}`),
  }),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (ALLOWED[file.mimetype]) callback(null, true);
    else callback(ApiError.badRequest("Only JPEG, PNG, WebP images and PDF files are allowed"));
  },
}).single("file");

/** Single file in the "file" field, written to the upload directory. */
export const uploadSingle: RequestHandler = (request, response, next) => {
  parseSingleFileUpload(request, response, (uploadError?: unknown) => {
    // A malformed multipart body (no boundary, cut-off upload) is the client's fault: 400, not 500.
    // Disk errors carry a system `code` (ENOSPC, EACCES…) and still surface as 500.
    const isMalformedUpload =
      uploadError instanceof Error &&
      !(uploadError instanceof ApiError) &&
      !(uploadError instanceof multer.MulterError) &&
      !("code" in uploadError);
    next(isMalformedUpload ? ApiError.badRequest("File upload failed") : uploadError);
  });
};

export function uploadFile(request: Request, response: Response) {
  const file = request.file;
  if (!file) throw ApiError.badRequest("Attach a file in the 'file' field");
  if (!matchesFileSignature(file.path, file.mimetype)) {
    fs.rmSync(file.path, { force: true });
    throw ApiError.badRequest("The file content does not match its type");
  }
  sendCreatedResponse(
    response,
    { url: `/uploads/${file.filename}`, size: file.size, mimeType: file.mimetype },
    "File uploaded",
  );
}
