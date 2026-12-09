import type { ObjectId, WithId } from "mongodb";
import { db } from "@/database/index.js";

export interface Branch {
	_id?: ObjectId;
	name: string;
	contact: string;
	city_id: ObjectId | null;
	address: string;
	user_id: ObjectId | null;
	createdAt: Date;
	updatedAt: Date;
}

export type BranchDocument = WithId<Branch>;

export const branches = db.collection<Branch>("branches");

export function serializeBranch(branch: BranchDocument) {
	return {
		id: branch._id.toString(),
		name: branch.name,
		contact: branch.contact,
		city_id: branch.city_id ? branch.city_id.toString() : null,
		address: branch.address,
		user_id: branch.user_id ? branch.user_id.toString() : null,
		createdAt: branch.createdAt ? branch.createdAt.toISOString() : null,
		updatedAt: branch.updatedAt ? branch.updatedAt.toISOString() : null,
	};
}

export type SerializedBranch = ReturnType<typeof serializeBranch>;
