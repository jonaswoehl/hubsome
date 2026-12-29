import type { ClientUUID, Cookie, ListenerServerData, SessionId, Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { create } from "@src/scripts/shared/uuid.js";
import { bindListener } from "@src/scripts/session/client-page.js";
import { addSessionListener } from "@src/scripts/socket/connection.js";
import { getOffered, isNecessary } from "@src/scripts/database/cookie/shared.js";
import { translateFrontendDefault } from "@src/scripts/helper/localize.js";
import { getDefault } from "@src/scripts/locale/request.js";
import { getSessionLocale } from "@src/scripts/locale/session.js";
import {
    consentBannerId,
    consentCheckboxName,
    consentListenerName,
    getConsentBannerSeed,
    isConsentBannerActive,
    localizeConsentBannerText,
    renderConsentBanner,
    type ConsentMode
} from "@src/scripts/theme/consent-banner.js";

/**
 * the cookie banner hubsome generates for the website: the cookies offered (Settings → Cookies) by type, a checkbox
 * each, and the buttons that save the choice with the frontend listener `@hubsome/cookie/consent` - so the scripts that
 * need consent (Settings → Scripts) work without a banner of the theme. written at the end of `inject.footer` while the
 * settings of the theme or its config.json say so (see `isConsentBannerActive`), its markup is `consent-banner`
 */

/**
 * binds a button of the banner to the listener for a session - as `{{on "click" "@hubsome/cookie/consent"}}` does in a
 * view. the selection reads the checkboxes of the banner, the other buttons need none
 */
function bindConsentListener(sessionId: SessionId, mode: ConsentMode, clientUuid?: ClientUUID | null): string {
    const uuid = create();
    const listenerServerData: ListenerServerData = {
        uuid,
        name: consentListenerName,
        alias: null,
        event: "click",
        target: mode === "selection" ? `#${consentBannerId} input[name="${consentCheckboxName}"]` : null,
        target_scope: mode === "selection" ? "document" : null,
        timeout: null,
        interval: null,
        for: null,
        of: null,
        type: null,
        once: null,
        data: { mode }
    };
    if (clientUuid) {
        bindListener(clientUuid, listenerServerData);
    } else {
        addSessionListener(sessionId, "frontend", listenerServerData);
    }
    return `data-listener-uuid="${uuid}"`;
}

/**
 * the banner for a session of the website - empty while the settings and the theme generate none, the visitor has no
 * session yet or no cookie is offered
 */
export async function getConsentBanner(sessionId: SessionId | null | undefined, clientUuid?: ClientUUID | null): Promise<string> {
    try {
        if (!sessionId) {
            return "";
        }
        const setting = core.cache.core.get<Setting>("setting")?.theme?.consent;
        const themeConfig = core.cache.theme.get("data")?.config?.setting?.consent;
        if (!isConsentBannerActive(setting, themeConfig)) {
            return "";
        }
        const cookie = getOffered(core.cache.core.get<Cookie>("cookie"));
        if (cookie.length === 0) {
            return "";
        }
        const sessionCache = core.cache.session.get(sessionId, "frontend");
        if (!sessionCache) {
            return "";
        }
        const cookieConsent = sessionCache.session?.cookie_consent ?? {};
        const locale = getSessionLocale(sessionId, "frontend");
        return await renderConsentBanner({
            cookie: cookie.map(item => ({
                uuid: item.uuid,
                code: item.code,
                name: item.name,
                type: item.type,
                description_html: item.description_html ?? null,
                necessary: isNecessary(item)
            })),
            // as the context of the page holds it: what the visitor chose of the cookies offered, and the necessary ones
            consent: cookieConsent.consent ?? [],
            submit: Boolean(cookieConsent.submit),
            // through the dictionary of the website, like {{localize}} - the texts of hubsome only seed it
            text: localizeConsentBannerText(
                getConsentBannerSeed(),
                getDefault(),
                (term, translationDefault) => translateFrontendDefault(term, locale, translationDefault),
                setting
            ),
            privacy_url: setting?.privacy_url ?? null,
            position: themeConfig?.position === "center" ? "center" : "bottom",
            styles: themeConfig?.default_styles !== false,
            binding: {
                all: bindConsentListener(sessionId, "all", clientUuid),
                necessary: bindConsentListener(sessionId, "necessary", clientUuid),
                selection: bindConsentListener(sessionId, "selection", clientUuid)
            }
        });
    } catch (error) {
        console.error("unable to generate the cookie banner", error);
        return "";
    }
}
