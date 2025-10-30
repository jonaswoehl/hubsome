import type { Context, ListenerTarget } from "@src/types/index.js";

type ListenerOptions = {
    type: "previous" | "next";
}

export default async function (target: ListenerTarget, options: ListenerOptions, utility: Context) {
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
    } catch (error) { }
}
