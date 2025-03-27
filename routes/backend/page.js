import express from "express";
const router = express.Router();

import * as core from "../../scripts/core/index.js";

router.get("/", function (req, res) {
    // retreive the required information from the database
    const pageData = core.cache.core.get("page", false);
    const collection = [];
    for (const page of pageData) {
        // get only the collection slug for grouping pages by their collection
        const collectionMatch = page.url.match(/\/.*\/.*\//g);
        const collectionSlug =
            collectionMatch?.length > 0 ? collectionMatch[0] : "";
        // ----------
        // sort the pages by collection
        // ----------
        // check if the collection is already present in the collection array
        if (
            collection.some(function (item) {
                return item.collection === collectionSlug;
            })
        ) {
            // get the index of the collection inside the collection array
            let index = collection.findIndex(function (test) {
                return test.collection == collectionSlug;
            });
            // add the current page item to the proper collection inside the array
            collection[index].page.push(page);
        } else {
            // if the collection is not yet in the collection array, create it
            collection.push({
                collection: collectionSlug,
                page: [page]
            });
        }
    }
    // render the site
    res.render("site/page/index", {
        collection
    });
});

router.get("/edit", function (req, res) {
    res.render("site/page/edit", {});
});

export default router;
