const shared = require("../shared");

function getUrl(resourceData, resourceTag, collection) {
  return new Promise(async function(resolve, reject) {
    try {
      // initialize the variable that will hold the constructed url (either /[collection slug]/slug or /slug)
      let url;
      // initialize the variable that will be empty or hold the collection slug
      let collectionSlug;
      if (collection.length > 0 && resourceTag.length > 0) {
        // iterate over all defined collections
        collection.forEach(function(collectionItem) {
          // check if the current page item has a tag that marks a collection
          if (resourceTag.some(function(resourceTagItem) {
            return resourceTagItem.uuid == collectionItem.tag_uuid
          })) {
            // write the slug of the collection to the global variable
            collectionSlug = collectionItem.slug
          }
        })
      }
      // initialize the variable that may be overwritten with the collection slug, otherwise it remains an empty string
      let collectionUrl = "";
      // check if a collection was found for the page
      if (collectionSlug) {
        // overwrite the empty collection url with the collection slug
        collectionUrl = "/" + collectionSlug;
      }
      // compose the page url
      url = collectionUrl + "/" + resourceData.slug;
      resolve(url)
    } catch(error) {
      // to do
      reject(error)
    }
  })
}

module.exports = {
  getUrl: getUrl
}
