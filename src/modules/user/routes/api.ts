import { Router } from "express";
import { authenticate, authorize } from "@/middlewares/auth.js";
import {
	destroy,
	index,
	show,
	store,
	update,
} from "@/modules/user/controllers/user.controller.js";

const router = Router();

router.get("/", authenticate, authorize("admin"), index);
router.get("/:id", authenticate, authorize("admin"), show);
router.post("/", authenticate, authorize("admin"), store);
router.put("/:id", authenticate, authorize("admin"), update);
router.delete("/:id", authenticate, authorize("admin"), destroy);

export default router;
