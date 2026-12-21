import type { HelperScope } from "@types";

export const scope: HelperScope = "backend";

/** the icon of a resource without one of its own, e.g. a custom resource */
const iconDefault = "motion-mode";

/**
 * the icon of every resource of hubsome - the name of a file of the icons of the backend, without its ending. along
 * with the areas of the backend that are no resource but have an entry of their own in the navigation: the dashboard,
 * the groups, the assistant of the ai and the settings
 */
const icon: Record<string, string> = {
    ai: "auto-awesome",
    ai_instance: "auto-awesome",
    api: "api",
    article: "inventory-2",
    backup: "archive",
    business: "groups-2",
    cart: "inventory-2",
    collection: "library-books",
    content: "article",
    cookie: "cookie",
    country: "public",
    currency: "credit-card",
    dashboard: "dashboard",
    field: "variable",
    file: "folder-open",
    global: "link",
    locale: "translate",
    mailbox: "outgoing-mail",
    member: "group",
    membership: "passkey",
    navigation: "map",
    order: "credit-card",
    page: "web",
    payment: "credit-card",
    payment_method: "credit-card",
    policy: "shield",
    post: "article",
    profile: "group",
    promotion: "campaign",
    resource: "motion-mode",
    role: "admin-panel-settings",
    sales: "inventory-2",
    script: "code-blocks",
    setting: "settings",
    share: "link",
    subscription: "update",
    tag: "tag",
    tax_rate: "calculate",
    template: "code-blocks",
    unit: "straighten",
    user: "how-to-reg",
    voucher: "campaign",
    webhook: "webhook"
};

/**
 * the icon a resource is shown with wherever the backend shows one for it: its list, the settings, the navigation
 * and the main search - so a resource has the same icon everywhere
 */
export function getResourceIcon(resource: unknown): string {
    return typeof resource === "string" && Object.hasOwn(icon, resource) ? icon[resource] as string : iconDefault;
}

/**
 * usage: {{{svg (concat "icons/" (resourceIcon "page") ".svg")}}} or as the parameter of a partial,
 * {{> nav/link icon=(resourceIcon "file")}}
 */
export default function (resource: unknown): string {
    return getResourceIcon(resource);
}
