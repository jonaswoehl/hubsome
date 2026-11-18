import type { API, Theme } from "@src/types/index.js";

import express from "express";

import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { toApiItem } from "@src/scripts/api/guard.js";
import { handleApiNative } from "./shared.js";

/**
 * the themes of the instance for admin api keys (see `apiNativeResource` in scripts/api/native.ts)
 *
 * - `GET /` the installed themes
 * - `POST /:uuid/activate` makes one the active theme
 */
const router = express.Router();

/** a theme as an api key gets it - without internal properties and secrets */
function toTheme(api: API, theme: unknown): unknown {
    return toApiItem(api, "theme", theme);
}

router.get("/", handleApiNative("theme", "read", (req, res) => toTheme(res.locals.session.api!, core.cache.core.get<Theme>("theme") ?? [])));

router.post("/:uuid/activate", handleApiNative("theme", "update", async (req, res) => {
    const theme = (core.cache.core.get<Theme>("theme") ?? []).find(item => item.uuid === req.params.uuid);
    if (!theme) {
        throw new StatusError(404, "not_found", `theme ${req.params.uuid} not found`);
    }
    await hook["theme/set-active"](theme.uuid);
    return toTheme(res.locals.session.api!, core.cache.core.findResourceByKey<Theme>("theme", "uuid", theme.uuid));
}));

export default router;
