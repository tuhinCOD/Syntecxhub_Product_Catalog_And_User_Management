import type { NextFunction, Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { cookie } from "@/framework/support/cookie";
import { jwt } from "@/framework/support/jwt";
import { findUserWithRoleById } from "@/modules/auth/controllers/auth.helpers.js";
import { refreshTokens } from "@/modules/auth/database/models/user.js";

function getBearerToken(req: Request) {
	const header = req.headers.authorization;
	if (!header) return undefined;

	const [scheme, token] = header.split(" ");
	if (scheme?.toLowerCase() !== "bearer" || !token) return undefined;

	return token.trim() || undefined;
}

function resolveAccessPayload(req: Request) {
	const candidates = [getBearerToken(req), cookie.getAuth(req)];

	for (const token of candidates) {
		if (!token) continue;
		const payload = jwt.verifyToken(token, "access");
		if (payload) return payload;
	}

	return null;
}

export function authorize(...allowedRoles: string[]) {
	const allowed = allowedRoles.map((role) => role.toLowerCase().trim());

	return (req: Request, res: Response, next: NextFunction) => {
		const role = req.auth?.role?.toLowerCase().trim();

		if (!role || !allowed.includes(role)) {
			return res.status(StatusCodes.FORBIDDEN).json({ message: "Forbidden" });
		}

		return next();
	};
}

export async function authenticate(
	req: Request,
	res: Response,
	next: NextFunction,
) {
	const accessPayload = resolveAccessPayload(req);

	if (accessPayload) {
		const user = await findUserWithRoleById(accessPayload.id as string);

		if (!user) {
			cookie.deleteAuth(res);
			cookie.deleteRefresh(res);
			return res
				.status(StatusCodes.UNAUTHORIZED)
				.json({ message: "Unauthorized" });
		}

		req.auth = {
			...accessPayload,
			id: user._id.toString(),
			email: user.email,
			roleId: user.role?._id.toString() ?? null,
			role: user.role?.name ?? null,
		};
		return next();
	}

	const refreshToken = cookie.getRefresh(req);

	if (!refreshToken) {
		cookie.deleteAuth(res);
		cookie.deleteRefresh(res);
		return res
			.status(StatusCodes.UNAUTHORIZED)
			.json({ message: "Unauthorized" });
	}

	const refreshPayload = jwt.verifyToken(refreshToken, "refresh");

	if (!refreshPayload?.jti) {
		cookie.deleteAuth(res);
		cookie.deleteRefresh(res);
		return res
			.status(StatusCodes.UNAUTHORIZED)
			.json({ message: "Invalid token" });
	}

	const storedToken = await refreshTokens.findOne({
		jti: refreshPayload.jti as string,
	});

	if (!storedToken || storedToken.revoked) {
		cookie.deleteAuth(res);
		cookie.deleteRefresh(res);
		return res
			.status(StatusCodes.UNAUTHORIZED)
			.json({ message: "Invalid token" });
	}

	if (storedToken.expiresAt.getTime() < Date.now()) {
		await refreshTokens.deleteOne({ _id: storedToken._id });
		cookie.deleteAuth(res);
		cookie.deleteRefresh(res);
		return res
			.status(StatusCodes.UNAUTHORIZED)
			.json({ message: "Invalid token" });
	}

	const user = await findUserWithRoleById(refreshPayload.id as string);

	if (!user) {
		cookie.deleteAuth(res);
		cookie.deleteRefresh(res);
		return res
			.status(StatusCodes.UNAUTHORIZED)
			.json({ message: "Unauthorized" });
	}

	const newAccessToken = jwt.generateToken(
		{
			id: user._id.toString(),
			email: user.email,
			roleId: user.role?._id.toString() ?? null,
			role: user.role?.name ?? null,
		},
		"access",
	);

	cookie.setAuth(res, newAccessToken.token);
	req.auth = {
		id: user._id.toString(),
		email: user.email,
		roleId: user.role?._id.toString() ?? null,
		role: user.role?.name ?? null,
		type: "access",
	};
	return next();
}
