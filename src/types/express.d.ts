import "express";

declare global {
	namespace Express {
		interface Request {
			auth?: {
				id?: string;
				email?: string;
				roleId?: string | null;
				role?: string | null;
				remember?: boolean;
				type?: string;
			} | null;
		}
	}
}
