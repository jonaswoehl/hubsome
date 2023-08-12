// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as file from "../../scripts/file/index.js";
import * as core from "../../scripts/core/index.js";

router.get("/", function (req, res) {
    // retreive the required information from the database
    const pageData = core.cache.core.get("page", false);
    const collection = [];
    for (const page of pageData) {
        // get only the collection slug for grouping pages by their collection
        const collectionMatch = page.url.match(/\/.*\/.*\//g);
        let collectionSlug = "";
        // make sure that a collection was found before overwriting the empty collectionSlug variable
        if (collectionMatch !== null && collectionMatch.length > 0) {
            collectionSlug = collectionMatch[0]
        }
        // ----------
        // sort the pages by collection
        // ----------
        // check if the collection is already present in the collection array
        if (collection.some(function (item) {
            return item.collection == collectionSlug
        })) {
            // get the index of the collection inside the collection array
            let index = collection.findIndex(function (test) {
                return test.collection == collectionSlug
            });
            // add the current page item to the proper collection inside the array
            collection[index].page.push(page)
        } else {
            // if the collection is not yet in the collection array, create it
            collection.push({
                collection: collectionSlug,
                page: [page]
            })
        }

    }
    // sort the collections array alphabetically by the collection name
    collection.sort(function (a, b) {
        return a.collection.localeCompare(b.collection)
    })
    // render the site
    res.render("site/page/index", {
        title: [{
            name: "Seite",
            link: "/backend/page"
        }],
        collection: collection,
        page: {
            data: pageData
        }
    })
})

router.get("/:uuid/edit", async function (req, res) {
    const { uuid } = req.params;
    // retreive the required information from the database
    const pageData = await database.page.data.get(uuid);
    database.page.shared.extend(pageData);
    await database.page.shared.extendWithResource(pageData);
    const pathData = await database.file.all.getByPath(file.utility.createMediaPathRelative("page", uuid, "custom"));
    const languageSupported = await database.setting.core.language.getAvailable();
    // render the site
    res.render("site/page/edit", {
        title: [{
            name: "Seite",
            link: "/backend/page"
        }, {
            name: "Bearbeiten",
            link: "/backend/page"
        }],
        page: pageData
    })
})

export default router;
