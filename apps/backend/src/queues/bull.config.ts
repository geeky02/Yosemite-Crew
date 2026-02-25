import { QueueOptions } from "bullmq";

export const redisConnection: QueueOptions["connection"] = {
  host: process.env.REDIS_HOST ?? "127.0.0.1",
  port: Number(process.env.REDIS_PORT ?? 6379),
  password: process.env.REDIS_PASSWORD ?? undefined,
  enableOfflineQueue: false,
  maxRetriesPerRequest: 0,
  connectTimeout: 3000,
  lazyConnect: true,
};

export const defaultQueueOptions = {
  connection: redisConnection,
};
