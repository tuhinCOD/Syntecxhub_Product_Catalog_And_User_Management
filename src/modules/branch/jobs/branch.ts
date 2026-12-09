import { Worker } from "bullmq";

import { redis } from "@/framework/redis/redis.js";

export const branchWorker = new Worker(
	"default",
	async (job) => {
		console.log("Processing job:", job.name, job.data);
	},
	{
		connection: redis,
	},
);

branchWorker.on("completed", (job) => {
	console.log(`Job ${job.id} completed`);
});

branchWorker.on("failed", (job, error) => {
	console.error(`Job ${job?.id} failed:`, error);
});
