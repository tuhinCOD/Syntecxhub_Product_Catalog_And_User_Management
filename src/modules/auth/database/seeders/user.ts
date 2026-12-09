import { password } from "@/framework/support/password";
import { roles } from "@/modules/auth/database/models/role";
import { users } from "@/modules/auth/database/models/user";

export const table = users;

export default async function UserSeeder() {
	const adminRole = await roles.findOne({ name: "admin" });
	const userRole = await roles.findOne({ name: "user" });

	const rows = [
		{
			name: "Admin",
			email: "admin@example.com",
			password: await password.hashPassword("123456"),
			roleId: adminRole?._id ?? null,
		},
		{
			name: "User One",
			email: "user@example.com",
			password: await password.hashPassword("123456"),
			roleId: userRole?._id ?? null,
		},
	];

	for (const row of rows) {
		await users.updateOne(
			{ email: row.email },
			{
				$set: { roleId: row.roleId, updatedAt: new Date() },
				$setOnInsert: {
					name: row.name,
					email: row.email,
					password: row.password,
					image: null,
					emailVerifiedAt: null,
					createdAt: new Date(),
				},
			},
			{ upsert: true },
		);
	}

	await users.updateMany(
		{ image: { $exists: false } },
		{ $set: { image: null } },
	);

	console.log("User seeder completed");
}
