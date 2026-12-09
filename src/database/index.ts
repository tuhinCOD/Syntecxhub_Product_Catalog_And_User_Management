import { MongoClient, ObjectId } from "mongodb";
import { databaseConfig } from "@/config";

const client = new MongoClient(databaseConfig.url);

export const db = client.db();

export async function connectDatabase() {
	await client.connect();
	return db;
}

export async function closeDatabase() {
	await client.close();
}

export function toObjectId(value: string | ObjectId | null | undefined) {
	if (!value) return null;
	if (value instanceof ObjectId) return value;
	return ObjectId.isValid(value) ? new ObjectId(value) : null;
}

export { client };
