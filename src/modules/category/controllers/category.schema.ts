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

export const CreateCategorySchema = z.object({
	name: z.string().min(1).max(100),
	category_id: OptionalIdSchema,
	user_id: OptionalIdSchema,
});

export const UpdateCategorySchema = z.object({
	name: z.string().min(1).max(100).optional(),
	category_id: OptionalIdSchema,
	user_id: OptionalIdSchema,
});
