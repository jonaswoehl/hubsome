import type { Context, ListenerTarget, Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";

import { readText, runSetupStep } from "./shared.js";

/**
 * the name of the site and the address it is reached at - the protocol is chosen, the input holds the address without
 * it. a pasted one with a protocol or a trailing slash is taken all the same
 */
export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { hook, getValueFromTarget, locale } = utility;
    await runSetupStep("link", utility, async () => {
        const name = readText(getValueFromTarget("name", target, "string"));
        const protocol = target.find(item => item.attributes.name === "protocol")?.value === "http" ? "http" : "https";
        const host = readText(getValueFromTarget("url", target, "string"))
            ?.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "")
            .replace(/\/+$/, "");
        if (!name) {
            throw locale.translate("Enter the name of your site.");
        }
        if (!host || /\s/.test(host)) {
            throw locale.translate("Enter the address of your site, e.g. example.com.");
        }
        // the namespace of the backend stays as it is - only the root changes
        const { link } = core.cache.core.get<Setting>("setting").core;
        // before the update of the link, which loads the settings into the cache anew
        await database.setting.core.status.updateSetupConfirmed("link", true);
        await hook["setting/core/update-link"]({
            ...link,
            root: { ...link.root, name, url: `${protocol}://${host}` }
        });
    }, (error) => typeof error === "string" ? error : null);
}
