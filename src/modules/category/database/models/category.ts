import type { ObjectId, WithId } from "mongodb";
import { db } from "@/database/index.js";

export interface Category {
	_id?: ObjectId;
	name: string;
	category_id: ObjectId | null;
	user_id: ObjectId | null;
	createdAt: Date;
	updatedAt: Date;
}

export type CategoryDocument = WithId<Category>;

export const categories = db.collection<Category>("categories");

export function serializeCategory(category: CategoryDocument) {
	return {
		id: category._id.toString(),
		name: category.name,
		category_id: category.category_id ? category.category_id.toString() : null,
		user_id: category.user_id ? category.user_id.toString() : null,
		createdAt: category.createdAt ? category.createdAt.toISOString() : null,
		updatedAt: category.updatedAt ? category.updatedAt.toISOString() : null,
	};
}

export type SerializedCategory = ReturnType<typeof serializeCategory>;
