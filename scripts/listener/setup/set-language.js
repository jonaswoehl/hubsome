/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    try {
        const { value: countryUuid } = target.find(function (item) {
            return item.attributes.name === "country_uuid";
        });
        await hook["setting/core/update-language"]([countryUuid]);
        try {
            await hook["setup/complete"]();
        } catch (error) {}
        await client.refresh();
    } catch (error) {}
}
