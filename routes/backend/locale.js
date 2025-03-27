import express from "express";
const router = express.Router();
import { getByResource } from "../../scripts/database/locale/all.js";
const database = {
    locale: {
        all: {
            getByResource
        }
    }
};

router.get("/", function (req, res) {
    res.render("site/locale/index", {});
});

router.get("/edit", async function (req, res) {
    const { resource, "resource-uuid": resource_uuid } = req.query;
    const locale = await database.locale.all.getByResource(
        resource_uuid,
        resource
    );
    res.render("site/locale/edit", {});
});

export default router;
