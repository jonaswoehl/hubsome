import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.root = {
            name: null,
            url: null,
        };
        this.collection = [
            {
                type: "post",
                slug: "post",
                default: true,
            },
        ];
    }
}

class Collection {
    constructor(tagUuid, slug) {
        this.tag_uuid = tagUuid ?? null;
        this.slug = slug;
        this.default = false;
    }
}

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreLink>}
 */
function get() {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM setting WHERE kind=? AND type=?",
                values: ["core", "link"],
            },
            function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    resolve(JSON.parse(results[0].data));
                }
            }
        );
    });
}

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreLink["root"]>}
 */
async function getRoot() {
    const linkData = await get();
    return linkData.root;
}

/**
 *
 * @param {import("@hubsome/types").Slug} slug
 * @returns {Promise<import("@hubsome/types").CollectionDataset | null>}
 */
async function getCollectionBySlug(slug) {
    const linkData = await get();
    const collection = linkData.collection;
    if (collection.length === 0) {
        return null;
    }
    for (const item of collection) {
        if (item.slug === slug) {
            return item;
        }
    }
}

/**
 *
 * @returns {Promise<import("@hubsome/types").CollectionDataset[] | null>}
 */
async function getCollectionAll() {
    const linkData = await get();
    return linkData.collection;
}

/**
 *
 * @param {import("@hubsome/types").SettingCoreLink} linkData
 * @returns {Promise<void>}
 */
function update(linkData) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "UPDATE setting SET data=? WHERE kind=? AND type=?",
                values: [JSON.stringify(linkData), "core", "link"],
            },
            function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            }
        );
    });
}

/**
 *
 * @param {import("@hubsome/types").SettingCoreLink["root"]} rootData
 * @returns {Promise<void>}
 */
async function updateRoot(rootData) {
    const linkData = await get();
    linkData.root = rootData;
    await update(linkData);
}

/**
 *
 * @param {import("@hubsome/types").SettingCoreLink["collection"]} collectionData
 * @returns {Promise<void>}
 */
async function updateCollection(collectionData) {
    const linkData = await get();
    const blueprint = new Init();
    for (const collectionDefault of blueprint.collection) {
        if (
            collectionDefault.default &&
            !collectionData.some(function (item) {
                return item.default && item.type === collectionDefault.type;
            })
        ) {
            throw `missing default collection ${collectionDefault.type} in collection update data`;
        }
    }
    const collectionSlug = new Set();
    for (const collection of collectionData) {
        if (collection.slug === "" || !collection.slug) {
            throw "invalid collection slug";
        }
        collection.default = collection.default ?? false;
        if (!collection.default && !collection.tag_uuid) {
            throw "missing tag uuid for non default collection";
        }
        if (collectionSlug.has(collection.slug)) {
            throw `duplicate slug ${collection.slug}`;
        }
        collectionSlug.add(collection.slug);
    }
    linkData.collection = collectionData;
    await update(linkData);
}

export {
    Init,
    Collection,
    get,
    getRoot,
    getCollectionAll,
    getCollectionBySlug,
    updateRoot,
    updateCollection,
};
