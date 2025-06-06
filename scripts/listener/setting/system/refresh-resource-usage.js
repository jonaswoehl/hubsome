const history = [];

/**
 * @type {import("@hubsome/types").ListenerBackend}
 */
export default async function(target, options, utility) {
    const { hook, client, setTempValue } = utility;
    const { length } = options;
    const result = await hook["api/route/status/system"]();
    if (history.length > length) {
        history.length = length;
    }
    if (history.length === length) {
        history.shift()
    }
    history.push({
        ...result,
        requested_at: new Date()
    })
    console.log(history)
    setTempValue("resource_usage", history);
    await client.refresh("#resource-usage-chart .data, #resource-usage-kpi .data");
}