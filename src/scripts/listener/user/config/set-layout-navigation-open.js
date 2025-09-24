/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { session } = utility;
    try {
        const config = await session.getIssuerConfig();
        config.layout.navigation.open = !config.layout.navigation.open;
        await session.setIssuerConfig(config);
    } catch (error) {}
}
