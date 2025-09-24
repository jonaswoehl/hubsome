import { verify } from "../../email/connection.js";

/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, hook } = utility;
    try {
        const mailboxData = {
            title: "Standard",
            name: undefined,
            email: undefined,
            server: undefined,
            user: undefined,
            password: undefined,
            default: true,
            active: true,
            created_by: "setup"
        };
        for (const item of target) {
            if (item.attributes.name in mailboxData === false) {
                continue;
            }
            mailboxData[item.attributes.name] = item.value;
        }
        await hook["mailbox/create"](mailboxData);
        try {
            await verify(mailboxData);
        } catch (error) {
            await hook["mailbox/delete"](mailboxData.uuid);
            throw "connection invalid";
        }
        try {
            await hook["setup/complete"]();
        } catch (error) {}
        await client.refresh();
    } catch (error) {}
}
