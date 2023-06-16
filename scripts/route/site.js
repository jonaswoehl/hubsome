import * as shared from "../shared/index.js";
import { cache as cacheCore } from "../core/cache/core.js";
import * as locale from "../locale/index.js";

async function getUrl(resourceData, localeRequest, type) {
	try {
		// input validation
		if (!resourceData) {
			throw "invalid resource data input"
		}
		const {
			core: {
				link: {
					collection
				}
			}
		} = cacheCore.get("setting");
		const collectionSlugItem = [];
		if (type) {
			switch (type) {
				case "post":
					const collectionPostSlugIndex = collection.findIndex(function (item) {
						return item.default && item.type === "post"
					})
					collectionSlugItem.push(collection[collectionPostSlugIndex].slug)
					break;

			}
		}
		if (resourceData.tag) {
			for (const resourceTagItem of resourceData.tag) {
				// check if the current page item has a tag that marks a collection
				// iterate over all defined collections
				const index = collection.findIndex(function (collectionItem) {
					return collectionItem.tag_uuid == resourceTagItem.uuid
				})
				if (index === -1) {
					continue
				}
				collectionSlugItem.push(collection[index].slug);
			}
		}
		// initialize the variable that may be overwritten with the collection slug, otherwise it remains an empty string
		// check if a collection was found for the page
		const collectionUrl = collectionSlugItem.length > 0 ? `/${collectionSlugItem.join("/")}` : "";
		// compose the page url
		const url = `/${localeRequest ?? await locale.request.getDefault()}${collectionUrl}${resourceData.slug !== "index" ? "/" + resourceData.slug : ""}`;
		return url
	} catch (error) {
		throw `[route/site] error at getUrl(): ${error}`
	}
}

export { getUrl };
