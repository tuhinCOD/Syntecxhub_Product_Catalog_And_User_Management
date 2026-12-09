import { z } from "zod";

export const IdParamsSchema = z.object({
	id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id"),
});

const OptionalIdSchema = z.preprocess(
	(value) => (value === "" ? null : value),
	z
		.string()
		.regex(/^[0-9a-fA-F]{24}$/, "Invalid id")
		.nullable()
		.optional(),
);

const OptionalStringSchema = z.preprocess(
	(value) => (value === "" ? null : value),
	z.string().trim().max(100, "Invalid vendor number").nullable().optional(),
);

const ImagesSchema = z.preprocess((value) => {
	if (value === undefined || value === null || value === "") return undefined;
	if (Array.isArray(value)) return value;
	if (typeof value === "string") {
		const trimmed = value.trim();
		if (trimmed.startsWith("[")) {
			try {
				const parsed = JSON.parse(trimmed);
				return Array.isArray(parsed) ? parsed : [trimmed];
			} catch {
				return [trimmed];
			}
		}
		return [trimmed];
	}
	return value;
}, z.array(z.string()).optional());

const PriceSchema = z.coerce.number().min(0);
const DiscountSchema = z.coerce.number().min(0).max(100);

export const CreateProductSchema = z.object({
	vendor_no: OptionalStringSchema,
	branch_id: OptionalIdSchema,
	name: z.string().min(1).max(150),
	price: PriceSchema,
	discount: DiscountSchema.optional(),
	category_id: OptionalIdSchema,
	images: ImagesSchema,
});

export const UpdateProductSchema = z.object({
	vendor_no: OptionalStringSchema,
	branch_id: OptionalIdSchema,
	name: z.string().min(1).max(150).optional(),
	price: PriceSchema.optional(),
	discount: DiscountSchema.optional(),
	category_id: OptionalIdSchema,
	images: ImagesSchema,
});
