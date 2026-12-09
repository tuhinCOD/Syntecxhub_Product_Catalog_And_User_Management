import type { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import type { Filter } from "mongodb";
import { toObjectId } from "@/database";
import { paginateQuery } from "@/framework/database/paginate";
import { validate } from "@/framework/http/validate";
import logger from "@/framework/logger/logger";
import { emit } from "@/framework/realtime/socket";
import {
	type Branch,
	type BranchDocument,
	branches,
	serializeBranch,
} from "@/modules/branch/database/models/branch.js";
import {
	CreateBranchSchema,
	IdParamsSchema,
	UpdateBranchSchema,
} from "./branch.schema.js";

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

/**
 * @swagger
 * /api/branch:
 *   get:
 *     tags: [Branch]
 *     summary: List branches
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
 *         name: city_id
 *         schema:
 *           type: string
 *       - in: query
 *         name: user_id
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Branch list fetched successfully
 *       401:
 *         description: Unauthorized
 */
export const index = async (req: Request, res: Response) => {
	try {
		const search =
			typeof req.query.search === "string" ? req.query.search.trim() : "";
		const cityId =
			typeof req.query.city_id === "string"
				? toObjectId(req.query.city_id)
				: null;
		const userId =
			typeof req.query.user_id === "string"
				? toObjectId(req.query.user_id)
				: null;

		const filter: Filter<Branch> = {};
		if (search) {
			filter.$or = [
				{ name: { $regex: search, $options: "i" } },
				{ contact: { $regex: search, $options: "i" } },
				{ address: { $regex: search, $options: "i" } },
			];
		}
		if (cityId) filter.city_id = cityId;
		if (userId) filter.user_id = userId;

		const result = await paginateQuery<BranchDocument>({
			page: Number(req.query.page) || 1,
			perPage: Number(req.query.per_page) || 15,
			path: `${req.protocol}://${req.get("host")}${req.originalUrl}`,
			total: () => branches.countDocuments(filter),
			data: (limit, offset) =>
				branches
					.find(filter)
					.sort({ createdAt: -1 })
					.skip(offset)
					.limit(limit)
					.toArray(),
		});

		return res.status(StatusCodes.OK).json({
			message: "Branch list fetched successfully",
			data: { ...result, data: result.data.map(serializeBranch) },
		});
	} catch (error) {
		return sendError(res, error, "Failed to fetch branches");
	}
};

/**
 * @swagger
 * /api/branch/{id}:
 *   get:
 *     tags: [Branch]
 *     summary: Get a branch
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
 *         description: Branch fetched successfully
 *       404:
 *         description: Branch not found
 */
export const show = async (req: Request, res: Response) => {
	try {
		const { id } = await validate(IdParamsSchema, req.params);
		const branchId = toObjectId(id);
		const branch = branchId ? await branches.findOne({ _id: branchId }) : null;

		if (!branch) {
			return res
				.status(StatusCodes.NOT_FOUND)
				.json({ message: "Branch not found" });
		}

		return res.status(StatusCodes.OK).json({
			message: "Branch fetched successfully",
			data: serializeBranch(branch),
		});
	} catch (error) {
		return sendError(res, error, "Failed to fetch branch");
	}
};

/**
 * @swagger
 * /api/branch:
 *   post:
 *     tags: [Branch]
 *     summary: Create a branch
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, contact, address]
 *             properties:
 *               name:
 *                 type: string
 *               contact:
 *                 type: string
 *               city_id:
 *                 type: string
 *                 nullable: true
 *               address:
 *                 type: string
 *               user_id:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       201:
 *         description: Branch created successfully
 */
export const store = async (req: Request, res: Response) => {
	try {
		const body = await validate(CreateBranchSchema, req.body);

		const userId = body.user_id
			? toObjectId(body.user_id)
			: toObjectId(req.auth?.id);

		const inserted = await branches.insertOne({
			name: body.name,
			contact: body.contact,
			city_id: body.city_id ? toObjectId(body.city_id) : null,
			address: body.address,
			user_id: userId,
			createdAt: new Date(),
			updatedAt: new Date(),
		});

		const branch = await branches.findOne({ _id: inserted.insertedId });
		emit("branch:created", { id: inserted.insertedId.toString() });

		return res.status(StatusCodes.CREATED).json({
			message: "Branch created successfully",
			data: branch ? serializeBranch(branch) : null,
		});
	} catch (error) {
		return sendError(res, error, "Failed to create branch");
	}
};

/**
 * @swagger
 * /api/branch/{id}:
 *   put:
 *     tags: [Branch]
 *     summary: Update a branch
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
 *               contact:
 *                 type: string
 *               city_id:
 *                 type: string
 *                 nullable: true
 *               address:
 *                 type: string
 *               user_id:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       200:
 *         description: Branch updated successfully
 *       404:
 *         description: Branch not found
 */
export const update = async (req: Request, res: Response) => {
	try {
		const { id } = await validate(IdParamsSchema, req.params);
		const body = await validate(UpdateBranchSchema, req.body);

		const branchId = toObjectId(id);
		const existing = branchId
			? await branches.findOne({ _id: branchId })
			: null;

		if (!branchId || !existing) {
			return res
				.status(StatusCodes.NOT_FOUND)
				.json({ message: "Branch not found" });
		}

		const updates: Partial<Branch> = { updatedAt: new Date() };
		if (body.name !== undefined) updates.name = body.name;
		if (body.contact !== undefined) updates.contact = body.contact;
		if (body.address !== undefined) updates.address = body.address;
		if (body.city_id !== undefined) {
			updates.city_id = body.city_id ? toObjectId(body.city_id) : null;
		}
		if (body.user_id !== undefined) {
			updates.user_id = body.user_id ? toObjectId(body.user_id) : null;
		}

		await branches.updateOne({ _id: branchId }, { $set: updates });

		const branch = await branches.findOne({ _id: branchId });
		emit("branch:updated", { id });

		return res.status(StatusCodes.OK).json({
			message: "Branch updated successfully",
			data: branch ? serializeBranch(branch) : null,
		});
	} catch (error) {
		return sendError(res, error, "Failed to update branch");
	}
};

/**
 * @swagger
 * /api/branch/{id}:
 *   delete:
 *     tags: [Branch]
 *     summary: Delete a branch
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
 *         description: Branch deleted successfully
 *       404:
 *         description: Branch not found
 */
export const destroy = async (req: Request, res: Response) => {
	try {
		const { id } = await validate(IdParamsSchema, req.params);
		const branchId = toObjectId(id);
		const existing = branchId
			? await branches.findOne({ _id: branchId })
			: null;

		if (!branchId || !existing) {
			return res
				.status(StatusCodes.NOT_FOUND)
				.json({ message: "Branch not found" });
		}

		await branches.deleteOne({ _id: branchId });
		emit("branch:deleted", { id });

		return res.status(StatusCodes.OK).json({
			message: "Branch deleted successfully",
			data: { id },
		});
	} catch (error) {
		return sendError(res, error, "Failed to delete branch");
	}
};
