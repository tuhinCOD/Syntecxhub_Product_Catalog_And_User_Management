import type { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import type { Filter } from "mongodb";
import { toObjectId } from "@/database";
import { paginateQuery } from "@/framework/database/paginate";
import { validate } from "@/framework/http/validate";
import logger from "@/framework/logger/logger";
import { emit } from "@/framework/realtime/socket";
import {
	type Product,
	type ProductDocument,
	products,
	serializeProduct,
} from "@/modules/product/database/models/product.js";
import {
	deleteProductImages,
	pickProductImages,
	saveProductImages,
} from "./product.helpers.js";
import {
	CreateProductSchema,
	IdParamsSchema,
	UpdateProductSchema,
} from "./product.schema.js";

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
 * /api/product:
 *   get:
 *     tags: [Product]
 *     summary: List products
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
 *         name: branch_id
 *         schema:
 *           type: string
 *       - in: query
 *         name: vendor_no
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Product list fetched successfully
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
		const branchId =
			typeof req.query.branch_id === "string"
				? toObjectId(req.query.branch_id)
				: null;
		const vendorNo =
			typeof req.query.vendor_no === "string" ? req.query.vendor_no.trim() : "";

		const filter: Filter<Product> = {};
		if (search) filter.name = { $regex: search, $options: "i" };
		if (categoryId) filter.category_id = categoryId;
		if (branchId) filter.branch_id = branchId;
		if (vendorNo) filter.vendor_no = vendorNo;

		const result = await paginateQuery<ProductDocument>({
			page: Number(req.query.page) || 1,
			perPage: Number(req.query.per_page) || 15,
			path: `${req.protocol}://${req.get("host")}${req.originalUrl}`,
			total: () => products.countDocuments(filter),
			data: (limit, offset) =>
				products
					.find(filter)
					.sort({ createdAt: -1 })
					.skip(offset)
					.limit(limit)
					.toArray(),
		});

		return res.status(StatusCodes.OK).json({
			message: "Product list fetched successfully",
			data: { ...result, data: result.data.map(serializeProduct) },
		});
	} catch (error) {
		return sendError(res, error, "Failed to fetch products");
	}
};

/**
 * @swagger
 * /api/product/{id}:
 *   get:
 *     tags: [Product]
 *     summary: Get a product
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
 *         description: Product fetched successfully
 *       404:
 *         description: Product not found
 */
export const show = async (req: Request, res: Response) => {
	try {
		const { id } = await validate(IdParamsSchema, req.params);
		const productId = toObjectId(id);
		const product = productId
			? await products.findOne({ _id: productId })
			: null;

		if (!product) {
			return res
				.status(StatusCodes.NOT_FOUND)
				.json({ message: "Product not found" });
		}

		return res.status(StatusCodes.OK).json({
			message: "Product fetched successfully",
			data: serializeProduct(product),
		});
	} catch (error) {
		return sendError(res, error, "Failed to fetch product");
	}
};

/**
 * @swagger
 * /api/product:
 *   post:
 *     tags: [Product]
 *     summary: Create a product
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [name, price]
 *             properties:
 *               vendor_no:
 *                 type: string
 *                 nullable: true
 *               branch_id:
 *                 type: string
 *                 nullable: true
 *               name:
 *                 type: string
 *               price:
 *                 type: number
 *               discount:
 *                 type: number
 *               category_id:
 *                 type: string
 *                 nullable: true
 *               images:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, price]
 *             properties:
 *               vendor_no:
 *                 type: string
 *                 nullable: true
 *               branch_id:
 *                 type: string
 *                 nullable: true
 *               name:
 *                 type: string
 *               price:
 *                 type: number
 *               discount:
 *                 type: number
 *               category_id:
 *                 type: string
 *                 nullable: true
 *               images:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       201:
 *         description: Product created successfully
 *       422:
 *         description: Validation failed
 */
export const store = async (req: Request, res: Response) => {
	try {
		const body = await validate(CreateProductSchema, req.body);

		const files = pickProductImages(req);
		const uploaded = await saveProductImages(files);
		const images = uploaded.length > 0 ? uploaded : (body.images ?? []);

		const inserted = await products.insertOne({
			vendor_no: body.vendor_no ?? null,
			branch_id: body.branch_id ? toObjectId(body.branch_id) : null,
			name: body.name,
			price: body.price,
			discount: body.discount ?? 0,
			category_id: body.category_id ? toObjectId(body.category_id) : null,
			images,
			createdAt: new Date(),
			updatedAt: new Date(),
		});

		const product = await products.findOne({ _id: inserted.insertedId });
		emit("product:created", { id: inserted.insertedId.toString() });

		return res.status(StatusCodes.CREATED).json({
			message: "Product created successfully",
			data: product ? serializeProduct(product) : null,
		});
	} catch (error) {
		return sendError(res, error, "Failed to create product");
	}
};

/**
 * @swagger
 * /api/product/{id}:
 *   put:
 *     tags: [Product]
 *     summary: Update a product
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
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               vendor_no:
 *                 type: string
 *                 nullable: true
 *               branch_id:
 *                 type: string
 *                 nullable: true
 *               name:
 *                 type: string
 *               price:
 *                 type: number
 *               discount:
 *                 type: number
 *               category_id:
 *                 type: string
 *                 nullable: true
 *               images:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               vendor_no:
 *                 type: string
 *                 nullable: true
 *               branch_id:
 *                 type: string
 *                 nullable: true
 *               name:
 *                 type: string
 *               price:
 *                 type: number
 *               discount:
 *                 type: number
 *               category_id:
 *                 type: string
 *                 nullable: true
 *               images:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Product updated successfully
 *       404:
 *         description: Product not found
 *       422:
 *         description: Validation failed
 */
export const update = async (req: Request, res: Response) => {
	try {
		const { id } = await validate(IdParamsSchema, req.params);
		const body = await validate(UpdateProductSchema, req.body);

		const productId = toObjectId(id);
		const existing = productId
			? await products.findOne({ _id: productId })
			: null;

		if (!productId || !existing) {
			return res
				.status(StatusCodes.NOT_FOUND)
				.json({ message: "Product not found" });
		}

		const files = pickProductImages(req);
		const uploaded = await saveProductImages(files);

		const updates: Partial<Product> = { updatedAt: new Date() };
		if (body.vendor_no !== undefined) {
			updates.vendor_no = body.vendor_no;
		}
		if (body.branch_id !== undefined) {
			updates.branch_id = body.branch_id ? toObjectId(body.branch_id) : null;
		}
		if (body.name !== undefined) updates.name = body.name;
		if (body.price !== undefined) updates.price = body.price;
		if (body.discount !== undefined) updates.discount = body.discount;
		if (body.category_id !== undefined) {
			updates.category_id = body.category_id
				? toObjectId(body.category_id)
				: null;
		}

		let staleImages: string[] = [];
		const previousImages = existing.images ?? [];

		if (uploaded.length > 0) {
			updates.images = uploaded;
			staleImages = previousImages.filter((image) => !uploaded.includes(image));
		} else if (body.images !== undefined) {
			const nextImages = body.images;
			updates.images = nextImages;
			staleImages = previousImages.filter(
				(image) => !nextImages.includes(image),
			);
		}

		await products.updateOne({ _id: productId }, { $set: updates });
		await deleteProductImages(staleImages);

		const product = await products.findOne({ _id: productId });
		emit("product:updated", { id });

		return res.status(StatusCodes.OK).json({
			message: "Product updated successfully",
			data: product ? serializeProduct(product) : null,
		});
	} catch (error) {
		return sendError(res, error, "Failed to update product");
	}
};

/**
 * @swagger
 * /api/product/{id}:
 *   delete:
 *     tags: [Product]
 *     summary: Delete a product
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
 *         description: Product deleted successfully
 *       404:
 *         description: Product not found
 */
export const destroy = async (req: Request, res: Response) => {
	try {
		const { id } = await validate(IdParamsSchema, req.params);
		const productId = toObjectId(id);
		const existing = productId
			? await products.findOne({ _id: productId })
			: null;

		if (!productId || !existing) {
			return res
				.status(StatusCodes.NOT_FOUND)
				.json({ message: "Product not found" });
		}

		await products.deleteOne({ _id: productId });
		await deleteProductImages(existing.images);
		emit("product:deleted", { id });

		return res.status(StatusCodes.OK).json({
			message: "Product deleted successfully",
			data: { id },
		});
	} catch (error) {
		return sendError(res, error, "Failed to delete product");
	}
};
