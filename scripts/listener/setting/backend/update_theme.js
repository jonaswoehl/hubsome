

export default async function (target, options, utility) {
    try {
        const { client, session } = utility;
        const { value } = target.find(function(item) {
            return item.attributes.name === "theme"
        })
        if (!["auto", "light", "dark", "grey"].includes(value)) {
            throw `invalid theme option ${value}`
        }
        const config = await session.getIssuerConfig();
        config.theme = value;
        await session.setIssuerConfig(config);
    } catch(error) {
        throw error
    }
}