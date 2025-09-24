/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, setTempValue } = utility;
    setTempValue(options.key, options.value ?? target.value);
    if (options.query) {
        client.setParam(options.key, options.value);
    }
    if ("refresh" in options === false || options.refresh) {
        await client.refresh(options.query_selector ?? null);
    }
    return true;
}
