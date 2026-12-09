import { roles } from "@/modules/auth/database/models/role.js";

export const table = roles;

export default async function RoleSeeder() {
	for (const name of ["admin", "user"]) {
		await roles.updateOne(
			{ name },
			{
				$set: { updatedAt: new Date() },
				$setOnInsert: { name, createdAt: new Date() },
			},
			{ upsert: true },
		);
	}

	console.log("Role seeder completed");
}
