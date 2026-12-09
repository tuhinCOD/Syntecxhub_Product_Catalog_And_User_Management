import type { ObjectId, WithId } from "mongodb";
import { db } from "@/database/index.js";

export interface Role {
	_id?: ObjectId;
	name: string;
	createdAt: Date;
	updatedAt: Date;
}

export type RoleDocument = WithId<Role>;

export const roles = db.collection<Role>("roles");

export function serializeRole(role: RoleDocument) {
	return {
		id: role._id.toString(),
		name: role.name,
		createdAt: role.createdAt ? role.createdAt.toISOString() : null,
		updatedAt: role.updatedAt ? role.updatedAt.toISOString() : null,
	};
}
