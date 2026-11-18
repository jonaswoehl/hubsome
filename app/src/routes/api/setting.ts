import type { HTTPResponse, Setting } from "@src/types/index.js";

import express from "express";
import bodyParser from "body-parser";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { stripSecret } from "@src/scripts/api/guard.js";
import { handleApiNative } from "./shared.js";
import { mergeDeep } from "@src/scripts/shared/object.js";
import * as config from "@src/config.js";

/**
 * the settings of the instance for admin api keys (see `apiNativeResource` in scripts/api/native.ts)
 *
 * - `GET /` the settings, without secrets and without the linkage of instances (its tokens)
 * - `PATCH /:section` one section, laid over what is stored: `access`, `image` (the media sizes, as a list),
 *   `link`, `seo`, `social`
 */
const router = express.Router();

function getSetting(): Setting {
    return core.cache.core.get<Setting>("setting");
}

/** 
 * the settings as an api key gets them - the linkage holds the tokens of other instances 
 */
function toSetting(setting: Setting): unknown {
    const { linkage: _linkage, ...rest } = setting.core;
    return stripSecret({ 
        ...setting, 
        core: rest 
    });
}

router.get("/", handleApiNative("setting", "read", () => toSetting(getSetting())));

router.patch("/:section", bodyParser.json({ limit: config.app.body_limit }), handleApiNative("setting", "update", async (req, res: HTTPResponse) => {
    const updatedBy = res.locals.session.api?.uuid ?? null;
    const { core: current } = getSetting();
    const body = req.body as unknown;
    switch (req.params.section) {
        case "access":
            await hook["setting/core/update-access"](mergeDeep(current.access, body), updatedBy);
            break;
        case "image": {
            const size = Array.isArray(body) ? body : (body as { size?: unknown } | null)?.size;
            if (!Array.isArray(size)) {
                throw new StatusError(422, "invalid_body", "the media sizes are given as a list (or as size)");
            }
            await hook["setting/core/update-image"](size, updatedBy);
            break;
        }
        case "link":
            await hook["setting/core/update-link"](mergeDeep(current.link, body));
            break;
        case "seo":
            await hook["setting/core/update-seo"](mergeDeep(current.seo, body), updatedBy);
            break;
        case "social":
            await hook["setting/core/update-social"](mergeDeep(current.social, body));
            break;
        default:
            throw new StatusError(404, "section_not_offered", `the section ${req.params.section} can not be changed through the api - one of access, image, link, seo, social`);
    }
    return toSetting(getSetting());
}));

export default router;
