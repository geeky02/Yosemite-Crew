import { createApp } from "./app";
import { connectDB } from "./config/db";
import { initQueues } from "./queues";
import logger from "./utils/logger";
import net from "node:net";
// Workers are loaded dynamically after Redis check (see startServer)

const PORT = process.env.PORT || 3000;

function isRedisAvailable(): Promise<boolean> {
  return new Promise((resolve) => {
    const host = process.env.REDIS_HOST ?? "127.0.0.1";
    const port = Number(process.env.REDIS_PORT ?? 6379);
    const socket = net.createConnection({ host, port });
    const timeout = setTimeout(() => { socket.destroy(); resolve(false); }, 2000);
    socket.on("connect", () => { clearTimeout(timeout); socket.destroy(); resolve(true); });
    socket.on("error", () => { clearTimeout(timeout); resolve(false); });
  });
}

// NOSONAR – top-level await not supported in this runtime
async function startServer() {
  try {
    await connectDB();
    if (await isRedisAvailable()) {
      await import("./workers");
      try {
        await initQueues();
      } catch (queueErr) {
        logger.warn("BullMQ queue initialization failed. Queues will be unavailable.");
        logger.warn(String(queueErr));
      }
    } else {
      logger.warn("Redis is not available (port 6379). BullMQ queues and workers are disabled for this session.");
    }
    const app = createApp();

    app.listen(PORT, () => {
      logger.info(`Server is running on port ${PORT}`);
    });
  } catch (err) {
    logger.error("Failed to start server", err);
    process.exit(1);
  }
}

void startServer();
