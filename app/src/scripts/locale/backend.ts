import type { UserConfig } from "@src/types/index.js";

import fs from "fs";
import path from "path";

import { getAcceptedLocale } from "./accept-language.js";

/**
 * the language of the backend.
 *
 * the backend is written in english - every text of it is the english term itself, the way the
 * `localize` helper takes it: `{{localize "Settings"}}`. its translations are kept in the dictionary
 * files of `app/src/locales/backend/*.json`, not in the database, which belongs to the website
 * configured in the backend:
 *
 * `{ "Settings": { "de": "Einstellungen" } }`
 *
 * a term without a translation is shown as it is.
 */

/** the language the backend is written in */
export const backendLocaleSource = "en";

/** the languages the backend can be shown in */
export const backendLocaleSupported = ["en", "de"] as const;

export type BackendLocale = (typeof backendLocaleSupported)[number];

/** what a user can choose - `auto` follows the browser */
export type BackendLocalePreference = BackendLocale | "auto";

type BackendDictionary = Record<string, Partial<Record<BackendLocale, string>>>;

const dictionaryDirectory = path.join(import.meta.dirname, "../../locales/backend");

let dictionary: BackendDictionary | null = null;

/** the english term of every translation, e.g. `Mitglied` -> `Member` - see `translate` */
let dictionaryReverse: Map<string, string> | null = null;

/**
 * every dictionary file merged into one
 * 
 * a term defined in several files takes the translations of the last one
 */
export function getBackendDictionary(): BackendDictionary {
    if (dictionary) {
        return dictionary;
    }
    const merged: BackendDictionary = {};
    try {
        for (const file of fs.readdirSync(dictionaryDirectory).filter(item => item.endsWith(".json")).sort()) {
            const content = JSON.parse(fs.readFileSync(path.join(dictionaryDirectory, file), "utf-8")) as BackendDictionary;
            for (const [term, translation] of Object.entries(content)) {
                merged[term] = { ...merged[term], ...translation };
            }
        }
    } catch (error) {
        console.error("[scripts/locale/backend] unable to read the dictionary of the backend", error);
    }
    dictionary = merged;
    dictionaryReverse = new Map();
    for (const [term, translation] of Object.entries(merged)) {
        for (const text of Object.values(translation)) {
            if (text && !dictionaryReverse.has(text)) {
                dictionaryReverse.set(text, term);
            }
        }
    }
    return dictionary;
}

export function isBackendLocale(locale: unknown): locale is BackendLocale {
    return typeof locale === "string" && (backendLocaleSupported as readonly string[]).includes(locale);
}

/**
 * sets the values into the `{name}` style placeholders of a text
 */
function fill(text: string, value?: Record<string, unknown> | null): string {
    if (!value) {
        return text;
    }
    return text.replace(/\{(\w+)\}/g, (match, key: string) => {
        return key in value && value[key] !== undefined && value[key] !== null ? String(value[key]) : match;
    });
}

/**
 * an english term of the backend in a language, with its `{name}` placeholders filled in - for the
 * texts that are not rendered by a template. a listener takes it from its context, in the language of
 * its session: `utility.locale.translate(term, value)`.
 *
 * a value stored in one of the translated languages (e.g. the german name of a continent kept in the
 * database) is found by that translation as well
 *
 * @example translate("Page {name} deleted successfully.", locale, { name })
 */
export function translate(term: string, locale: unknown, value?: Record<string, unknown> | null, translationInline?: Record<string, string> | null): string {
    const target = isBackendLocale(locale) ? locale : backendLocaleSource;
    const dictionaryAll = getBackendDictionary();
    const key = term in dictionaryAll ? term : (dictionaryReverse?.get(term) ?? term);
    const text = target === backendLocaleSource
        ? key
        : translationInline?.[target] || dictionaryAll[key]?.[target] || term;
    return fill(text, value);
}

/**
 * the english names of the resources of hubsome
 * 
 * a custom resource is named by its definition instead
 */
const resourceTerm: Record<string, string> = {
    api: "API",
    article: "Article",
    backup: "Backup",
    business: "Business",
    cart: "Cart",
    collection: "Collection",
    component: "Module",
    cookie: "Cookie",
    country: "Country",
    currency: "Currency",
    email: "Email",
    event: "Event",
    extension: "Extension",
    field: "Field",
    file: "File",
    gender: "Gender",
    global: "Variable",
    guest: "Guest",
    locale: "Translation",
    ai_instance: "AI instance",
    mailbox: "Mailbox",
    member: "Member",
    membership: "Membership",
    navigation: "Navigation",
    order: "Order",
    page: "Page",
    policy: "Access rule",
    post: "Post",
    promotion: "Promotion",
    resource: "Resource",
    role: "Backend role",
    script: "Script",
    section: "Section",
    session: "Session",
    setting: "Settings",
    share: "Share",
    tag: "Tag",
    tax_rate: "Tax rate",
    template: "Template",
    theme: "Theme",
    token: "Token",
    unit: "Unit",
    user: "Backend user",
    payment: "Payment",
    payment_method: "Payment method",
    subscription: "Subscription",
    subscription_plan: "Subscription plan",
    voucher: "Voucher code",
    webhook: "Webhook"
};

/** the name of a resource of hubsome in a language - null for one that is not of hubsome itself */
export function getResourceTerm(resource: string, locale: unknown): string | null {
    const term = resourceTerm[resource];
    return term ? translate(term, locale) : null;
}

/**
 * the language of the backend for a user - the one of their config, else the one of their browser,
 * else the default language english
 */
export function getBackendLocale(config: Partial<UserConfig> | null | undefined, acceptLanguage?: string | null): BackendLocale {
    if (isBackendLocale(config?.locale)) {
        return config.locale;
    }
    return getAcceptedLocale(acceptLanguage, isBackendLocale) ?? backendLocaleSource;
}
