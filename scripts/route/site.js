import * as shared from "../shared/index.js";
function getUrl(resourceData, resourceTag, collection, locale) {
  return new Promise(async function(resolve, reject) {
    try {
      // initialize the variable that will hold the constructed url (either /[collection slug]/slug or /slug)
      let url;
      let collectionSlugItem = [];
      if (collection.length > 0 && resourceTag.length > 0) {
        resourceTag.forEach(function(resourceTagItem) {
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
      let collectionUrl = "";
      // check if a collection was found for the page
      if (collectionSlugItem.length > 0) {
        // overwrite the empty collection url with the collection slug
        collectionUrl = `/${collectionSlugItem.join("/")}`;
      }
      // compose the page url
      url = `/${typeof locale !== "undefined" ? locale : "de"}${collectionUrl}${resourceData.slug !== "index" ? "/" + resourceData.slug : ""}`;
      resolve(url)
    } catch(error) {
      // to do
      reject(error)
    }
  })
}

export {getUrl};
