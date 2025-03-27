import express from "express";
import { getExecutionTime } from "./shared.js";
const router = express.Router();
import hook from "../../scripts/hook/index.js";

router.get("/get", function (req, res, next) {
    try {
        return res.json({
            status: "success",
            data: hook["file/media/get"](req.query)
        });
    } catch (error) {
        console.log(error);
        return res.json({
            status: "error",
            error
        });
    }
});

export default router;
