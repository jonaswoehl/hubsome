import type { Cookie, CookieRaw } from "@types";

import database from "@src/scripts/database/index.js";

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
