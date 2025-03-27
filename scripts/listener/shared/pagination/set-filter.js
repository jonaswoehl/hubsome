/** @type {import("@hubsome/types").ListenerBackend} */
export default async function (target, options, utility) {
    const { client } = utility;
    try {
        client.deleteParam("filter");
        if (!target) {
            return await client.refresh();
        }
        const filterItems = [];
        class FilterItem {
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
                    filterItem = new FilterItem();
                    filterItem.property = item.value;
                    break;
                case "operand":
                    filterItem.operand = item.value;
                    break;
                case "value":
                    filterItem.value = item.value;
                    filterItems.push(filterItem);
                    break;
            }
        }
        if (filterItems.length === 0) {
            return await client.refresh();
        }
        client.setParam(
            "filter",
            filterItems
                .map(function (item) {
                    return `${item.property}${item.operand}${item.value}`;
                })
                .join(",")
        );
        await client.refresh();
    } catch (error) {}
}
