import type { Context, ListenerTarget, RouterRoute, Setting, SettingCoreRouter } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { toStatus } from "@src/scripts/shared/status.js";

/**
 * the two cards of the redirects in the system settings: `option-section="setting"` the switches and the status of the
 * automatic redirects, `option-section="list"` the redirects - a row each, read in the order of its fields, the
 * switch `redirect_active` last
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client, session, hook, locale } = utility;
    const { uuid: updatedBy } = session.getIssuer();
    const current = core.cache.core.get<Setting>("setting").core.router;
    const router: SettingCoreRouter = structuredClone(current);
    switch (options?.section) {
        case "setting":
            for (const item of target) {
                switch (item.attributes.name) {
                    case "router_active":
                        router.active = item.value === true;
                        break;
                    case "router_automatic_active":
                        router.automatic.active = item.value === true;
                        break;
                    case "router_automatic_status":
                        router.automatic.http_status = Number(item.value) as SettingCoreRouter["automatic"]["http_status"];
                        break;
                }
            }
            break;
        case "list": {
            const routes: Partial<RouterRoute>[] = [];
            let row: Partial<RouterRoute> = {};
            for (const item of target) {
                const value = typeof item.value === "string" ? item.value.trim() : item.value;
                switch (item.attributes.name) {
                    case "redirect_source":
                        row.url_source = value as string;
                        break;
                    case "redirect_target":
                        row.url_target = value as string;
                        break;
                    case "redirect_status":
                        row.http_status = Number(value) as RouterRoute["http_status"];
                        break;
                    case "redirect_key":
                        // an automatic redirect keeps what hubsome noted about it - found by where it started. changed in
                        // its start or its target, it is one set in the backend from then on
                        Object.assign(row, getStored(current, value as string, row));
                        break;
                    case "redirect_active":
                        row.active = value === true;
                        // a new row left empty is no redirect
                        if (row.url_source || row.url_target) {
                            routes.push(row);
                        }
                        row = {};
                        break;
                }
            }
            router.routes = routes as RouterRoute[];
            break;
        }
        default:
            throw "unknown section of the redirects";
    }
    client.execute("toggleLoadingOverlay", true);
    try {
        await hook["setting/core/update-router"](router, updatedBy);
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute("displayStatusOverlay", "#overlay-status-error", toStatus(error).message);
        return;
    }
    await client.refresh();
    client.execute("toggleLoadingOverlay", false);
    client.execute(
        "displayStatusOverlay",
        "#overlay-status-success",
        locale.translate("Settings updated successfully.")
    );
}

/** what hubsome noted about an automatic redirect - its item and when it was created - unless it was changed */
function getStored(router: SettingCoreRouter, key: string, row: Partial<RouterRoute>): Partial<RouterRoute> {
    const stored = router.routes?.find(route => route.url_source === key);
    if (!stored?.automatic || stored.url_source !== row.url_source || stored.url_target !== row.url_target) {
        return {};
    }
    return {
        automatic: true,
        resource: stored.resource ?? null,
        resource_uuid: stored.resource_uuid ?? null,
        created_at: stored.created_at ?? null
    };
}
