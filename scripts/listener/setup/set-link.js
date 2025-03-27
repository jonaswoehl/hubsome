import { Init } from "../../database/setting/core/link.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    try {
        const linkData = new Init();
        for (const item of target) {
            if (item.attributes.name in linkData.root === false) {
                continue;
            }
            linkData.root[item.attributes.name] = item.value;
        }
        await hook["setting/core/update-link"](linkData);
        try {
            await hook["setup/complete"]();
        } catch (error) {}
        await client.refresh();
    } catch (error) {}
}
