import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as file from "../../scripts/file/index.js";
import * as route from "../../scripts/route/index.js";
import * as core from "../../scripts/core/index.js";

router.get("/", function (req, res) {
    res.render("site/article/index", {})
})

router.get("/:uuid/edit", async function (req, res) {
    // get the requested uuid
    const { uuid} = req.params;
    // get the data of the requested article
    const articleRequest = await database.article.data.get(uuid);
    await database.article.shared.extend(articleRequest, {
        parent_overwrite: false
    });
    database.field.shared.markField("article", articleRequest);
    // ----------
    // files
    // ----------
    res.render("site/article/edit", {
        title: [{
            name: "Artikel",
            link: "/backend/article"
        }, {
            name: "Bearbeiten",
            link: `/backend/article/${uuid}/edit`
        }],
        articleRequest
    })
})


export default router;
