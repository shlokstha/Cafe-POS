import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { env, logger } from "./config.js";
import { uploadDir } from "./controllers/uploads.controller.js";
import { errorHandler, notFoundHandler } from "./middlewares/error.js";
import { apiLimiter, csrfProtection } from "./middlewares/security.js";
import { apiRouter } from "./routes/index.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", env.TRUST_PROXY);

  // 1. Security headers and CORS
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGINS,
      credentials: true,
      methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "X-CSRF-Token", "X-Requested-With"],
      maxAge: 600,
    }),
  );

  // 2. Request logging (cookies and auth headers are redacted)
  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => req.url === "/api/v1/health" },
      customLogLevel: (_req, res, err) =>
        err || res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info",
    }),
  );

  // 3. Body parsing with size limits
  app.use(express.json({ limit: "200kb" }));
  app.use(cookieParser());
  app.use((req, _res, next) => {
    req.valid = {};
    next();
  });

  // 4. Uploaded files (served with nosniff from helmet; never executed)
  app.use(
    "/uploads",
    express.static(uploadDir, {
      index: false,
      dotfiles: "deny",
      maxAge: "7d",
      setHeaders: (res) => res.setHeader("Content-Security-Policy", "default-src 'none'"),
    }),
  );

  // 5. API
  app.use("/api/v1", apiLimiter, csrfProtection, apiRouter);

  // 6. Fallbacks
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
