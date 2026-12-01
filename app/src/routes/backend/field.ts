import express from "express";
const router = express.Router();
import { getResourceValid } from "../../scripts/database/field/shared.js";

import { typeDefault } from "../../scripts/database/field/shared.js";

/**
 * the data of a view must not take the name of a key of the context: `resource` holds the definitions of the custom
 * resources, which e.g. the navigation of every page reads - and a refresh by a listener renders with the data of the
 * view as well (see `_view_data`)
 */

router.get("/", function (req, res) {
    res.render("site/field/index", {
        field_resource: getResourceValid(),
        type: typeDefault
    });
});

router.get("/edit", function (req, res) {
    res.render("site/field/edit", {
        field_resource: getResourceValid(),
        type: typeDefault
    });
});

export default router;
