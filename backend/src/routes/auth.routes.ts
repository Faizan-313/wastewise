import express from "express";

import {
	login,
	logout,
	refreshTokens,
	register,
	registerAdmin,
	registerEmployee,
} from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/require-auth.middleware.js";

const router = express.Router();

router.post("/login", login);
router.post("/register", register);
router.post("/register/employee", requireAuth, registerEmployee);
router.post("/register/admin", requireAuth, registerAdmin);

router.post("/logout", logout);
router.post("/refresh", refreshTokens);

export default router;
