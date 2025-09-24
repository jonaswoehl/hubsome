/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    try {
        const { client, session } = utility;
        const { property } = options;
        /** @type {import("@hubsome/types").UserConfig} */
        const config = await session.getIssuerConfig();
        switch (property) {
            case "color": {
                const { value } = target.find(function(item) {
                    return item.attributes.name === "theme"
                })
                if (!["auto", "light", "dark", "grey"].includes(value)) {
                    throw `invalid theme option ${value}`;
                }
                config.theme.color = value;
                break;
            }
            case "background": {
                const { value } = target.find(function(item) {
                    return item.attributes.name === "background"
                })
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
