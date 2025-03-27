/** @type {import("@hubsome/types").ListenerFrontend} */
export default async function (target, options, context, utility) {
    const { client, hook, session } = utility;
    try {
        const { value: password } = target.find(function (item) {
            return item.attributes.name === "password";
        });
        await hook["session/private/validate"](session.id, password);
        await client.reload();
    } catch (error) {
        console.log(error);
    }
}
