import hook from "../../hook/index.js";

export default async function (target, options, utility) {
    const { client, session, setTempValue } = utility;
    try {
        const { value: email } = target.find(function(item) {
            return item.attributes.name === "email"
        })
        await hook["session/signin/request"](session.id, "backend", email);
        setTempValue("signin_success", true);
        await client.refresh();
    } catch(error) {
        throw error
    }
}