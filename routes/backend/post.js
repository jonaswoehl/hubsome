// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";

router.get("/", function (req, res) {
    res.render("site/post/index", {})
})

router.get("/:uuid/edit", async function (req, res) {
    const { uuid } = req.params;
    const postData = await database.post.data.get(uuid);
    await database.post.shared.extend(postData);
    await database.post.shared.extendWithResource(postData);
    // retreive the required information from the database
    // render the site
    res.render("site/post/edit", {
        title: [{
            name: "Beitrag",
            link: "/backend/post"
        }, {
            name: "Bearbeiten",
            link: "/backend/post"
        }],
        post: postData,
        membership: await database.membership.all.get(),
        tag: await database.tag.all.get(),
        user: await database.user.all.get()
    })
})

export default router;
