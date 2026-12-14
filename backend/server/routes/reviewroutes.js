import express from "express";
import { getAdminReviews, submitOrderReview } from "../controller/reviewcontroller.js";
import { authenticate, authorizeRoles } from "../middleware/authmiddleware.js";

const router = express.Router();

router.post("/orders/:orderId", authenticate, authorizeRoles("user"), submitOrderReview);
router.get("/admin", authenticate, authorizeRoles("admin"), getAdminReviews);

export default router;