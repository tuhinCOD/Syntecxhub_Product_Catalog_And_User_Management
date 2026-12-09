import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { Request } from "express";
import type { UploadedFile } from "express-fileupload";

const uploadDir = path.resolve(process.cwd(), "src/storage/uploads/products");
const publicPrefix = "/uploads/products";
const maxSize = 5 * 1024 * 1024;

const extensions: Record<string, string> = {
	"image/jpeg": ".jpg",
	"image/png": ".png",
	"image/webp": ".webp",
	"image/gif": ".gif",
};

export function pickProductImages(req: Request): UploadedFile[] {
	const files = req.files?.images;
	if (!files) return [];
	return Array.isArray(files) ? files : [files];
}

export async function saveProductImages(
	files: UploadedFile[],
): Promise<string[]> {
	if (files.length === 0) return [];

	for (const file of files) {
		if (!extensions[file.mimetype]) {
			throw {
				status: 422,
				message: "Validation failed",
				errors: {
					images: ["Each image must be a jpeg, png, webp, or gif file"],
				},
			};
		}

		if (file.size > maxSize) {
			throw {
				status: 422,
				message: "Validation failed",
				errors: { images: ["Each image may not be greater than 5 MB"] },
			};
		}
	}

	await fs.mkdir(uploadDir, { recursive: true });

	const urls: string[] = [];
	for (const file of files) {
		const filename = `${Date.now()}-${randomUUID()}${extensions[file.mimetype]}`;
		await file.mv(path.join(uploadDir, filename));
		urls.push(`${publicPrefix}/${filename}`);
	}

	return urls;
}

export async function deleteProductImage(image?: string | null): Promise<void> {
	if (!image?.startsWith(`${publicPrefix}/`)) return;

	const filename = path.basename(image);
	await fs.unlink(path.join(uploadDir, filename)).catch(() => {});
}

export async function deleteProductImages(images?: string[] | null) {
	if (!images?.length) return;
	await Promise.all(images.map((image) => deleteProductImage(image)));
}
