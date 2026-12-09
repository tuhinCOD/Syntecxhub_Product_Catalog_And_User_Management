import { createServer } from "node:http";
import { appConfig } from "@/config/index.js";
import { closeDatabase, connectDatabase } from "@/database/index.js";
import { ensureIndexes } from "@/database/indexes.js";

import app from "./app.js";
import { setupSocket } from "./realtime/socket";
import "./queue/worker.js";

const PORT = Number(appConfig.port ?? 3000);

async function start() {
	await connectDatabase();
	await ensureIndexes();

	const httpServer = createServer(app);
	setupSocket(httpServer);

	httpServer.listen(PORT, () => {
		console.log(`Server running on http://localhost:${PORT}`);
	});

	return httpServer;
}

const serverPromise = start();

async function shutdown() {
	const httpServer = await serverPromise;
	httpServer.close();
	await closeDatabase();
	process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

serverPromise.catch((error) => {
	console.error(error instanceof Error ? error.message : error);
	process.exit(1);
});
