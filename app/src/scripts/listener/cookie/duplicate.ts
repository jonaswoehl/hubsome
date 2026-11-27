import type { Context, Cookie, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

type ListenerOptions = {
    uuid: ResourceUUID;
};

/** the length of the column name, see database/cookie/setup */
const nameLength = 50;

/**
 * duplicates a cookie, e.g. from the resource list: the id is unique, so the copy gets it with the addition "-copy"
 * ("-copy-2", …) and the name with the addition "(Copy)" - along with the type, the description, the business and
 * whether it is necessary. the copy is inactive, so it does not show up in the consent of the website unnoticed
 */
export default async function (target: unknown, options: ListenerOptions, utility: Context) {
    const { client, session, hook, locale } = utility;
    client.execute("toggleLoadingOverlay", true);
    try {
        const cookie = core.cache.core.getResourceByKey<Cookie>("cookie", "uuid", options.uuid);
        if (!cookie) {
            throw `cookie with uuid ${options.uuid} not found`;
        }
        const { uuid: issuer } = session.getIssuer();
        let code: string | null = null;
        for (let index = 1; index < 1000 && !code; index++) {
            const codeCopy = index === 1 ? `${cookie.code}-copy` : `${cookie.code}-copy-${index}`;
            if (core.cache.core.findResourceByKey("cookie", "code", codeCopy) === null) {
                code = codeCopy;
            }
        }
        if (!code) {
            throw `no free id for a copy of ${cookie.code}`;
        }
        const name = locale.translate("{title} (Copy)", { title: cookie.name }).slice(0, nameLength);
        await hook["cookie/create"]({
            code,
            name,
            type: cookie.type,
            description: cookie.description,
            business_uuid: cookie.business_uuid,
            necessary: cookie.necessary,
            active: false,
            created_by: issuer
        });
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-success",
            locale.translate("Cookie {code} duplicated as {copy}.", { code: cookie.code, copy: code })
        );
        await client.refresh();
    } catch (error) {
        client.execute("toggleLoadingOverlay", false);
        client.execute(
            "displayStatusOverlay",
            "#overlay-status-error",
            locale.translate("Error while duplicating the cookie: {error}", { error })
        );
        throw error;
    }
}
