import { createHash, randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import type { Filter, ObjectId } from "mongodb";
import { jwtConfig } from "@/config";
import { toObjectId } from "@/database";
import { cookie } from "@/framework/support/cookie";
import { jwt } from "@/framework/support/jwt";
import {
	type RoleDocument,
	roles,
	serializeRole,
} from "../database/models/role";
import {
	refreshTokens,
	type User,
	type UserDocument,
	users,
} from "../database/models/user";

export type UserWithRole = UserDocument & {
	role: RoleDocument | null;
};

export async function findUserWithRole(
	filter: Filter<User>,
): Promise<UserWithRole | null> {
	const user = await users.findOne(filter);
	if (!user) return null;

	const role = user.roleId ? await roles.findOne({ _id: user.roleId }) : null;
	return { ...user, role };
}

export async function findUserWithRoleById(
	id: string | ObjectId | null | undefined,
): Promise<UserWithRole | null> {
	const userId = toObjectId(id);
	if (!userId) return null;
	return findUserWithRole({ _id: userId });
}

export function sanitizeUser(user: UserWithRole) {
	return {
		id: user._id.toString(),
		name: user.name,
		email: user.email,
		image: user.image ?? null,
		emailVerifiedAt: user.emailVerifiedAt
			? user.emailVerifiedAt.toISOString()
			: null,
		roleId: user.roleId ? user.roleId.toString() : null,
		role: user.role ? serializeRole(user.role) : null,
		createdAt: user.createdAt ? user.createdAt.toISOString() : null,
		updatedAt: user.updatedAt ? user.updatedAt.toISOString() : null,
	};
}

export function makeResetToken() {
	return randomBytes(4).toString("hex");
}

export function makeEmailVerificationToken() {
	return randomBytes(4).toString("hex");
}

export function hashResetToken(token: string) {
	return createHash("sha256").update(token).digest("hex");
}

export function hashEmailVerificationToken(token: string) {
	return createHash("sha256").update(token).digest("hex");
}

export async function revokeCurrentRefreshToken(req: Request) {
	const token = await cookie.getRefresh(req);
	if (!token) return;

	const payload = jwt.verifyToken(token, "refresh");
	if (payload?.jti) {
		await refreshTokens.deleteMany({ jti: payload.jti as string });
	}
}

export async function issueTokens(
	res: Response,
	user: UserWithRole,
	options?: { remember?: boolean },
) {
	const remember = !!options?.remember;
	const refreshExpiry = remember
		? jwtConfig.refreshRememberExpirySeconds
		: jwtConfig.refreshExpirySeconds;
	const role = user.role || null;
	const accessToken = jwt.generateToken(
		{
			id: user._id.toString(),
			email: user.email,
			roleId: role?._id.toString() ?? null,
			role: role?.name ?? null,
			remember,
		},
		"access",
	);
	const refreshToken = jwt.generateToken(
		{
			id: user._id.toString(),
			email: user.email,
			roleId: role?._id.toString() ?? null,
			role: role?.name ?? null,
			remember,
		},
		"refresh",
		refreshExpiry,
	);

	if (refreshToken.jti) {
		await refreshTokens.insertOne({
			userId: user._id,
			jti: refreshToken.jti,
			revoked: false,
			expiresAt: new Date(refreshToken.exp * 1000),
			createdAt: new Date(),
		});
	}

	cookie.setAuth(res, accessToken.token);
	cookie.setRefresh(res, refreshToken.token, refreshExpiry);

	return { accessToken: accessToken.token, refreshToken: refreshToken.token };
}
