import hook from "../../hook/index.js";

export default async function (target, options, utility) {
    try {
        if (!options.uuid) {
            throw "missing page uuid"
        }
        const pageData = {
            uuid: options.uuid
        };

        // await hook["page/update"](pageData)
    } catch(error) {
        throw error
    }
}