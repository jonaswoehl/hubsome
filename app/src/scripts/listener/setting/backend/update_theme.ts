import type { Context, ListenerTarget } from "@src/types/index.js";

import { isBackendLocale } from "@src/scripts/locale/backend.js";

type ListenerOptions = {
    property: "color" | "locale";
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
                // auto follows the system, see the color tokens of shared.css
                if (value !== "auto" && value !== "light" && value !== "dark") {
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
        }
        await session.setIssuerConfig(config);
        client.reload();
    } catch (error) {
        throw error;
    }
}
