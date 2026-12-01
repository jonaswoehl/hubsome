import type { APIConfigPermission, APIConfigResource } from "@src/types/index.js";

export type ApiNativeAction = keyof APIConfigPermission;

/** the area a resource belongs to - the groups of the resources on the page of an api key in the backend */
export type ApiNativeGroup = "content" | "shop" | "people" | "configuration" | "administration";

/**
 * a resource of hubsome an api key reaches through `/api/<code>` - see routes/api/native.ts
 */
export interface ApiNativeResource {
    code: string;
    group: ApiNativeGroup;
    /**
     * only an api marked as admin in the backend (`config.access.admin`) reaches it: what it changes are the
     * rights of others (users, roles, policies, api keys) or what runs on and mails from the instance, so a key with
     * access to it holds the whole instance
     */
    admin: boolean;
    /** what the endpoint offers at all - the api key still needs the permission of each */
    action: ApiNativeAction[];
}

const all: ApiNativeAction[] = ["create", "read", "update", "delete"];
const read: ApiNativeAction[] = ["read"];

/**
 * the resources of hubsome the api serves through the generic endpoint. `backup` and the creation of an `order` have
 * endpoints of their own (routes/api/backup.ts, order.ts), custom resources are served by
 * routes/api/resource.ts. never served: what holds secrets or signs someone in (session, token, passkey,
 * two-factor, password, cookie consent of a visitor) and what the setup does
 */
export const apiNativeResource: ApiNativeResource[] = [
    // content
    { code: "page", group: "content", admin: false, action: all },
    { code: "post", group: "content", admin: false, action: all },
    { code: "collection", group: "content", admin: false, action: all },
    { code: "tag", group: "content", admin: false, action: all },
    { code: "navigation", group: "content", admin: false, action: all },
    { code: "section", group: "content", admin: false, action: all },
    { code: "locale", group: "content", admin: false, action: ["read", "update"] },
    { code: "file", group: "content", admin: false, action: read },
    // shop
    { code: "article", group: "shop", admin: false, action: all },
    { code: "order", group: "shop", admin: false, action: read },
    { code: "country", group: "shop", admin: false, action: all },
    { code: "currency", group: "shop", admin: false, action: read },
    { code: "tax_rate", group: "shop", admin: false, action: all },
    { code: "unit", group: "shop", admin: false, action: all },
    { code: "promotion", group: "shop", admin: false, action: all },
    { code: "voucher", group: "shop", admin: false, action: all },
    // holds the keys of the payment providers - whoever changes them redirects the payments
    { code: "payment_method", group: "shop", admin: true, action: all },
    { code: "payment", group: "shop", admin: false, action: read },
    { code: "subscription", group: "shop", admin: false, action: read },
    // people and companies
    { code: "member", group: "people", admin: false, action: all },
    { code: "business", group: "people", admin: false, action: all },
    { code: "gender", group: "people", admin: false, action: read },
    // configuration
    { code: "global", group: "configuration", admin: false, action: all },
    // handlebars, html, css and js of the site - code, so only for a key with admin rights
    { code: "template", group: "configuration", admin: true, action: all },
    { code: "field", group: "configuration", admin: false, action: all },
    { code: "cookie", group: "configuration", admin: false, action: all },
    // administration
    { code: "user", group: "administration", admin: true, action: all },
    { code: "role", group: "administration", admin: true, action: all },
    { code: "component", group: "administration", admin: true, action: read },
    { code: "policy", group: "administration", admin: true, action: all },
    { code: "api", group: "administration", admin: true, action: all },
    { code: "webhook", group: "administration", admin: true, action: all },
    { code: "mailbox", group: "administration", admin: true, action: all },
    // holds the keys of the ai providers - whoever changes them reads what the backend hands the ai
    { code: "ai_instance", group: "administration", admin: true, action: all },
    { code: "script", group: "administration", admin: true, action: all },
    { code: "setting", group: "administration", admin: true, action: ["read", "update"] },
    { code: "theme", group: "administration", admin: true, action: ["read", "update"] }
];

/** 
 * the native resource served under the given code, if any
 */
export function getApiNativeResource(code: string): ApiNativeResource | null {
    return apiNativeResource.find(item => item.code === code) ?? null;
}

/** the codes only an admin key reaches - member tokens never do (see `routeApiOnly`) */
export const apiNativeResourceAdmin = apiNativeResource.filter(item => item.admin).map(item => item.code);

/**
 * the entry of a native resource in the config of a new api key: off, nothing allowed - unlike the resources of
 * the first api keys (article, backup, order, page, post), a key gets them only when they are switched on
 */
export function getApiNativeResourceDefault(): APIConfigResource {
    return {
        active: false,
        filter: {
            query: null
        },
        property: {
            mode: null,
            key: null
        },
        permission: {
            create: false,
            read: false,
            update: false,
            delete: false
        }
    };
}
