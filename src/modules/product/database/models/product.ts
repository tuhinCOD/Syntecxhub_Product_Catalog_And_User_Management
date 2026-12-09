import type { ObjectId, WithId } from "mongodb";
import { db } from "@/database/index.js";

export interface Product {
	_id?: ObjectId;
	vendor_no: string | null;
	branch_id: ObjectId | null;
	name: string;
	price: number;
	discount: number;
	category_id: ObjectId | null;
	images: string[];
	createdAt: Date;
	updatedAt: Date;
}

export type ProductDocument = WithId<Product>;

export const products = db.collection<Product>("products");

export function serializeProduct(product: ProductDocument) {
	return {
		id: product._id.toString(),
		vendor_no: product.vendor_no ?? null,
		branch_id: product.branch_id ? product.branch_id.toString() : null,
		name: product.name,
		price: product.price,
		discount: product.discount,
		category_id: product.category_id ? product.category_id.toString() : null,
		images: product.images ?? [],
		createdAt: product.createdAt ? product.createdAt.toISOString() : null,
		updatedAt: product.updatedAt ? product.updatedAt.toISOString() : null,
	};
}

export type SerializedProduct = ReturnType<typeof serializeProduct>;
