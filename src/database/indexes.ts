import { roles } from "@/modules/auth/database/models/role.js";
import {
	emailOtps,
	passwordResetTokens,
	refreshTokens,
	users,
} from "@/modules/auth/database/models/user.js";
import { branches } from "@/modules/branch/database/models/branch.js";
import { categories } from "@/modules/category/database/models/category.js";
import { products } from "@/modules/product/database/models/product.js";

export async function ensureIndexes() {
	await Promise.all([
		roles.createIndex({ name: 1 }, { unique: true, name: "roles_name_unique" }),
		users.createIndex(
			{ email: 1 },
			{ unique: true, name: "users_email_unique" },
		),
		users.createIndex({ roleId: 1 }, { name: "users_role_id" }),
		emailOtps.createIndex({ email: 1 }, { name: "email_otps_email" }),
		emailOtps.createIndex(
			{ expiresAt: 1 },
			{ expireAfterSeconds: 0, name: "email_otps_expiry_ttl" },
		),
		passwordResetTokens.createIndex(
			{ email: 1 },
			{ name: "password_reset_tokens_email" },
		),
		passwordResetTokens.createIndex(
			{ expiresAt: 1 },
			{ expireAfterSeconds: 0, name: "password_reset_tokens_expiry_ttl" },
		),
		refreshTokens.createIndex(
			{ jti: 1 },
			{ unique: true, name: "refresh_tokens_jti_unique" },
		),
		refreshTokens.createIndex(
			{ userId: 1 },
			{ name: "refresh_tokens_user_id" },
		),
		refreshTokens.createIndex(
			{ expiresAt: 1 },
			{ expireAfterSeconds: 0, name: "refresh_tokens_expiry_ttl" },
		),
		categories.createIndex({ name: 1 }, { name: "categories_name" }),
		categories.createIndex(
			{ category_id: 1 },
			{ name: "categories_parent_id" },
		),
		categories.createIndex({ user_id: 1 }, { name: "categories_user_id" }),
		branches.createIndex({ name: 1 }, { name: "branches_name" }),
		branches.createIndex({ city_id: 1 }, { name: "branches_city_id" }),
		branches.createIndex({ user_id: 1 }, { name: "branches_user_id" }),
		products.createIndex({ name: 1 }, { name: "products_name" }),
		products.createIndex({ vendor_no: 1 }, { name: "products_vendor_no" }),
		products.createIndex({ branch_id: 1 }, { name: "products_branch_id" }),
		products.createIndex({ category_id: 1 }, { name: "products_category_id" }),
	]);
}
