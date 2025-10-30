import type { Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget, options: Record<string, any>, utility: Context) {
    const { session } = utility;
    try {
        const config = await session.getIssuerConfig();
        config.layout.aside.open = !config.layout.aside.open;
        await session.setIssuerConfig(config);
    } catch (error) { }
}
