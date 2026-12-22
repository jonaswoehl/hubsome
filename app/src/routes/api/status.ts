import express from "express";
const router = express.Router();

import { handleApi } from "@src/routes/api/shared.js";
import hook from "@src/scripts/hook/index.js";

router.get("/access", handleApi(apiData => hook["api/route/status/connection"](apiData)));

router.get("/system", handleApi(() => hook["api/route/status/system"]()));

export default router;
