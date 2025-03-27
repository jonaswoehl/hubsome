/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { hook } = utility;
    try {
        target = target[0];
        const { client, setTempValue } = utility;
        if (!target.value || target.value === "") {
            setTempValue("search_main_result", null);
            await client.refresh("#search-main-result");
            return;
        }
        const result = await hook["search/backend"](target.value);
        setTempValue("search_main_result", result);
        await client.refresh("#search-main-result");
        client.execute("showSearchMainResult");
    } catch (error) {}
}
