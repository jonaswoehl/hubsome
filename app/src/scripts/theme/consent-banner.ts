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

/**
 * the cookie banner hubsome generates for the website - what it shows and what its buttons save, without the caches:
 * the session and the settings are read by `theme/consent`
 */

/** the name of the frontend listener the buttons of the banner call, see `theme/listener/cookie/consent` */
export const consentListenerName = "@hubsome/cookie/consent";

/** the id of the banner - a link to `#hubsome-consent` or an element with `data-hubsome-consent="open"` opens it again */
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

/**
 * the markup of the banner - a dialog with the cookies by type, a checkbox each (a necessary one checked and disabled)
 * and a button for all, for the necessary ones and for the selection
 */
export function renderConsentBanner(input: ConsentBannerRenderInput): string {
    const { text, binding } = input;
    const consent = new Set(input.consent);
    const group: string[] = [];
    for (const type of typeOrder) {
        const cookieOfType = input.cookie.filter(item => item.type === type);
        if (cookieOfType.length === 0) {
            continue;
        }
        const item = cookieOfType.map(function (cookieItem) {
            const necessary = cookieItem.necessary;
            const checked = necessary || consent.has(cookieItem.uuid);
            const id = `${consentBannerId}-${escapeHtml(cookieItem.uuid)}`;
            return [
                `<li class="hubsome-consent__cookie" data-cookie-code="${escapeHtml(cookieItem.code)}">`,
                `<input type="checkbox" role="switch" class="hubsome-consent__toggle" id="${id}" name="${consentCheckboxName}" value="${escapeHtml(cookieItem.uuid)}"${checked ? " checked" : ""}${necessary ? " disabled" : ""}>`,
                `<label for="${id}"><span class="hubsome-consent__name">${escapeHtml(cookieItem.name)}</span>`,
                necessary ? ` <span class="hubsome-consent__required">${toHtml(text.required)}</span>` : "",
                `</label>`,
                // the html of the editor, as written in the backend
                cookieItem.description_html ? `<div class="hubsome-consent__cookie-description">${cookieItem.description_html}</div>` : "",
                `</li>`
            ].join("");
        });
        group.push(
            `<fieldset class="hubsome-consent__group" data-cookie-type="${type}"><legend>${toHtml(text.type[type])}</legend><ul>${item.join("")}</ul></fieldset>`
        );
    }
    const privacy = input.privacy_url
        ? ` <a class="hubsome-consent__privacy" href="${escapeHtml(input.privacy_url)}">${toHtml(text.privacy)}</a>`
        : "";
    const html = [
        `<div id="${consentBannerId}" class="hubsome-consent hubsome-consent--${input.position}" data-core-type="consent" role="dialog" aria-labelledby="${consentBannerId}-title" aria-describedby="${consentBannerId}-description"${input.submit ? " hidden" : ""}>`,
        `<div class="hubsome-consent__box">`,
        `<p class="hubsome-consent__title" id="${consentBannerId}-title">${toHtml(text.title)}</p>`,
        `<p class="hubsome-consent__description" id="${consentBannerId}-description">${toHtml(text.description)}${privacy}</p>`,
        group.length > 0
            ? `<details class="hubsome-consent__details"${input.submit ? " open" : ""}><summary>${toHtml(text.settings)}</summary>${group.join("")}</details>`
            : "",
        `<div class="hubsome-consent__action">`,
        `<button type="button" class="hubsome-consent__button hubsome-consent__button--necessary" data-consent-mode="necessary" ${binding.necessary}>${toHtml(text.necessary_only)}</button>`,
        group.length > 0
            ? `<button type="button" class="hubsome-consent__button hubsome-consent__button--selection" data-consent-mode="selection" ${binding.selection}>${toHtml(text.save)}</button>`
            : "",
        `<button type="button" class="hubsome-consent__button hubsome-consent__button--all" data-consent-mode="all" ${binding.all}>${toHtml(text.accept_all)}</button>`,
        `</div>`,
        `</div>`,
        `</div>`,
        // opens the banner again from a link to #hubsome-consent or an element with data-hubsome-consent="open" - once
        // per page, also when the footer is written again by a refresh
        `<script data-core-type="consent">(function(){if(window.__hubsomeConsent)return;window.__hubsomeConsent=true;document.addEventListener("click",function(event){var trigger=event.target&&event.target.closest?event.target.closest('a[href="#${consentBannerId}"],[data-hubsome-consent="open"]'):null;if(!trigger)return;var banner=document.getElementById("${consentBannerId}");if(!banner)return;event.preventDefault();banner.hidden=false;var details=banner.querySelector("details");if(details)details.open=true;});})();</script>`
    ];
    if (input.styles) {
        html.push(`<style data-core-type="consent">${consentBannerStyle}</style>`);
    }
    return html.join("");
}

/**
 * the basic styles of the banner - low specificity (`:where`) and custom properties, so any rule of the theme overrides
 * them. `setting.consent.default_styles: false` of the config.json leaves them out
 */
export const consentBannerStyle = [
    `:where(.hubsome-consent){--hubsome-consent-background:#fff;--hubsome-consent-color:#1a1a1a;--hubsome-consent-muted:#5c5c5c;--hubsome-consent-accent:#1a1a1a;--hubsome-consent-accent-color:#fff;--hubsome-consent-border:#e2e2e2;--hubsome-consent-radius:12px;--hubsome-consent-toggle-on:#2f9e5b;--hubsome-consent-toggle-off:#c4c4c4;--hubsome-consent-toggle-knob:#fff;position:fixed;z-index:2147483000;inset:auto 0 0 0;display:flex;justify-content:center;padding:16px;font:inherit;font-size:15px;line-height:1.5;color:var(--hubsome-consent-color);pointer-events:none}`,
    `:where(.hubsome-consent[hidden]){display:none}`,
    `:where(.hubsome-consent--center){inset:0;align-items:center;background:rgb(0 0 0 / .4);pointer-events:auto}`,
    `:where(.hubsome-consent__box){pointer-events:auto;box-sizing:border-box;width:100%;max-width:720px;max-height:calc(100vh - 32px);overflow:auto;padding:20px 24px;background:var(--hubsome-consent-background);border:1px solid var(--hubsome-consent-border);border-radius:var(--hubsome-consent-radius);box-shadow:0 10px 40px rgb(0 0 0 / .18)}`,
    `:where(.hubsome-consent__title){margin:0 0 6px;font-size:1.1em;font-weight:600}`,
    `:where(.hubsome-consent__description){margin:0 0 12px;color:var(--hubsome-consent-muted)}`,
    `:where(.hubsome-consent__privacy){color:inherit;text-decoration:underline}`,
    `:where(.hubsome-consent__details){margin:0 0 12px}`,
    `:where(.hubsome-consent__details summary){cursor:pointer;font-weight:600}`,
    `:where(.hubsome-consent__group){margin:12px 0 0;padding:0;border:0}`,
    `:where(.hubsome-consent__group legend){padding:0;font-weight:600}`,
    `:where(.hubsome-consent__group ul){margin:4px 0 0;padding:0;list-style:none}`,
    `:where(.hubsome-consent__cookie){display:grid;grid-template-columns:1fr auto;align-items:center;column-gap:16px;padding:8px 0;border-top:1px solid var(--hubsome-consent-border)}`,
    `:where(.hubsome-consent__cookie > label){grid-column:1;grid-row:1;cursor:pointer}`,
    // the toggle is no :where - a theme that resets or hides its checkboxes (appearance, opacity, size) would hide it
    `.hubsome-consent input.hubsome-consent__toggle{grid-column:2;grid-row:1;-webkit-appearance:none;appearance:none;display:inline-block;position:relative;box-sizing:border-box;flex:none;width:44px;height:24px;min-width:0;max-width:none;margin:0;padding:0;border:0;border-radius:999px;background:var(--hubsome-consent-toggle-off);opacity:1;visibility:visible;clip:auto;clip-path:none;pointer-events:auto;cursor:pointer;transition:background-color .2s}`,
    `.hubsome-consent input.hubsome-consent__toggle::before{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:var(--hubsome-consent-toggle-knob);box-shadow:0 1px 3px rgb(0 0 0 / .3);transition:transform .2s}`,
    `.hubsome-consent input.hubsome-consent__toggle::after{content:none}`,
    `.hubsome-consent input.hubsome-consent__toggle:checked{background:var(--hubsome-consent-toggle-on)}`,
    `.hubsome-consent input.hubsome-consent__toggle:checked::before{transform:translateX(20px)}`,
    `.hubsome-consent input.hubsome-consent__toggle:disabled{opacity:.5;cursor:not-allowed}`,
    `.hubsome-consent input.hubsome-consent__toggle:focus-visible{outline:2px solid var(--hubsome-consent-toggle-on);outline-offset:2px}`,
    `@media (prefers-reduced-motion:reduce){.hubsome-consent input.hubsome-consent__toggle,.hubsome-consent input.hubsome-consent__toggle::before{transition:none}}`,
    `:where(.hubsome-consent__required){font-size:.85em;color:var(--hubsome-consent-muted)}`,
    `:where(.hubsome-consent__cookie-description){grid-column:1 / -1;margin-top:2px;font-size:.9em;color:var(--hubsome-consent-muted)}`,
    `:where(.hubsome-consent__cookie-description) :where(p){margin:0}`,
    `:where(.hubsome-consent__action){display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px}`,
    `:where(.hubsome-consent__button){font:inherit;cursor:pointer;padding:8px 16px;border-radius:calc(var(--hubsome-consent-radius) / 2);border:1px solid var(--hubsome-consent-accent);background:transparent;color:var(--hubsome-consent-color)}`,
    `:where(.hubsome-consent__button--all){background:var(--hubsome-consent-accent);color:var(--hubsome-consent-accent-color)}`,
    `:where(.hubsome-consent__button[disabled]){opacity:.6;cursor:progress}`,
    `@media (prefers-color-scheme:dark){:where(.hubsome-consent){--hubsome-consent-background:#1f1f1f;--hubsome-consent-color:#f2f2f2;--hubsome-consent-muted:#b5b5b5;--hubsome-consent-accent:#f2f2f2;--hubsome-consent-accent-color:#1a1a1a;--hubsome-consent-border:#3a3a3a;--hubsome-consent-toggle-off:#555}}`
].join("");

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

/** a text of the settings as it is stored: trimmed, null when empty - anything else than a text is none */
export function toText(value: unknown): string | null {
    if (typeof value !== "string") {
        return null;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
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
