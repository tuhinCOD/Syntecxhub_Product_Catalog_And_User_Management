import { users } from "@/modules/auth/database/models/user.js";
import { categories } from "@/modules/category/database/models/category.js";

export const table = categories;

export default async function CategorySeeder() {
	const admin = await users.findOne({ email: "admin@example.com" });
	const userId = admin?._id ?? null;

	const rows = ["Electronics", "Clothing", "Home & Kitchen"];

	for (const name of rows) {
		await categories.updateOne(
			{ name },
			{
				$set: { user_id: userId, updatedAt: new Date() },
				$setOnInsert: { category_id: null, createdAt: new Date() },
			},
			{ upsert: true },
		);
	}

	console.log("Category seeder completed");
}
