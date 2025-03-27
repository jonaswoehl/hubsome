/** @type {import("@hubsome/types").ListenerFrontend} */
export default async function (target, options, context, utility) {
    const { client, setTempValue } = utility;
    setTempValue(options.key, options.value ?? target.value);
    if (options.query) {
        client.setParam(options.key, options.value ?? target.value);
    }
    await client.refresh(options.query_selector ?? null);
    return true;
}
