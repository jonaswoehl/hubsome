import type { Resource, SearchEntry, SearchSourceContext, Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { getResourceTerm } from "@src/scripts/locale/backend.js";
import { getResourceIcon } from "@src/scripts/helper/resource-icon.js";
import { isSearchEntryMatch } from "./entry.js";

/**
 * the pages of the backend for its main search - the entries of the navigation and of the overview of the settings,
 * so a user finds e.g. the tax rates by typing "tax". keep it in line with the navigation
 * (views/layouts/default.hbs) and the overview of the settings (views/site/setting/index.hbs)
 *
 * every text is the english term of the dictionary of the backend: the entry shows it in the language of the user
 * and is found by both. which page a user may open is checked by its address, see ./source.js
 */

/** the group the pages are listed under */
export const backendPageGroup = "menu";

type BackendPage = {
    /** the address below the namespace of the backend */
    path: string;
    /** an english term - or a resource of hubsome, named by its terminology */
    label: string | { resource: string };
    description?: string;
    /** the section of the navigation or the settings it is in */
    section: string;
    icon: string;
};

const page: BackendPage[] = [
    { path: "", label: "Dashboard", section: "Navigation", icon: getResourceIcon("dashboard") },
    { path: "page", label: "Pages", section: "Contents", icon: getResourceIcon("page") },
    { path: "post", label: "Posts", section: "Contents", icon: getResourceIcon("post") },
    { path: "business", label: { resource: "business" }, section: "Profiles", icon: getResourceIcon("business") },
    { path: "member", label: { resource: "member" }, section: "Profiles", icon: getResourceIcon("member") },
    { path: "user", label: { resource: "user" }, section: "Profiles", icon: getResourceIcon("user") },
    { path: "article", label: { resource: "article" }, section: "Catalog", icon: getResourceIcon("article") },
    { path: "cart", label: "Cart", section: "Catalog", icon: getResourceIcon("cart") },
    { path: "order", label: "Order", section: "Catalog", icon: getResourceIcon("order") },
    { path: "promotion", label: "Promotions", section: "Catalog", icon: getResourceIcon("promotion") },
    { path: "voucher", label: "Vouchers", section: "Catalog", icon: getResourceIcon("voucher") },
    { path: "subscription", label: "Subscriptions", section: "Catalog", icon: getResourceIcon("subscription") },
    { path: "file?path=/", label: "Files", section: "Navigation", icon: getResourceIcon("file") },
    { path: "ai", label: "AI assistant", section: "Navigation", icon: getResourceIcon("ai") },
    { path: "me", label: "Profile", section: "Navigation", icon: getResourceIcon("user") },
    { path: "setting", label: "Settings", section: "Navigation", icon: getResourceIcon("setting") },
    // the overview of the settings
    { path: "navigation", label: "Navigation", description: "Manage navigations and their items", section: "Contents", icon: getResourceIcon("navigation") },
    { path: "collection", label: "Collection", description: "Manage the routes of pages", section: "Contents", icon: getResourceIcon("collection") },
    { path: "country", label: "Countries", description: "Manage countries", section: "Contents", icon: getResourceIcon("country") },
    { path: "locale", label: "Translations", description: "Manage translations", section: "Contents", icon: getResourceIcon("locale") },
    { path: "cookie", label: "Cookies", description: "Manage cookies", section: "Contents", icon: getResourceIcon("cookie") },
    { path: "script", label: "Scripts", description: "Manage script tags", section: "Contents", icon: getResourceIcon("script") },
    { path: "api", label: "API", description: "Manage external interfaces", section: "Contents", icon: getResourceIcon("api") },
    { path: "share", label: "Share links", description: "Manage the public links to items", section: "Contents", icon: getResourceIcon("share") },
    { path: "webhook", label: "Webhooks", description: "Notify external services of events", section: "Contents", icon: getResourceIcon("webhook") },
    { path: "payment_method", label: "Payment method", description: "Manage payment methods", section: "Payments", icon: getResourceIcon("payment_method") },
    { path: "unit", label: "Units", description: "Manage units", section: "Payments", icon: getResourceIcon("unit") },
    { path: "currency", label: "Currencies", description: "Manage currencies", section: "Payments", icon: getResourceIcon("currency") },
    { path: "tax_rate", label: "Tax rate", description: "Manage tax rates", section: "Payments", icon: getResourceIcon("tax_rate") },
    { path: "resource", label: "Resources", description: "Manage custom resources", section: "Customization", icon: getResourceIcon("resource") },
    { path: "field", label: "Fields", description: "Manage custom properties of resources", section: "Customization", icon: getResourceIcon("field") },
    { path: "global", label: "Variables", description: "Manage custom properties of resources", section: "Customization", icon: getResourceIcon("global") },
    { path: "template", label: "Templates", description: "Manage templates", section: "Customization", icon: getResourceIcon("template") },
    { path: "tag", label: "Tags", description: "Manage tags", section: "Categorization", icon: getResourceIcon("tag") },
    { path: "membership", label: { resource: "membership" }, description: "Manage access permissions for {resource}", section: "Categorization", icon: getResourceIcon("membership") },
    { path: "role", label: { resource: "role" }, description: "Define access permissions for the backend", section: "Categorization", icon: getResourceIcon("role") },
    { path: "policy", label: { resource: "policy" }, description: "Define access rules", section: "Categorization", icon: getResourceIcon("policy") },
    { path: "member-access", label: "Member access", description: "Define what members may read and write of the resources", section: "Categorization", icon: "how-to-reg" },
    { path: "setting/theme", label: "Theme", description: "Adjust the theme settings of the website", section: "Settings", icon: "palette" },
    { path: "mailbox", label: "Mailboxes", description: "Manage email accounts", section: "Settings", icon: getResourceIcon("mailbox") },
    { path: "ai_instance", label: "AI instances", description: "Connect language models for the backend and extensions", section: "Settings", icon: getResourceIcon("ai_instance") },
    { path: "backup", label: "Data backup", description: "Import and export platform data", section: "Settings", icon: getResourceIcon("backup") },
    { path: "setting/core", label: "System", description: "Adjust the basic app settings", section: "Settings", icon: "manage-search" },
    { path: "setting/system", label: "System information", description: "General information about the system", section: "Settings", icon: "dns" }
];

/** the section of the navigation a custom resource is shown in, by its group */
const sectionOfComponentType: Record<string, string> = {
    content: "Contents",
    profile: "Profiles",
    sales: "Catalog"
};

/** the english term of a label - the terminology of a resource is english in the dictionary as well */
function getLabelTerm(label: BackendPage["label"]): string {
    return typeof label === "string" ? label : (getResourceTerm(label.resource, "en") ?? label.resource);
}

/**
 * the pages of the backend matching the query - including the custom resources the navigation lists, in the language
 * of the session
 */
export function getBackendPageEntry(query: string, context: SearchSourceContext): SearchEntry[] {
    const namespace = core.cache.core.get<Setting>("setting")?.core?.link?.backend?.namespace;
    if (!namespace) {
        return [];
    }
    const { translate } = context;
    const label = translate("Menu");
    const entry: SearchEntry[] = page.map(function (item) {
        const term = getLabelTerm(item.label);
        const title = typeof item.label === "string" ? translate(item.label) : (getResourceTerm(item.label.resource, context.locale) ?? term);
        const keyword = [term, item.section, item.path.replace(/[/_?=-]+/g, " ").trim()];
        if (item.description) {
            keyword.push(item.description.replace("{resource}", getLabelTerm({ resource: "member" })));
        }
        return {
            group: backendPageGroup,
            group_label: label,
            title,
            description: translate(item.description ?? item.section, { resource: getResourceTerm("member", context.locale) }),
            keyword,
            url: `/${namespace}/${item.path}`,
            icon: item.icon
        };
    });
    // the custom resources the navigation lists (see views/layouts/default.hbs)
    for (const resource of core.cache.core.get<Resource>("resource") ?? []) {
        if (!resource.code || !resource.name || resource.backend_component_hidden === true) {
            continue;
        }
        if (!["shared", "member"].includes(String(resource.template))) {
            continue;
        }
        const section = sectionOfComponentType[resource.backend_component_type ?? ""] ?? "Navigation";
        entry.push({
            group: backendPageGroup,
            group_label: label,
            title: resource.name,
            description: translate(section),
            keyword: [resource.code, section],
            url: `/${namespace}/${resource.code}`,
            icon: getResourceIcon(resource.code)
        });
    }
    return entry.filter(item => isSearchEntryMatch(item, query));
}
