// --------------------------------------------------
// node modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as shared from "../../scripts/shared/index.js";
import * as core from "../../scripts/core/index.js";
import * as route from "../../scripts/route/index.js";
import * as locale from "../../scripts/locale/index.js";
import * as database from "../../scripts/database/index.js";

        res.locals.connection.request.resource = "page";
        res.locals.connection.request.resource_uuid = pageData.uuid;
        res.locals.connection.request.resource_slug = pageData.slug;
});

export default router;
