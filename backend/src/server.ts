import { env, logger } from "./config.js";
import { prisma } from "./db.js";
import { createApp } from "./app.js";
import { sessionService } from "./lib/session.js";

async function startServer() {
  await prisma.$connect();
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`API listening on http://localhost:${env.PORT}/api/v1 (${env.NODE_ENV})`);
  });

  // Periodically remove expired sessions.
  const sessionPurgeInterval = setInterval(() => {
    sessionService.purgeExpired().catch((sessionPurgeError) => logger.warn({ err: sessionPurgeError }, "Session purge failed"));
  }, 60 * 60_000);
  sessionPurgeInterval.unref();

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`${signal} received — shutting down`);
    clearInterval(sessionPurgeInterval);
    server.close(async () => {
      await prisma.$disconnect();
      logger.info("Shutdown complete");
      process.exit(0);
    });
    // Force exit if connections do not drain in time.
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("unhandledRejection", (reason) =>
    logger.error({ reason }, "Unhandled promise rejection"),
  );
}

startServer().catch(async (startupError) => {
  logger.fatal({ err: startupError }, "Failed to start server");
  await prisma.$disconnect().catch(() => undefined);
  process.exit(1);
});
