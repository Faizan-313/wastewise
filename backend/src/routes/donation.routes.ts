import express from "express";
import multer from "multer";

import {
	donation,
	donationStatusUpdate,
} from "../controllers/donation.controller.js";
import { requireAuth } from "../middleware/require-auth.middleware.js";

const router = express.Router();

const upload = multer({
	limits: {
		fileSize: 10 * 1024 * 1024,
		files: 1,
	},
});

router.post("/", requireAuth, upload.any(), donation);
router.patch(
	"/:donationId/items/:itemId/status",
	requireAuth,
	donationStatusUpdate,
);

export default router;
