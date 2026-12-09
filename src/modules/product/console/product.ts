import { Queue } from "bullmq";

import { redis } from "@/framework/redis/redis.js";

export const productQueue = new Queue("default", {
	connection: redis,
});

export async function productJob(data: Record<string, unknown> = {}) {
	return productQueue.add("product", data);
}
