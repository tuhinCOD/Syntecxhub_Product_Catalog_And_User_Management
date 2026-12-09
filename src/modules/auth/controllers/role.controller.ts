import type { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { toObjectId } from "@/database";
import { validate } from "@/framework/http/validate";
import { roles, serializeRole } from "../database/models/role";
import { IdParamsSchema } from "./auth.schema";

export const index = async (_req: Request, res: Response) => {
	const result = await roles.find().sort({ name: 1 }).toArray();

	return res.status(StatusCodes.OK).json({
		message: "Success",
		data: result.map(serializeRole),
	});
};

export const show = async (req: Request, res: Response) => {
	const { id } = await validate(IdParamsSchema, req.params);
	const roleId = toObjectId(id);

	const result = roleId ? await roles.findOne({ _id: roleId }) : null;

	return res.status(StatusCodes.OK).json({
		message: "Success",
		data: result ? serializeRole(result) : null,
	});
};
