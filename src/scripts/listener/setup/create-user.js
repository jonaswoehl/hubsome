import { get } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            get
        }
    }
};

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    try {
        const { uuid: roleDefaultUuid } = core.cache.core
            .get("role")
            .find(function (item) {
                return item.default == true;
            });
        const userData = {
            first_name: undefined,
            last_name: undefined,
            email: undefined,
            gender_uuid: undefined,
            role_uuid: roleDefaultUuid,
            active: true,
            created_by: "setup"
        };
        for (const item of target) {
            switch (item.attributes.name) {
                case "gender":
                    userData.gender_uuid = item.value;
                    break;
                default:
                    if (item.attributes.name in userData === false) {
                        continue;
                    }
                    userData[item.attributes.name] = item.value;
                    break;
            }
        }
        await hook["user/create"](userData);
        try {
            await hook["setup/complete"]();
        } catch (error) {}
        await client.refresh();
    } catch (error) {}
}
