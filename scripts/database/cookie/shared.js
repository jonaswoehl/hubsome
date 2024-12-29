import * as business from "../business/index.js";
const database = {
    business,
};

const typeValid = [
    {
        id: "essential",
        name: "Essentiell",
    },
    {
        id: "functional",
        name: "Funktionell",
    },
    {
        id: "performance",
        name: "Leistung",
    },
    {
        id: "marketing",
        name: "Marketing",
    },
];

/**
 *
 * @param {import("@hubsome/types").Cookie} cookieItem
 * @returns {Promise<import("@hubsome/types").Cookie>}
 */
async function extend(cookieItem) {
    try {
        if (cookieItem.business_uuid) {
            cookieItem.business = await database.business.data.get(
                cookieItem.business_uuid
            );
        }
        cookieItem._resource = "cookie";
        return cookieItem;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").Cookie[]} cookieAll
 * @returns {Object.<string,import("@hubsome/types").Cookie[]>}
 */
function groupByType(cookieAll) {
    try {
        if (Array.isArray(cookieAll)) {
            /** @type {Object.<string,import("@hubsome/types").Cookie[]>} */
            const sorted = {};
            typeValid.forEach(function (typeItem) {
                sorted[typeItem.uuid] = null;
            });
            cookieAll.forEach(function (cookieItem) {
                if (sorted[cookieItem.type] === null) {
                    sorted[cookieItem.type] = [];
                }
                sorted[cookieItem.type].push(cookieItem);
            });
            return sorted;
        } else {
            throw `expects input of type "array"`;
        }
    } catch (error) {
        return null;
    }
}

export { typeValid, extend, groupByType };
