import hook from "../../hook/index.js";

export default async function (target, options, utility) {
    try {
        const { client } = utility;
        const articleData = {};
        for (const item of target) {
            articleData[item.attributes.name] = item.value
        }
        console.log(articleData)
        await hook["article/create"](articleData);
    } catch(error) {
        throw error
    }
}