import type { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import type { Filter, ObjectId } from "mongodb";
import { toObjectId } from "@/database";
import { paginateQuery } from "@/framework/database/paginate";
import { validate } from "@/framework/http/validate";
import logger from "@/framework/logger/logger";
import { emit } from "@/framework/realtime/socket";
import { password } from "@/framework/support/password";
import {
	findUserWithRoleById,
	sanitizeUser,
	type UserWithRole,
} from "@/modules/auth/controllers/auth.helpers.js";
import { roles } from "@/modules/auth/database/models/role.js";
import {
	refreshTokens,
	type User,
	type UserDocument,
	users,
} from "@/modules/auth/database/models/user.js";
import {
	deleteUserImage,
	pickUserImage,
	saveUserImage,
} from "./user.helpers.js";
import {
	CreateUserSchema,
	IdParamsSchema,
	UpdateUserSchema,
} from "./user.schema.js";

function sendError(res: Response, error: unknown, fallbackMessage: string) {
	if (
		typeof error === "object" &&
		error !== null &&
		"status" in error &&
		"message" in error &&
		"errors" in error
	) {
		const validationError = error as {
			status: number;
			message: string;
			errors: unknown;
		};
		return res.status(validationError.status).json({
			message: validationError.message,
			errors: validationError.errors,
		});
	}

	logger.error(`${fallbackMessage}:`, { error });
	return res
		.status(StatusCodes.INTERNAL_SERVER_ERROR)
		.json({ message: fallbackMessage });
}

async function attachRoles(docs: UserDocument[]): Promise<UserWithRole[]> {
	const roleIds = docs
		.map((doc) => doc.roleId)
		.filter((id): id is ObjectId => Boolean(id));

	const roleDocs = roleIds.length
		? await roles.find({ _id: { $in: roleIds } }).toArray()
		: [];

	const roleMap = new Map(roleDocs.map((role) => [role._id.toString(), role]));

	return docs.map((doc) => ({
		...doc,
		role: doc.roleId ? (roleMap.get(doc.roleId.toString()) ?? null) : null,
	}));
}

/**
 * @swagger
 * /api/user:
 *   get:
 *     tags: [User]
 *     summary: List users
 *     description: Returns a paginated list of users with optional search and role filter.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: per_page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: role_id
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: User list fetched successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
export const index = async (req: Request, res: Response) => {
	try {
		const search =
			typeof req.query.search === "string" ? req.query.search.trim() : "";
		const roleId =
			typeof req.query.role_id === "string"
				? toObjectId(req.query.role_id)
				: null;

		const filter: Filter<User> = {};
		if (search) {
			filter.$or = [
				{ name: { $regex: search, $options: "i" } },
				{ email: { $regex: search, $options: "i" } },
			];
		}
		if (roleId) filter.roleId = roleId;

		const result = await paginateQuery<UserDocument>({
			page: Number(req.query.page) || 1,
			perPage: Number(req.query.per_page) || 15,
			path: `${req.protocol}://${req.get("host")}${req.originalUrl}`,
			total: () => users.countDocuments(filter),
			data: (limit, offset) =>
				users
					.find(filter)
					.sort({ createdAt: -1 })
					.skip(offset)
					.limit(limit)
					.toArray(),
		});

		const withRoles = await attachRoles(result.data);

		return res.status(StatusCodes.OK).json({
			message: "User list fetched successfully",
			data: { ...result, data: withRoles.map(sanitizeUser) },
		});
	} catch (error) {
		return sendError(res, error, "Failed to fetch users");
	}
};

/**
 * @swagger
 * /api/user/{id}:
 *   get:
 *     tags: [User]
 *     summary: Get a user
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: User fetched successfully
 *       404:
 *         description: User not found
 *       500:
 *         description: Internal server error
 */
export const show = async (req: Request, res: Response) => {
	try {
		const { id } = await validate(IdParamsSchema, req.params);
		const user = await findUserWithRoleById(id);

		if (!user) {
			return res
				.status(StatusCodes.NOT_FOUND)
				.json({ message: "User not found" });
		}

		return res.status(StatusCodes.OK).json({
			message: "User fetched successfully",
			data: sanitizeUser(user),
		});
	} catch (error) {
		return sendError(res, error, "Failed to fetch user");
	}
};

/**
 * @swagger
 * /api/user:
 *   post:
 *     tags: [User]
 *     summary: Create a user
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, password, password_confirmation]
 *             properties:
 *               name:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *               password_confirmation:
 *                 type: string
 *               roleId:
 *                 type: string
 *                 nullable: true
 *               image:
 *                 type: string
 *                 nullable: true
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [name, email, password, password_confirmation]
 *             properties:
 *               name:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *               password_confirmation:
 *                 type: string
 *               roleId:
 *                 type: string
 *                 nullable: true
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: User created successfully
 *       422:
 *         description: Validation failed or email already exists
 *       500:
 *         description: Internal server error
 */
export const store = async (req: Request, res: Response) => {
	try {
		const body = await validate(CreateUserSchema, req.body);

		const existing = await users.findOne({ email: body.email });
		if (existing) {
			return res.status(StatusCodes.UNPROCESSABLE_ENTITY).json({
				message: "Email already exists",
				errors: { email: ["The email has already been taken"] },
			});
		}

		const file = pickUserImage(req);
		const image = file ? await saveUserImage(file) : (body.image ?? null);

		const inserted = await users.insertOne({
			name: body.name,
			email: body.email,
			password: await password.hashPassword(body.password),
			image,
			roleId: body.roleId ? toObjectId(body.roleId) : null,
			emailVerifiedAt: null,
			createdAt: new Date(),
			updatedAt: new Date(),
		});

		const user = await findUserWithRoleById(inserted.insertedId);
		emit("user:created", { id: inserted.insertedId.toString() });

		return res.status(StatusCodes.CREATED).json({
			message: "User created successfully",
			data: user ? sanitizeUser(user) : null,
		});
	} catch (error) {
		return sendError(res, error, "Failed to create user");
	}
};

/**
 * @swagger
 * /api/user/{id}:
 *   put:
 *     tags: [User]
 *     summary: Update a user
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *               password_confirmation:
 *                 type: string
 *               roleId:
 *                 type: string
 *                 nullable: true
 *               image:
 *                 type: string
 *                 nullable: true
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *               password_confirmation:
 *                 type: string
 *               roleId:
 *                 type: string
 *                 nullable: true
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: User updated successfully
 *       404:
 *         description: User not found
 *       422:
 *         description: Validation failed or email already exists
 *       500:
 *         description: Internal server error
 */
export const update = async (req: Request, res: Response) => {
	try {
		const { id } = await validate(IdParamsSchema, req.params);
		const body = await validate(UpdateUserSchema, req.body);

		const userId = toObjectId(id);
		if (!userId) {
			return res
				.status(StatusCodes.NOT_FOUND)
				.json({ message: "User not found" });
		}

		const existing = await users.findOne({ _id: userId });
		if (!existing) {
			return res
				.status(StatusCodes.NOT_FOUND)
				.json({ message: "User not found" });
		}

		if (body.email && body.email !== existing.email) {
			const duplicate = await users.findOne({ email: body.email });
			if (duplicate) {
				return res.status(StatusCodes.UNPROCESSABLE_ENTITY).json({
					message: "Email already exists",
					errors: { email: ["The email has already been taken"] },
				});
			}
		}

		const file = pickUserImage(req);
		const image = file ? await saveUserImage(file) : body.image;
		let previousImage: string | null = null;

		const updates: Partial<User> = { updatedAt: new Date() };
		if (body.name !== undefined) updates.name = body.name;
		if (body.email !== undefined) updates.email = body.email;
		if (image !== undefined) {
			updates.image = image;
			if (existing.image && existing.image !== image) {
				previousImage = existing.image;
			}
		}
		if (body.roleId !== undefined) {
			updates.roleId = body.roleId ? toObjectId(body.roleId) : null;
		}
		if (body.password) {
			updates.password = await password.hashPassword(body.password);
		}

		await users.updateOne({ _id: userId }, { $set: updates });

		if (previousImage) await deleteUserImage(previousImage);

		const user = await findUserWithRoleById(id);
		emit("user:updated", { id });

		return res.status(StatusCodes.OK).json({
			message: "User updated successfully",
			data: user ? sanitizeUser(user) : null,
		});
	} catch (error) {
		return sendError(res, error, "Failed to update user");
	}
};

/**
 * @swagger
 * /api/user/{id}:
 *   delete:
 *     tags: [User]
 *     summary: Delete a user
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: User deleted successfully
 *       404:
 *         description: User not found
 *       500:
 *         description: Internal server error
 */
export const destroy = async (req: Request, res: Response) => {
	try {
		const { id } = await validate(IdParamsSchema, req.params);

		const userId = toObjectId(id);
		if (!userId) {
			return res
				.status(StatusCodes.NOT_FOUND)
				.json({ message: "User not found" });
		}

		const existing = await users.findOne({ _id: userId });
		if (!existing) {
			return res
				.status(StatusCodes.NOT_FOUND)
				.json({ message: "User not found" });
		}

		await users.deleteOne({ _id: userId });
		await refreshTokens.deleteMany({ userId });
		await deleteUserImage(existing.image);
		emit("user:deleted", { id });

		return res.status(StatusCodes.OK).json({
			message: "User deleted successfully",
			data: { id },
		});
	} catch (error) {
		return sendError(res, error, "Failed to delete user");
	}
};
