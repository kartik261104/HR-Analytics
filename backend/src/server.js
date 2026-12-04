import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { ensureSeedData } from './repositories/seedDatabase.js';

async function startServer() {
  await connectDatabase();
  await ensureSeedData();

  const app = createApp();
  const server = app.listen(env.port, () => {
    logger.info('Meridian HR Analytics backend started', {
      port: env.port,
      nodeEnv: env.nodeEnv,
      storageMode: env.storageMode,
    });
  });

  const shutdown = async (signal) => {
    logger.info('Graceful shutdown initiated', { signal });
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  logger.error('Failed to start server', { errorMessage: err.message });
  process.exit(1);
});
