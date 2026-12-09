import type { ObjectId, WithId } from "mongodb";
import { db } from "@/database/index.js";

export interface User {
	_id?: ObjectId;
	name: string;
	email: string;
	password: string;
	image: string | null;
	roleId: ObjectId | null;
	emailVerifiedAt: Date | null;
	createdAt: Date;
	updatedAt: Date;
}

export interface EmailOtp {
	_id?: ObjectId;
	name: string | null;
	email: string;
	password: string | null;
	token: string;
	expiresAt: Date;
	createdAt: Date;
}

export interface PasswordResetToken {
	_id?: ObjectId;
	email: string;
	token: string;
	expiresAt: Date;
	createdAt: Date;
}

export interface RefreshToken {
	_id?: ObjectId;
	userId: ObjectId | null;
	jti: string;
	revoked: boolean;
	expiresAt: Date;
	createdAt: Date;
}

export type UserDocument = WithId<User>;
export type EmailOtpDocument = WithId<EmailOtp>;
export type PasswordResetTokenDocument = WithId<PasswordResetToken>;
export type RefreshTokenDocument = WithId<RefreshToken>;

export const users = db.collection<User>("users");
export const emailOtps = db.collection<EmailOtp>("email_otps");
export const passwordResetTokens = db.collection<PasswordResetToken>(
	"password_reset_tokens",
);
export const refreshTokens = db.collection<RefreshToken>("refresh_tokens");
