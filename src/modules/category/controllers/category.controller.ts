import type { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import type { Filter } from "mongodb";
import { toObjectId } from "@/database";
import { paginateQuery } from "@/framework/database/paginate";
import { validate } from "@/framework/http/validate";
import logger from "@/framework/logger/logger";
import { emit } from "@/framework/realtime/socket";
import {
	type Category,
	type CategoryDocument,
	categories,
	serializeCategory,
} from "@/modules/category/database/models/category.js";
import {
	CreateCategorySchema,
	IdParamsSchema,
	UpdateCategorySchema,
} from "./category.schema.js";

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
 * /api/category:
 *   get:
 *     tags: [Category]
 *     summary: List categories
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
 *         name: category_id
 *         schema:
 *           type: string
 *       - in: query
 *         name: user_id
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Category list fetched successfully
 *       401:
 *         description: Unauthorized
 */
export const index = async (req: Request, res: Response) => {
	try {
		const search =
			typeof req.query.search === "string" ? req.query.search.trim() : "";
		const categoryId =
			typeof req.query.category_id === "string"
				? toObjectId(req.query.category_id)
				: null;
		const userId =
			typeof req.query.user_id === "string"
				? toObjectId(req.query.user_id)
				: null;

		const filter: Filter<Category> = {};
		if (search) filter.name = { $regex: search, $options: "i" };
		if (categoryId) filter.category_id = categoryId;
		if (userId) filter.user_id = userId;

		const result = await paginateQuery<CategoryDocument>({
			page: Number(req.query.page) || 1,
			perPage: Number(req.query.per_page) || 15,
			path: `${req.protocol}://${req.get("host")}${req.originalUrl}`,
			total: () => categories.countDocuments(filter),
			data: (limit, offset) =>
				categories
					.find(filter)
					.sort({ createdAt: -1 })
					.skip(offset)
					.limit(limit)
					.toArray(),
		});

		return res.status(StatusCodes.OK).json({
			message: "Category list fetched successfully",
			data: { ...result, data: result.data.map(serializeCategory) },
		});
	} catch (error) {
		return sendError(res, error, "Failed to fetch categories");
	}
};

/**
 * @swagger
 * /api/category/{id}:
 *   get:
 *     tags: [Category]
 *     summary: Get a category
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
 *         description: Category fetched successfully
 *       404:
 *         description: Category not found
 */
export const show = async (req: Request, res: Response) => {
	try {
		const { id } = await validate(IdParamsSchema, req.params);
		const categoryId = toObjectId(id);
		const category = categoryId
			? await categories.findOne({ _id: categoryId })
			: null;

		if (!category) {
			return res
				.status(StatusCodes.NOT_FOUND)
				.json({ message: "Category not found" });
		}

		return res.status(StatusCodes.OK).json({
			message: "Category fetched successfully",
			data: serializeCategory(category),
		});
	} catch (error) {
		return sendError(res, error, "Failed to fetch category");
	}
};

/**
 * @swagger
 * /api/category:
 *   post:
 *     tags: [Category]
 *     summary: Create a category
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *               category_id:
 *                 type: string
 *                 nullable: true
 *               user_id:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       201:
 *         description: Category created successfully
 */
export const store = async (req: Request, res: Response) => {
	try {
		const body = await validate(CreateCategorySchema, req.body);

		const userId = body.user_id
			? toObjectId(body.user_id)
			: toObjectId(req.auth?.id);

		const inserted = await categories.insertOne({
			name: body.name,
			category_id: body.category_id ? toObjectId(body.category_id) : null,
			user_id: userId,
			createdAt: new Date(),
			updatedAt: new Date(),
		});

		const category = await categories.findOne({ _id: inserted.insertedId });
		emit("category:created", { id: inserted.insertedId.toString() });

		return res.status(StatusCodes.CREATED).json({
			message: "Category created successfully",
			data: category ? serializeCategory(category) : null,
		});
	} catch (error) {
		return sendError(res, error, "Failed to create category");
	}
};

/**
 * @swagger
 * /api/category/{id}:
 *   put:
 *     tags: [Category]
 *     summary: Update a category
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
 *               category_id:
 *                 type: string
 *                 nullable: true
 *               user_id:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       200:
 *         description: Category updated successfully
 *       404:
 *         description: Category not found
 */
export const update = async (req: Request, res: Response) => {
	try {
		const { id } = await validate(IdParamsSchema, req.params);
		const body = await validate(UpdateCategorySchema, req.body);

		const categoryId = toObjectId(id);
		const existing = categoryId
			? await categories.findOne({ _id: categoryId })
			: null;

		if (!categoryId || !existing) {
			return res
				.status(StatusCodes.NOT_FOUND)
				.json({ message: "Category not found" });
		}

		const parentId =
			body.category_id !== undefined
				? body.category_id
					? toObjectId(body.category_id)
					: null
				: undefined;

		if (parentId?.equals(categoryId)) {
			return res.status(StatusCodes.UNPROCESSABLE_ENTITY).json({
				message: "Validation failed",
				errors: { category_id: ["A category cannot be its own parent"] },
			});
		}

		const updates: Partial<Category> = { updatedAt: new Date() };
		if (body.name !== undefined) updates.name = body.name;
		if (parentId !== undefined) updates.category_id = parentId;
		if (body.user_id !== undefined) {
			updates.user_id = body.user_id ? toObjectId(body.user_id) : null;
		}

		await categories.updateOne({ _id: categoryId }, { $set: updates });

		const category = await categories.findOne({ _id: categoryId });
		emit("category:updated", { id });

		return res.status(StatusCodes.OK).json({
			message: "Category updated successfully",
			data: category ? serializeCategory(category) : null,
		});
	} catch (error) {
		return sendError(res, error, "Failed to update category");
	}
};

/**
 * @swagger
 * /api/category/{id}:
 *   delete:
 *     tags: [Category]
 *     summary: Delete a category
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
 *         description: Category deleted successfully
 *       404:
 *         description: Category not found
 */
export const destroy = async (req: Request, res: Response) => {
	try {
		const { id } = await validate(IdParamsSchema, req.params);
		const categoryId = toObjectId(id);
		const existing = categoryId
			? await categories.findOne({ _id: categoryId })
			: null;

		if (!categoryId || !existing) {
			return res
				.status(StatusCodes.NOT_FOUND)
				.json({ message: "Category not found" });
		}

		await categories.deleteOne({ _id: categoryId });
		await categories.updateMany(
			{ category_id: categoryId },
			{ $set: { category_id: null, updatedAt: new Date() } },
		);
		emit("category:deleted", { id });

		return res.status(StatusCodes.OK).json({
			message: "Category deleted successfully",
			data: { id },
		});
	} catch (error) {
		return sendError(res, error, "Failed to delete category");
	}
};
