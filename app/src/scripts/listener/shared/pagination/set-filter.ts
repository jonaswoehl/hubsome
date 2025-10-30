import type { Context, ListenerTarget } from "@src/types/index.js";

export default async function (target: ListenerTarget[], options: Record<string, any>, utility: Context) {
    const { client } = utility;
    try {
        client.deleteParam("filter");
        if (!target) {
            return await client.refresh();
        }
        const filterItems: FilterItem[] = [];
        class FilterItem {
            property: string | null;
            operand: string | null;
            value: string | number | boolean | null;
            constructor() {
                this.property = null;
                this.operand = null;
                this.value = null;
            }
        }
        let filterItem;
        for (const item of target) {
            switch (item.attributes.name) {
                case "property":
                    if (typeof item.value !== "string") {
                        throw `item value must be of type string but is ${typeof item.value}`
                    }
                    filterItem = new FilterItem();
                    filterItem.property = item.value;
                    break;
                case "operand":
                    if (typeof item.value !== "string") {
                        throw `item value must be of type string but is ${typeof item.value}`
                    }
                    filterItem!.operand = item.value;
                    break;
                case "value":
                    filterItem!.value = item.value;
                    filterItems.push(filterItem!);
                    break;
            }
        }
        if (filterItems.length === 0) {
            return await client.refresh();
        }
        client.setParam(
            "filter",
            filterItems.map((item) => `${item.property}${item.operand}${item.value}`).join(",")
        );
        await client.refresh();
    } catch (error) { }
}
