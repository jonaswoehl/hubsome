import type { Page, ResourceIdentifier, Setting, SharedTemplate, Slug } from "@types";

const functional = ["download", "passkey", "password-reset", "signin", "signout", "signup", "share"];
const frontend = ["index"];
const statics = ["assets", "media"];
const routes = ["api", "mcp", "@hubsome", "payment-webhook"];

import { siteMap } from "@src/routes/frontend/site.js";

const invalidCharacter = /\s|,|_|\/|\.|[äÄöÖüÜß]/;
/** the length of the column slug */
const lengthMax = 50;
/** letters spelled out by `slugify` - the umlauts, and those unicode does not take apart into a letter and its accent */
const letterSpelled: Record<string, string> = {
    ä: "ae",
    ö: "oe",
    ü: "ue",
    ß: "ss",
    æ: "ae",
    œ: "oe",
    ø: "o",
    đ: "d",
    ð: "d",
    ł: "l",
    þ: "th",
    ı: "i"
};

import { aliasMap } from "@src/routes/frontend/site.js";
import core from "@src/scripts/core/index.js";

/**
 * checks if a given slug is free to use or already taken or invalid
 */
export function validate(slug: Slug, whitelist?: string[]): boolean {
    const setting = core.cache.core.get<Setting>("setting");
    const reserved = [...functional, ...frontend, ...statics, ...routes, setting.core.link.backend.namespace];

    if (!slug) {
        throw "invalid empty value";
    }

    if (invalidCharacter.test(slug)) {
        throw "invalid character";
    }

    if (slug.length > lengthMax) {
        throw `too long, at most ${lengthMax} characters`;
    }

    if (whitelist?.includes(slug)) {
        return true
    }

    if (reserved.some(reservedItem => reservedItem === slug)) {
        throw "reserved";
    }

    if (siteMap.size > 0) {
        for (const [key, value] of siteMap.entries()) {
            if (key !== slug) {
                continue;
            }
            throw `${value._resource} with slug '${key}' already exists`;
        }
    }

    if (aliasMap.size > 0) {
        for (const [key, value] of aliasMap.entries()) {
            if (key !== slug) {
                continue;
            }
            throw `slug '${key}' already used by resource '${value}'`;
        }
    }

    return true;
}

/**
 * a text as a slug: lower case letters, digits and single hyphens - umlauts are spelled out, accents dropped. empty when
 * nothing of the text is left. whether the slug is free is up to `validate`. the headings of a content have a function of
 * their own (`slugifyHeading` of the editor), as other ids would break the links to them
 */
export function slugify(value: string, options: { length_max?: number } = {}): string {
    const slug = value
        // an umlaut may arrive as a letter and its accent (e.g. the name of a file of macOS)
        .normalize("NFC")
        .toLowerCase()
        .replace(/[äöüßæœøđðłþı]/g, letter => letterSpelled[letter]!)
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    return options.length_max === undefined ? slug : slug.slice(0, Math.max(0, options.length_max)).replace(/-+$/, "");
}

/**
 * the first free slug of a copy of a resource with a slug (e.g. page, post): `{slug}-copy`, then `{slug}-copy-2`,
 * `{slug}-copy-3`, … - free as checked by `validate`. the slug is shortened so the copy fits the column (50 characters)
 */
export function getCopy(slug: Slug): Slug {
    for (let index = 1; index < 1000; index++) {
        const suffix = index === 1 ? "-copy" : `-copy-${index}`;
        const slugCopy = slug.slice(0, lengthMax - suffix.length).replace(/-+$/, "") + suffix;
        try {
            validate(slugCopy);
            return slugCopy;
        } catch (error) {
            continue;
        }
    }
    throw `no free slug for a copy of ${slug}`;
}

/**
 * separates the locale information part of the url from the actual params into an array of the url params
 */
export function getRouteItem(
    requestPath: string,
    /** the language in front of the path - null for a website whose addresses carry none */
    localeAssigned: string | null
): string[] | null {
    // get the requested path with possibly containg locale, collection and slug
    const routeItem = requestPath.split("/").filter(Boolean);
    // cut off the locale string
    if (localeAssigned && routeItem[0] === localeAssigned) {
        routeItem.shift();
    }
    return routeItem.length === 0 ? null : routeItem;
}

/**
 * gets the slug and optional params from an url
 */
export function extractFromRouteItem(routeItem: string[] | null): {
    /** the validated slug associated to the request */
    slug: Slug | null;
    /** if the requested slug allows params, an array of the found params is created */
    param: string[] | null;
    /** indicates wether the requested slug, if present, is valid; if false, a 404 error should be thrown */
    valid: boolean;
} {
    let slug: string | null = null;
    let param = null;
    let valid = true;
    if (!routeItem) {
        return {
            slug,
            param,
            valid
        };
    }
    const isDirectSiteCall =
        routeItem.at(-1) !== undefined &&
        (siteMap.has(routeItem.at(-1)!) || aliasMap.has(routeItem.at(-1)!));
    if (isDirectSiteCall) {
        slug = routeItem.at(-1) ?? null;
        return {
            slug,
            param,
            valid
        };
    }
    let index = routeItem.length - 1;
    while (index >= 0) {
        const segment = routeItem.at(index) ?? "";
        const siteToFind = siteMap.get(segment);
        // a resource item takes params like the page it is rendered by, e.g. `/<item-slug>/edit`
        if ((siteToFind && siteToFind.param_allow) || isAliasParamAllowed(segment)) {
            slug = segment;
            param = routeItem.slice(index + 1);
            break;
        }
        index--;
    }
    if (!slug) {
        // an address in the directory of a page that takes params, which is neither a page nor an item
        // there, e.g. the slug of an item that does not exist (anymore)
        const pageOfDirectory = getParamPageByDirectory(routeItem);
        if (pageOfDirectory) {
            slug = pageOfDirectory.slug;
            param = pageOfDirectory.param;
        }
    }
    if (!slug) {
        valid = false;
    }
    return {
        slug,
        param,
        valid
    };
}

/**
 * the page that takes the rest of an address as params because the address lies in its directory - the
 * collections it sits in. this is where the items it renders are addressed (`getResourceUrl` puts their
 * slug in place of the one of the page), so an address there that names no item goes to the page, which
 * can tell the visitor so. only a page that allows params and sits in a collection, and only one per
 * directory - with several the address is left invalid
 */
function getParamPageByDirectory(routeItem: string[]): { slug: Slug; param: string[] } | null {
    let found: { slug: Slug; param: string[]; depth: number } | null = null;
    let ambiguous = false;
    for (const [pageSlug, site] of siteMap.entries()) {
        if (!site.param_allow) {
            continue;
        }
        const directory = ((site as { collection?: { slug: Slug; published?: boolean }[] | null }).collection ?? [])
            .filter(item => item.published !== false)
            .map(item => item.slug);
        if (directory.length === 0 || routeItem.length <= directory.length) {
            continue;
        }
        if (directory.some((item, index) => routeItem[index] !== item)) {
            continue;
        }
        if (found && found.depth === directory.length) {
            ambiguous = true;
            continue;
        }
        if (!found || directory.length > found.depth) {
            found = { slug: pageSlug, param: routeItem.slice(directory.length), depth: directory.length };
            ambiguous = false;
        }
    }
    return found && !ambiguous ? { slug: found.slug, param: found.param } : null;
}

/**
 * whether the resource item of an alias slug may be called with params - it may, if the page it is
 * rendered by (`page_uuid`) allows params itself
 */
function isAliasParamAllowed(slug: Slug): boolean {
    const resource = aliasMap.get(slug) as ResourceIdentifier | undefined;
    if (!resource) {
        return false;
    }
    try {
        const item = core.cache.core.get<SharedTemplate>(resource)?.find(entry => entry.slug === slug);
        if (!item?.page_uuid) {
            return false;
        }
        const page = core.cache.core.get<Page>("page")?.find(entry => entry.uuid === item.page_uuid);
        return Boolean(page?.param_allow);
    } catch (error) {
        return false;
    }
}
