import { branches } from "@/modules/branch/database/models/branch.js";
import { categories } from "@/modules/category/database/models/category.js";
import { products } from "@/modules/product/database/models/product.js";

export const table = products;

export default async function ProductSeeder() {
	const electronics = await categories.findOne({ name: "Electronics" });
	const clothing = await categories.findOne({ name: "Clothing" });
	const mainBranch = await branches.findOne({ name: "Main Branch" });
	const downtownBranch = await branches.findOne({ name: "Downtown Branch" });

	const rows = [
		{
			name: "Smartphone",
			vendor_no: "VEND-1001",
			price: 699.99,
			discount: 10,
			category_id: electronics?._id ?? null,
			branch_id: mainBranch?._id ?? null,
		},
		{
			name: "T-Shirt",
			vendor_no: "VEND-1002",
			price: 19.99,
			discount: 5,
			category_id: clothing?._id ?? null,
			branch_id: downtownBranch?._id ?? null,
		},
	];

	for (const row of rows) {
		await products.updateOne(
			{ name: row.name },
			{
				$set: {
					price: row.price,
					discount: row.discount,
					category_id: row.category_id,
					branch_id: row.branch_id,
					vendor_no: row.vendor_no,
					updatedAt: new Date(),
				},
				$setOnInsert: { images: [], createdAt: new Date() },
			},
			{ upsert: true },
		);
	}

	console.log("Product seeder completed");
}
