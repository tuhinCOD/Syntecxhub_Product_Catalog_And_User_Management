import { env } from "@/env.js";

export const databaseConfig = {
	url: env.DATABASE_URL,
};

export type DatabaseConfig = typeof databaseConfig;
