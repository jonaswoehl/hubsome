import type { Cookie, CookieRaw } from "@types";

import database from "@src/scripts/database/index.js";
import setup from "@src/scripts/database/cookie/setup.js";
import { extendEditorColumns } from "@src/scripts/editor/editor.js";

export const typeValid: { id: Cookie["type"]; name: string }[] = [
    {
        id: "essential",
        name: "Essentiell"
    },
    {
        id: "functional",
        name: "Funktionell"
    },
    {
        id: "performance",
        name: "Leistung"
    },
    {
        id: "marketing",
        name: "Marketing"
    }
];

export async function extend(cookieItem: CookieRaw): Promise<Cookie> {
    await extendEditorColumns(cookieItem, setup.column);
    if (cookieItem.business_uuid) {
        cookieItem.business = await database.business.data.get(
            cookieItem.business_uuid
        );
    }
    cookieItem._resource = "cookie";
    return cookieItem as Cookie;
}

type CookieByType = { [K in Cookie["type"]]: Cookie[] | null };

export function groupByType(cookieAll: Cookie[]): CookieByType {
    if (!Array.isArray(cookieAll)) {
        throw "expects input of type array";
    }
    const sorted: CookieByType = {
        essential: null,
        functional: null,
        marketing: null,
        performance: null
    };
    for (const item of cookieAll) {
        (sorted[item.type] ??= []).push(item);
    }
    return sorted;
}

/**
 * whether visitors cannot decline a cookie - switched on as necessary, or of the type essential
 */
export function isNecessary(cookieItem: Pick<Cookie, "necessary" | "type">): boolean {
    return Boolean(cookieItem.necessary) || cookieItem.type === "essential";
}

export function getOffered(cookieAll: Cookie[] | null | undefined): Cookie[] {
    return (cookieAll ?? []).filter(item => item.active);
}

/**
 * the cookies a visitor consents to in effect: of those they chose the ones still offered, and every necessary one -
 * also one marked as necessary after they chose. `consent` null (nothing chosen yet) gives the necessary ones only
 */
export function getConsent(
    cookieAll: Cookie[] | null | undefined,
    consent: Cookie["uuid"][] | null | undefined
): Cookie["uuid"][] {
    const chosen = new Set(consent ?? []);
    return getOffered(cookieAll)
        .filter(item => isNecessary(item) || chosen.has(item.uuid))
        .map(item => item.uuid);
}
