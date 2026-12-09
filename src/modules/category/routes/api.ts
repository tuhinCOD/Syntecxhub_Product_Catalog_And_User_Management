import { Router } from "express";

import { authenticate, authorize } from "@/middlewares/auth";
import {
	destroy,
	index,
	show,
	store,
	update,
} from "@/modules/category/controllers/category.controller.js";

const router = Router();

router.get("/", authenticate, index);
router.get("/:id", authenticate, show);
router.post("/", authenticate, authorize("admin"), store);
router.put("/:id", authenticate, authorize("admin"), update);
router.delete("/:id", authenticate, authorize("admin"), destroy);

export default router;
