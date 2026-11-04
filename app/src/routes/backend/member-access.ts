import express from "express";
const router = express.Router();

/**
 * the member access of the resources: the resources of hubsome rules may open, or the rules of one with
 * `?resource=<code>` - of hubsome or a custom one. the data comes from the helper `memberAccess`, so it holds after a
 * refresh too
 */
router.get("/", function (req, res) {
    res.render("site/member-access/index");
});

export default router;
