/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client, getValue } = utility;
    try {
        const { type } = options;
        const connection = getValue("connection");
        let page = connection.request.query.page ?? 1;
        switch (type) {
            case "previous":
                page--;
                break;
            case "next":
                page++;
                break;
        }
        client.setParam("page", page);
        await client.refresh();
    } catch (error) {}
}
