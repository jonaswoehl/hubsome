import type { Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget, options: Record<string, any>, utility: Context) {
    const { session } = utility;
    try {
        const config = await session.getIssuerConfig();
        if (!config) {
            throw "no user config found"
        }
        config.layout.navigation.open = !config.layout.navigation.open;
        await session.setIssuerConfig(config);
    } catch (error) { }
}
