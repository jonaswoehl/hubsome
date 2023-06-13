// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../../setup/connection.js";
import * as shared from "../../../shared/index.js";

class Init {
	constructor() {
		this.root = {
			name: null,
			url: "https://example.com"
		};
		this.collection = [
			{
				type: "post",
				slug: "post",
				default: true
			}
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

function get() {
	return new Promise(function (resolve, reject) {
		connection.query({
			sql: "SELECT * FROM setting WHERE kind=? AND type=?",
			values: ["core", "link"]
		}, function (error, results, fields) {
			if (error) {
				reject(error)
			} else {
				resolve(JSON.parse(results[0].data))
			}
		})
	})
}

function getRoot() {
	return new Promise(async function (resolve, reject) {
		try {
			let linkData = await get();
			resolve(linkData.root);
		} catch (error) {
			reject(error)
		}
	})
}

function getCollectionBySlug(slug) {
	return new Promise(async function (resolve, reject) {
		try {
			let linkData = await get();
			let collection = linkData.collection;
			if (collection.length > 0) {
				collection.forEach(function (collectionItem, collectionIndex) {
					if (collectionItem.slug == slug) {
						resolve(collectionItem)
					};
					if (collectionIndex == collection.length - 1) {
						resolve()
					}
				})
			} else {
				resolve()
			}
		} catch (error) {
			reject(error);
		}
	})
}

function getCollectionAll() {
	return new Promise(async function (resolve, reject) {
		try {
			let linkData = await get();
			resolve(linkData.collection);
		} catch (error) {
			reject(error);
		}
	})
}

function update(linkData) {
	return new Promise(function (resolve, reject) {
		connection.query({
			sql: "UPDATE setting SET data=? WHERE kind=? AND type=?",
			values: [JSON.stringify(linkData), "core", "link"]
		}, function (error, results, fields) {
			if (error) {
				reject(error)
			} else {
				resolve()
			}
		})
	})
}

function updateRoot(rootData) {
	return new Promise(async function (resolve, reject) {
		try {
			let linkData = await get();
			linkData.root = rootData;
			await update(linkData);
			resolve();
		} catch (error) {
			reject(error)
		}
	})
}

function updateCollection(collectionData) {
	return new Promise(async function (resolve, reject) {
		try {
			let linkData = await get();
			const blueprint = new Init();
			for (const collectionDefault of blueprint.collection) {
				if (collectionDefault.default && !collectionData.some(function (item) {
					return item.default && item.type === collectionDefault.type
				})) {
					throw `missing default collection ${collectionDefault.type} in collection update data`
				}
			}
			const collectionSlug = new Set();
			for (const collection of collectionData) {
				if (collection.slug === "" || !collection.slug) {
					throw "invalid collection slug"
				}
				collection.default = collection.default ?? false;
				if (!collection.default && !collection.tag_uuid) {
					throw "missing tag uuid for non default collection"
				}
				if (collectionSlug.has(collection.slug)) {
					throw `duplicate slug ${collection.slug}`
				}
				collectionSlug.add(collection.slug);
			}
			linkData.collection = collectionData;
			await update(linkData);
			resolve();
		} catch (error) {
			reject(error)
		}
	})
}

export { Init, Collection, get, getRoot, getCollectionAll, getCollectionBySlug, updateRoot, updateCollection };