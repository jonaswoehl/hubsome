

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
        }
        for (const item of target) {
            if (item.attributes.name in mailboxData === false) {
                continue
            }
            mailboxData[item.attributes.name] = item.value;
        }
        console.log(mailboxData)
        await hook["mailbox/create"](mailboxData);
        try {
            await hook["setup/complete"]();
        } catch(error) {
            console.log(error)
        }
        await client.refresh();
    } catch(error) {
        console.log(error)
    }
}