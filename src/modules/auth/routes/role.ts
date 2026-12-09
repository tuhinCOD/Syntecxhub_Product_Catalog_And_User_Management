import { Router } from "express";
import { authenticate, authorize } from "@/middlewares/auth.js";
import { index, show } from "@/modules/auth/controllers/role.controller.js";

const router = Router();

router.get("/role", authenticate, authorize("admin"), index);
router.get("/role/:id", authenticate, authorize("admin"), show);

export default router;
