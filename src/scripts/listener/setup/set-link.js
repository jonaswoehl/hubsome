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
            switch (item.attributes.name) {
                case "url":
                    linkData.root.url = `https://${item.value}`;
                    break;
                default:
                    linkData.root[item.attributes.name] = item.value;
                    break;
            }
        }
        await hook["setting/core/update-link"](linkData);
        try {
            await hook["setup/complete"]();
        } catch (error) {}
        await client.refresh();
    } catch (error) {}
}
