import hook from "../../hook/index.js";

export default async function (target, options, utility) {
    try {
        const { client } = utility;
        client.socket.receive("file", async function(meta, buffer, data) {
            if (meta.status !== "done") {
                return
            }
            const [ name, extension ] = data.name.split(".");
            const fileData = {
                name,
                extension
            };
            for (const item of target) {
                switch (item.attributes.name) {
                    case "name":
                        if (!item.value || item.value === "") {
                            continue
                        }
                        fileData.name = item.value;
                        break;
                    default:
                        fileData[item.attributes.name] = item.value;
                        break;
                }
            }
            const fileCreated = await hook["file/file/createFile"](buffer, fileData);
            console.log(fileCreated)
            client.execute("toggleBlurElements", false)
        })
    } catch(error) {
        throw error
    }
}