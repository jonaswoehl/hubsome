/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { session } = utility;
    try {
        const config = await session.getIssuerConfig();
        config.layout.aside.open = !config.layout.aside.open;
        await session.setIssuerConfig(config);
    } catch (error) {}
}
