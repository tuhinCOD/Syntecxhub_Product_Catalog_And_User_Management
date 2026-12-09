import { users } from "@/modules/auth/database/models/user.js";
import { branches } from "@/modules/branch/database/models/branch.js";

export const table = branches;

export default async function BranchSeeder() {
	const admin = await users.findOne({ email: "admin@example.com" });
	const userId = admin?._id ?? null;

	const rows = [
		{ name: "Main Branch", contact: "+1-555-0100", address: "1 Main St" },
		{
			name: "Downtown Branch",
			contact: "+1-555-0200",
			address: "20 Center Ave",
		},
	];

	for (const row of rows) {
		await branches.updateOne(
			{ name: row.name },
			{
				$set: {
					contact: row.contact,
					address: row.address,
					user_id: userId,
					updatedAt: new Date(),
				},
				$setOnInsert: { city_id: null, createdAt: new Date() },
			},
			{ upsert: true },
		);
	}

	console.log("Branch seeder completed");
}
