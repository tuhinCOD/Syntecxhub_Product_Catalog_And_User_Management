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

export const CreateBranchSchema = z.object({
	name: z.string().min(1).max(150),
	contact: z.string().min(1).max(50),
	city_id: OptionalIdSchema,
	address: z.string().min(1).max(255),
	user_id: OptionalIdSchema,
});

export const UpdateBranchSchema = z.object({
	name: z.string().min(1).max(150).optional(),
	contact: z.string().min(1).max(50).optional(),
	city_id: OptionalIdSchema,
	address: z.string().min(1).max(255).optional(),
	user_id: OptionalIdSchema,
});
