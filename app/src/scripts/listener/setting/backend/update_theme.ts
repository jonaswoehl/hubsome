import type { Context, ListenerTarget } from "@src/types/index.js";

import { isBackendLocale } from "@src/scripts/locale/backend.js";

type ListenerOptions = {
    property: "color" | "background" | "locale";
}

export default async function (target: ListenerTarget[], options: ListenerOptions, utility: Context) {
    try {
        const { client, session, getValueFromTarget } = utility;
        const { property } = options;
        const config = await session.getIssuerConfig();
        if (!config) {
            throw "no user config found"
        }
        switch (property) {
            case "color": {
                const value = getValueFromTarget<string>("theme", target, "string");
                if (!["auto", "light", "dark", "grey"].includes(value)) {
                    throw `invalid theme option ${value}`;
                }
                config.theme.color = value;
                break;
            }
            case "locale": {
                // the language of the backend - see scripts/locale/backend.ts
                const value = getValueFromTarget<string>("locale", target, "string");
                if (value !== "auto" && !isBackendLocale(value)) {
                    throw `invalid locale ${value}`;
                }
                config.locale = value;
                break;
            }
            case "background": {
                const value = getValueFromTarget<string>("background", target, "string");
                if (!["blank", "frost", "circles"].includes(value)) {
                    throw `invalid theme option ${value}`;
                }
                config.theme.background = value;
                break;
            }
        }
        await session.setIssuerConfig(config);
        client.reload();
    } catch (error) {
        throw error;
    }
}
