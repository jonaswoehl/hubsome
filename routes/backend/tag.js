// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
import path from "path";
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";

router.get("/", function (req, res) {
    res.render("site/tag/index", {})
})

router.get("/edit", async function (req, res) {
    // get the uuid from the query paramter in the request url
    let tagUuid = req.query.uuid;
    // retreive the necessary data from the database
    let tagData = await database.tag.data.get(tagUuid);
    let tagPostAll = await database.postHasResource.tag.getPost(tagUuid);
    let tagPost = await getResource(tagPostAll, "post");
    function getResource(tagResourceAll, resourceGroup) {
        return new Promise(function (resolve, reject) {
            if (tagResourceAll.length > 0) {
                let resultArray = [];
                tagResourceAll.forEach(async function (tagResourceItem, index) {
                    let resourceData = await database[resourceGroup].data.get(tagResourceItem[resourceGroup + "_uuid"]);
                    resultArray.push(resourceData);
                    if (index == tagResourceAll.length - 1) {
                        resolve(resultArray);
                    }
                })
            } else {
                resolve(null)
            }
        })
    }
    // initialize the variables as empty and with no type (otherwise it would be detected in the handlebars helper in any case)
    let createdBy;
    let updatedBy;
    if (tagData.created_by !== "setup") {
        // check if the advisor was created on the database setup
        createdBy = await database.user.data.get(tagData.created_by);
    } else {
        // set the variable type as object
        createdBy = new Object();
        // display an information that the dataset was created on database creation
        createdBy.placeholder = "Setup-Prozess"
    }
    if (tagData.updated_by !== null) {
        // check if the advisor was created on the database setup
        updatedBy = await database.user.data.get(tagData.updated_by);
    }
    res.render("site/tag/edit", {
        title: [{
            name: "Einstellung",
            link: "/backend/setting"
        }, {
            name: "Tag",
            link: "/backend/tag"
        }, {
            name: "Bearbeiten",
            link: "/backend/tag"
        }],
        tag: {
            created_by: createdBy,
            data: tagData,
            post: tagPost,
            updated_by: updatedBy
        }
    })
})

export default router;