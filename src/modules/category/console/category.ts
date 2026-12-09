import { Queue } from "bullmq";

import { redis } from "@/framework/redis/redis.js";

export const categoryQueue = new Queue("default", {
	connection: redis,
});

export async function categoryJob(data: Record<string, unknown> = {}) {
	return categoryQueue.add("category", data);
}
