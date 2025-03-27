/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, setTempValue } = utility;
    try {
        client.execute("toggleLoadingOverlay", true);
        if (!["business", "member", "advisor"].includes(target.value)) {
            throw "invalid resource selected";
        }
        setTempValue("api_select_resource", target.value);
        await client.refresh("#api-personalization select[name=resource_uuid]");
        client.execute("toggleLoadingOverlay", false);
    } catch (error) {
        throw error;
    }
}
