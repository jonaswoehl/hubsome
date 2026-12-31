import type {
    EventRaw,
    Resource,
    ResourceIdentifier,
    WebhookEventCatalogItem
} from "@src/types/index.js";

import { getResourceTerm } from "@src/scripts/locale/backend.js";
// the cache directly rather than through the core module - this is imported by the hook that records
// the events, which the core module itself loads
import { get } from "@src/scripts/core/cache/core.js";

/**
 * the events a webhook can subscribe to.
 *
 * every event hubsome records (see hook/event) can be sent to a webhook - this catalog is what the
 * backend offers to choose from. an event is named by a key of its resource and what happened, e.g.
 * `page.update` or `project.media.create`. a subscription may end in a wildcard: `page.*` takes every
 * event of the pages, `*` every event. events an extension records under a type of its own (e.g.
 * `{customResource}.{customAction}`) are not listed, but are sent to a webhook that subscribed to their key or a wildcard
 */

const actionCrud = ["create", "update", "delete"];
const actionMedia = ["media.create", "media.delete"];
const actionShare = ["share.create", "share.update", "share.delete"];
/** the times an item goes online and offline on its own - of the resources with `published`, see hook/publication */
const actionPublication = "publication.schedule";

/** the core resources and what is recorded for them - see the `withEvent` hooks */
const catalogCore: [ResourceIdentifier, string[]][] = [
    ["page", [...actionCrud, ...actionMedia, ...actionShare, actionPublication]],
    ["post", [...actionCrud, ...actionMedia, ...actionShare, actionPublication]],
    ["article", [...actionCrud, ...actionMedia, "stock", "sold_out", actionPublication]],
    ["collection", actionCrud],
    ["navigation", actionCrud],
    ["tag", actionCrud],
    ["field", actionCrud],
    ["template", actionCrud],
    ["section", actionCrud],
    ["global", actionCrud],
    ["script", actionCrud],
    ["member", [...actionCrud, "signin", "signup", ...actionMedia]],
    ["user", [...actionCrud, "signin"]],
    ["role", actionCrud],
    ["policy", actionCrud],
    ["business", actionCrud],
    ["order", ["create", "update", "cancel", "oversold", "invoice.create", "invoice.cancel"]],
    ["payment", ["create"]],
    ["payment_method", actionCrud],
    ["promotion", actionCrud],
    ["voucher", [...actionCrud, "redeem"]],
    ["subscription", actionCrud],
    ["tax_rate", actionCrud],
    ["country", actionCrud],
    ["currency", actionCrud],
    ["unit", actionCrud],
    ["cookie", actionCrud],
    ["mailbox", actionCrud],
    ["ai_instance", [...actionCrud, "request"]],
    ["resource", actionCrud],
    ["api", [...actionCrud, "token.create", "token.delete"]],
    ["webhook", actionCrud],
    ["backup", ["create", "delete", "restore"]],
    ["setting", ["update"]],
    ["theme", ["update"]]
];

/** what the custom resources record - see hook/shared, file/media and share */
const actionCustomResource = [...actionCrud, ...actionMedia, ...actionShare];

/** the templates whose items carry `published` - the template `member` has none */
const templatePublication: Resource["template"][] = ["shared"];

/** the english names of the actions - translated by the view */
const actionLabel: Record<string, string> = {
    "create": "Created",
    "update": "Updated",
    "delete": "Deleted",
    "media.create": "Media added",
    "media.delete": "Media removed",
    "share.create": "Share created",
    "share.update": "Share updated",
    "share.delete": "Share deleted",
    "signin": "Signed in",
    "signup": "Signed up",
    "token.create": "Token created",
    "token.delete": "Token revoked",
    "request": "Request",
    "stock": "Stock changed",
    "sold_out": "Sold out",
    "cancel": "Cancelled",
    "oversold": "Oversold",
    "invoice.create": "Invoice created",
    "invoice.cancel": "Invoice cancelled",
    "redeem": "Redeemed",
    "restore": "Restored",
    "publication.schedule": "Publication scheduled"
};

/** names of the resources `getResourceTerm` does not know */
const resourceLabelFallback: Record<string, string> = {
    setting: "Settings",
    theme: "Theme",
    section: "Section",
    global: "Variable",
    mailbox: "Mailbox",
    resource: "Resource"
};

/** the key of an event, e.g. `page.update` or `project.media.create` */
export function getEventKey(event: Pick<EventRaw, "resource" | "event">): string {
    return `${event.resource}.${event.event.replaceAll("/", ".")}`;
}

/** the key of a subscription: `*`, a key, or a key that ends in `.*` */
export const subscriptionPattern = /^(\*|[a-z0-9_-]+(\.[a-z0-9_-]+)*(\.\*)?)$/i;

/** whether a webhook that subscribed to these keys is sent an event of this key */
export function isSubscribed(subscription: string[], eventKey: string): boolean {
    return subscription.some(function (item) {
        if (item === "*" || item === eventKey) {
            return true;
        }
        return item.endsWith(".*") && eventKey.startsWith(item.slice(0, -1));
    });
}

/** the english name of a resource - the view translates it like every other term */
function getResourceLabel(resource: ResourceIdentifier, definition?: Resource): string {
    return definition?.name ?? getResourceTerm(resource, "en") ?? resourceLabelFallback[resource] ?? resource;
}

function toCatalogItem(resource: ResourceIdentifier, action: string[], definition?: Resource): WebhookEventCatalogItem {
    return {
        resource,
        label: getResourceLabel(resource, definition),
        event: action.map(function (item) {
            return {
                key: `${resource}.${item}`,
                action: item,
                label: actionLabel[item] ?? item
            };
        })
    };
}

/** the catalog: the core resources, then the custom resources */
export function getEventCatalog(): WebhookEventCatalogItem[] {
    const catalog = catalogCore.map(([resource, action]) => toCatalogItem(resource, action));
    for (const definition of get<Resource>("resource") ?? []) {
        if (catalog.some(item => item.resource === definition.code)) {
            continue;
        }
        const action = templatePublication.includes(definition.template) ? [...actionCustomResource, actionPublication] : actionCustomResource;
        catalog.push(toCatalogItem(definition.code, action, definition));
    }
    return catalog;
}

/** every key of the catalog - e.g. to tell the keys of the catalog from the ones entered by hand */
export function getEventCatalogKeys(): string[] {
    return getEventCatalog().flatMap(item => item.event.map(event => event.key));
}
