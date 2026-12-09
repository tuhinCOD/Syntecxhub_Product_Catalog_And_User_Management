import { Queue } from "bullmq";

import { redis } from "@/framework/redis/redis.js";

export const userQueue = new Queue("default", {
  connection: redis,
});

export async function userJob(data: Record<string, unknown> = {}) {
  return userQueue.add("user", data);
}
