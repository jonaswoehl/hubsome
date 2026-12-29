import type {
    ConsentBannerPosition,
    ConsentBannerText,
    Cookie,
    ListenerTarget,
    SettingThemeConsent,
    SettingThemeConsentBanner,
    ThemeConfig
} from "@src/types/index.js";

import fs from "fs";
import path from "path";
import escapeHtml from "escape-html";

import { Engine } from "@src/scripts/core/engine/engine.js";
import { minifyAssetCSS } from "@src/scripts/shared/minify.js";

/**
 * the cookie banner hubsome generates for the website - what it shows and what its buttons save, without the caches:
 * the session and the settings are read by `theme/consent`
 */

/** the name of the frontend listener the buttons of the banner call, see `theme/listener/cookie/consent` */
export const consentListenerName = "@hubsome/cookie/consent";

/**
 * the id of the banner - a link to `#hubsome-consent` or an element with `data-hubsome-consent="open"` opens it again,
 * see `openConsentBanner` of the runtime, which repeats the id
 */
export const consentBannerId = "hubsome-consent";

/** the name of the checkboxes of the cookies - their value is the uuid of the cookie */
export const consentCheckboxName = "hubsome-consent-cookie";

/** what a button of the banner saves, see `theme/listener/cookie/consent` */
export type ConsentMode = "all" | "necessary" | "selection";

/** the types of cookies in the order the banner lists them */
const typeOrder: Cookie["type"][] = ["essential", "functional", "performance", "marketing"];

/**
 * the texts hubsome brings, by language (`app/src/locales/frontend/consent.json`) - they only seed the dictionary of the
 * website (Settings → Languages), where they are changed and translated into every language of the website, see
 * `localizeConsentBannerText`
 */
export type ConsentBannerSeed = Record<string, ConsentBannerText>;

const seedPath = path.join(import.meta.dirname, "../../locales/frontend/consent.json");

let seedCache: ConsentBannerSeed | null = null;

export function getConsentBannerSeed(): ConsentBannerSeed {
    if (!seedCache) {
        seedCache = JSON.parse(fs.readFileSync(seedPath, "utf-8")) as ConsentBannerSeed;
    }
    return seedCache;
}

type ThemeConsentConfig = NonNullable<NonNullable<ThemeConfig["setting"]>["consent"]>;

/**
 * whether the banner is generated - the settings of the theme decide (`SettingThemeConsent.banner`): as the active theme
 * says (only if `setting.consent.banner` of its config.json is true), always or never
 */
export function isConsentBannerActive(
    setting: Pick<SettingThemeConsent, "banner"> | null | undefined,
    themeConfig: ThemeConsentConfig | null | undefined
): boolean {
    switch (setting?.banner) {
        case "on":
            return true;
        case "off":
            return false;
        default:
            return themeConfig?.banner === true;
    }
}

/**
 * translates a term of the website into the language of the visitor - `translationDefault` (by locale) only fills the
 * gaps of the dictionary, see `translateFrontendDefault` of the localize helper
 */
export type ConsentBannerTranslate = (term: string, translationDefault: Record<string, string>) => string;

/**
 * the texts of the banner in the language of the visitor, through the dictionary of the website like `{{localize}}`:
 * the term is the text of hubsome in the default language of the website (english for one hubsome brings none), the
 * texts in its other languages are handed over as translations. a heading or text of the settings is a term of its
 * own, without translations - it is translated in the dictionary
 */
export function localizeConsentBannerText(
    seed: ConsentBannerSeed,
    localeDefault: string,
    translate: ConsentBannerTranslate,
    setting: Pick<SettingThemeConsent, "title" | "description"> | null | undefined
): ConsentBannerText {
    const languageDefault = localeDefault.toLowerCase().split(/[-_]/)[0] ?? "";
    const languageSource = languageDefault in seed ? languageDefault : "en";
    const source = seed[languageSource];
    if (!source) {
        throw "the texts of the cookie banner have no english";
    }
    const languageOther = Object.keys(seed).filter(language => language !== languageSource);
    function localize(pick: (text: ConsentBannerText) => string | undefined): string {
        const term = pick(source!) ?? "";
        const translation: Record<string, string> = {};
        for (const language of languageOther) {
            const value = pick(seed[language]!);
            if (typeof value === "string" && value) {
                translation[language] = value;
            }
        }
        return translate(term, translation);
    }
    return {
        title: setting?.title ? translate(setting.title, {}) : localize(text => text.title),
        description: setting?.description ? translate(setting.description, {}) : localize(text => text.description),
        accept_all: localize(text => text.accept_all),
        necessary_only: localize(text => text.necessary_only),
        save: localize(text => text.save),
        settings: localize(text => text.settings),
        privacy: localize(text => text.privacy),
        required: localize(text => text.required),
        type: {
            essential: localize(text => text.type?.essential),
            functional: localize(text => text.type?.functional),
            performance: localize(text => text.type?.performance),
            marketing: localize(text => text.type?.marketing)
        }
    };
}

/** a text as markup - a line break of a text of the settings is kept */
function toHtml(value: string): string {
    return escapeHtml(value).replace(/\r?\n/g, "<br>");
}

/** a cookie as the banner lists it - `necessary` as `isNecessary` of the cookies has it: it cannot be declined */
export type ConsentBannerCookie = Pick<Cookie, "uuid" | "code" | "name" | "type" | "description_html"> & {
    necessary: boolean;
};

export interface ConsentBannerRenderInput {
    /** the cookies offered, see `getOffered` of the cookies */
    cookie: ConsentBannerCookie[];
    /** the uuids the visitor consents to in effect, see `getConsent` */
    consent: Cookie["uuid"][];
    /** whether the visitor made a choice - the banner is hidden then, until it is opened again */
    submit: boolean;
    text: ConsentBannerText;
    privacy_url: string | null;
    position: ConsentBannerPosition;
    /** whether the basic styles of the banner are written with it */
    styles: boolean;
    /** the attribute that binds a button to the listener, by what it saves - see `{{on}}` */
    binding: Record<ConsentMode, string>;
}

/** without the helpers and partials of the website or the backend - the view needs none, and no theme changes it */
const engine = new Engine();

const viewPath = path.join(import.meta.dirname, "views/consent-banner.hbs");
const stylePath = path.join(import.meta.dirname, "views/consent-banner.css");

let styleCache: string | null = null;

/**
 * the basic styles of the banner, minified - `setting.consent.default_styles: false` of the config.json leaves them out
 */
function getConsentBannerStyle(): string {
    if (styleCache === null) {
        styleCache = minifyAssetCSS(fs.readFileSync(stylePath, "utf-8"), path.basename(stylePath));
    }
    return styleCache;
}

/**
 * the markup of the banner (`views/consent-banner.hbs`) - a dialog with the cookies by type, a checkbox each (a
 * necessary one checked and disabled) and a button for all, for the necessary ones and for the selection
 */
export async function renderConsentBanner(input: ConsentBannerRenderInput): Promise<string> {
    const { text } = input;
    const consent = new Set(input.consent);
    const group = typeOrder
        .map(type => ({
            type,
            label: toHtml(text.type[type]),
            cookie: input.cookie
                .filter(item => item.type === type)
                .map(item => ({ ...item, checked: item.necessary || consent.has(item.uuid) }))
        }))
        .filter(item => item.cookie.length > 0);
    return await engine.renderViewFromFile(viewPath, {
        layout: null,
        cache: true,
        id: consentBannerId,
        checkbox_name: consentCheckboxName,
        position: input.position,
        submit: input.submit,
        privacy_url: input.privacy_url,
        binding: input.binding,
        group,
        text: {
            title: toHtml(text.title),
            description: toHtml(text.description),
            accept_all: toHtml(text.accept_all),
            necessary_only: toHtml(text.necessary_only),
            save: toHtml(text.save),
            settings: toHtml(text.settings),
            privacy: toHtml(text.privacy),
            required: toHtml(text.required)
        },
        style: input.styles ? getConsentBannerStyle() : null
    });
}

/**
 * the uuids a choice of the banner consents to - `all` every cookie offered, `necessary` none (`cookie/consent` adds the
 * necessary ones), `selection` the checked checkboxes (`name="hubsome-consent-cookie"` with the uuid as their value, or
 * a `data-cookie-uuid` attribute - so a theme may bind markup of its own the same way)
 */
export function getChosenCookie(
    mode: ConsentMode,
    target: ListenerTarget[] | null | undefined,
    cookieOffered: Cookie["uuid"][]
): Cookie["uuid"][] {
    switch (mode) {
        case "all":
            return [...cookieOffered];
        case "necessary":
            return [];
        case "selection":
            return (target ?? [])
                .filter(item => item.value === true)
                .map(item => item.attributes["data-cookie-uuid"]
                    ?? (item.attributes.name === consentCheckboxName ? item.attributes.value : null))
                .filter((uuid): uuid is string => typeof uuid === "string" && uuid.length > 0);
        default:
            throw `invalid consent mode ${mode}`;
    }
}

/** whether the cookie banner is generated, see `SettingThemeConsent` */
export const bannerOption: SettingThemeConsentBanner[] = ["theme", "on", "off"];

export function isBanner(value: unknown): value is SettingThemeConsentBanner {
    return bannerOption.includes(value as SettingThemeConsentBanner);
}

/**
 * whether an address may be linked as the privacy policy: one of the website (starting with a single /) or one with
 * http or https - no javascript: or data: address ends up in the href of the banner
 */
export function isPrivacyUrl(value: string): boolean {
    if (/^\/(?!\/)/.test(value)) {
        return true;
    }
    try {
        const url = new URL(value);
        return url.protocol === "https:" || url.protocol === "http:";
    } catch (error) {
        return false;
    }
}
