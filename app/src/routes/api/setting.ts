import type { HTTPResponse, Setting, SettingCoreRouter } from "@src/types/index.js";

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
 * the settings of the instance for admin api keys (see `apiNativeResource`)
 *
 * - `GET /` the settings, without secrets and without the linkage of instances (its tokens)
 * - `PATCH /:section` one section, laid over what is stored: `access`, `article` (the inheritance of variants),
 *   `image` (the media sizes, as a list), `link`, `maintenance` (`{ active, message }`), `order` (the order numbers
 *   `reference: { pattern, next, digits, reset }` and the mails `mail: { customer, notify }`), `router` (the redirects
 *   and the automatic ones - `routes` given replaces the whole list), `seo`, `social`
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
        case "article": {
            const article = mergeDeep(current.article, body);
            const parent = article?.relationship?.parent;
            if (typeof parent?.inherit !== "boolean" || typeof parent?.overwrite !== "boolean") {
                throw new StatusError(422, "invalid_body", "relationship.parent.inherit and relationship.parent.overwrite are true or false");
            }
            await hook["setting/core/update-article"](article, updatedBy);
            break;
        }
        case "maintenance": {
            const maintenance = mergeDeep(current.status.maintenance, body);
            if (typeof maintenance?.active !== "boolean") {
                throw new StatusError(422, "invalid_body", "the maintenance mode needs active as true or false");
            }
            if (maintenance.message !== undefined && maintenance.message !== null && typeof maintenance.message !== "string") {
                throw new StatusError(422, "invalid_body", "the message of the maintenance mode is a text or null");
            }
            await hook["setting/core/update-maintenance"]({ active: maintenance.active, message: maintenance.message ?? null }, updatedBy);
            break;
        }
        case "order":
            await hook["setting/core/update-order"](mergeDeep(current.order, body), updatedBy);
            break;
        case "backup":
            // laid over by the hook, which keeps the secrets that are left out
            await hook["setting/core/update-backup"](body as Parameters<typeof hook["setting/core/update-backup"]>[0], updatedBy);
            break;
        case "invoice":
            await hook["setting/core/update-invoice"](mergeDeep(current.invoice, body), updatedBy);
            break;
        case "router": {
            if (!body || typeof body !== "object" || Array.isArray(body)) {
                throw new StatusError(422, "invalid_body", "the router is given as an object with routes, active and automatic");
            }
            const { routes, ...rest } = body as Record<string, unknown>;
            const router: SettingCoreRouter = mergeDeep<SettingCoreRouter>({ ...current.router, routes: null }, rest);
            router.routes = routes === undefined ? current.router.routes : routes as typeof current.router.routes;
            if (router.routes !== null && !Array.isArray(router.routes)) {
                throw new StatusError(422, "invalid_body", "the routes of the router are a list or null");
            }
            await hook["setting/core/update-router"](router, updatedBy);
            break;
        }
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
            throw new StatusError(404, "section_not_offered", `the section ${req.params.section} can not be changed through the api - one of access, article, backup, image, invoice, link, maintenance, order, router, seo, social`);
    }
    return toSetting(getSetting());
}));

export default router;
