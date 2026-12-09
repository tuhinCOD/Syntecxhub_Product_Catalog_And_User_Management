import { Queue } from "bullmq";

import { redis } from "@/framework/redis/redis.js";

export const branchQueue = new Queue("default", {
	connection: redis,
});

export async function branchJob(data: Record<string, unknown> = {}) {
	return branchQueue.add("branch", data);
}
