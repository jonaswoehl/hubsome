import hook from "../../hook/index.js";

export default async function (target, options, utility) {
    try {
        const { client } = utility;
        client.socket.receive("file", async function(meta, buffer) {
            if (meta.status !== "done") {
                return
            }
            const fileData = {};
            for (const item of target) {
                if (item.type === "file") {
                    fileData.extension = "." + item.value.split(".").at(-1)
                }
                fileData[item.attributes.name] = item.value
            }
            const fileCreated = await hook["file/file/createFile"](buffer, fileData);
            console.log(fileCreated)
            client.execute("toggleBlurElements", false)
        })
    } catch(error) {
        throw error
    }
}