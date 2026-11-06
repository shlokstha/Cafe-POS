import { env, logger } from "./config.js";
import { prisma } from "./db.js";
import { createApp } from "./app.js";
import { sessionService } from "./lib/session.js";

async function main() {
  await prisma.$connect();
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`API listening on http://localhost:${env.PORT}/api/v1 (${env.NODE_ENV})`);
  });

  // Periodically remove expired sessions.
  const purge = setInterval(() => {
    sessionService.purgeExpired().catch((err) => logger.warn({ err }, "Session purge failed"));
  }, 60 * 60_000);
  purge.unref();

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`${signal} received — shutting down`);
    clearInterval(purge);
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

main().catch(async (err) => {
  logger.fatal({ err }, "Failed to start server");
  await prisma.$disconnect().catch(() => undefined);
  process.exit(1);
});
