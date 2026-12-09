import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { Request } from "express";
import type { UploadedFile } from "express-fileupload";

const uploadDir = path.resolve(process.cwd(), "src/storage/uploads/users");
const publicPrefix = "/uploads/users";
const maxSize = 5 * 1024 * 1024;

const extensions: Record<string, string> = {
	"image/jpeg": ".jpg",
	"image/png": ".png",
	"image/webp": ".webp",
	"image/gif": ".gif",
};

export function pickUserImage(req: Request): UploadedFile | null {
	const file = req.files?.image;
	if (!file) return null;
	return Array.isArray(file) ? (file[0] ?? null) : file;
}

export async function saveUserImage(file: UploadedFile): Promise<string> {
	const extension = extensions[file.mimetype];

	if (!extension) {
		throw {
			status: 422,
			message: "Validation failed",
			errors: {
				image: ["The image must be a jpeg, png, webp, or gif file"],
			},
		};
	}

	if (file.size > maxSize) {
		throw {
			status: 422,
			message: "Validation failed",
			errors: { image: ["The image may not be greater than 5 MB"] },
		};
	}

	await fs.mkdir(uploadDir, { recursive: true });

	const filename = `${Date.now()}-${randomUUID()}${extension}`;
	await file.mv(path.join(uploadDir, filename));

	return `${publicPrefix}/${filename}`;
}

export async function deleteUserImage(image?: string | null): Promise<void> {
	if (!image?.startsWith(`${publicPrefix}/`)) return;

	const filename = path.basename(image);
	await fs.unlink(path.join(uploadDir, filename)).catch(() => {});
}
