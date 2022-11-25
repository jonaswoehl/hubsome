import * as shared from "../shared/index.js";
import { cache as cacheCore } from "../core/cache/core.js";

function getUrl(resourceData, locale) {
  try {
    // input validation
    if (resourceData === undefined || resourceData === null) {
      throw "invalid resource data input"
    }
    const collection = cacheCore.get("collection");
    const collectionSlugItem = [];
    if (collection.length > 0 && resourceData.tag !== null) {
      resourceData.tag.forEach(function(resourceTagItem) {
        // check if the current page item has a tag that marks a collection
        // iterate over all defined collections
        const index = collection.findIndex(function(collectionItem) {
          return collectionItem.tag_uuid == resourceTagItem.uuid
        })
        if (index !== -1) {
          collectionSlugItem.push(collection[index].slug);
        }
      })
    }
    // initialize the variable that may be overwritten with the collection slug, otherwise it remains an empty string
    // check if a collection was found for the page
    const collectionUrl = collectionSlugItem.length > 0 ? `/${collectionSlugItem.join("/")}` : "";
    // compose the page url
    const url = `/${typeof locale !== "undefined" ? locale : "de"}${collectionUrl}${resourceData.slug !== "index" ? "/" + resourceData.slug : ""}`;
    return url
  } catch(error) {
    throw `[route/site] error at getUrl(): ${error}`
  }
}

export {getUrl};
