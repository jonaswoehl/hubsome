import express from "express";
const router = express.Router();
import fs from "fs";
import path from "path";
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as config from "../../config.js";
import * as file from "../../scripts/file/index.js";
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as core from "../../scripts/core/index.js";

let themeDirectory = path.join(config.app.root, config.app.theme.path, config.app.theme.directory, "partner.elaskon.de-theme");
let themeViewsDirectory = path.join(themeDirectory, "views");
let themeLayoutsDirectory = path.join(themeViewsDirectory, "layouts");
/*
handling of requests via https://partner.elaskon.de/dashboard
*/
router.get("/:token", async function(req, res) {
  try {
    // request data
    const token = req.params.token;
    const pathRequest = "path" in req.query ? req.query.path : null;
    // data from database
    const tokenData = await database.token.data.getByToken(token);
    if (tokenData == null) {
      throw new shared.error.Create(404)
    }
    const shareData = await database.share.data.get(tokenData.resource_uuid);
    if (shareData == null) {
      throw new shared.error.Create(404)
    }
    const resourceData = await database.file.data.get(shareData.resource_uuid);
    let resourceDataPathTree;
    if (pathRequest !== null && pathRequest !== "/") {
      const fileName = pathRequest.split("/").pop();
      const filePathRequest = path.join(resourceData.path, resourceData.name, pathRequest.replace(new RegExp("/" + fileName + "$", "g"), ""));
      const fileRequestData = await database.file.data.getByNameAndPath(fileName, filePathRequest)
      resourceDataPathTree = await database.file.all.getRecurring(fileRequestData.uuid)
    } else {
      resourceDataPathTree = await database.file.all.getRecurring(shareData.resource_uuid);
    }
    resourceDataPathTree.content.forEach(function(item) {
      makePathRelative(item);
      function makePathRelative(fileItem) {
        const pathRelative = path.join(resourceData.path, resourceData.name);
        console.log("path relative", pathRelative)
        const regexPathRelative = new RegExp(`^${pathRelative}`, "gm")
        fileItem.path = fileItem.path.replace(regexPathRelative, "");
        console.log("replaced", fileItem.path)
        if ("content" in fileItem && Array.isArray(fileItem.content)) {
          fileItem.content.forEach(function(contentItem) {
            makePathRelative(contentItem)
          })
        }
      }
    })
    const context = Object.assign({
      share: shareData,
      helpers: {
        file: function(options) {
          let data;
          if (options.data) {
            data = core.engine.frontend.handlebars.createFrame(options.data);
          }
          data.request = {
            path: pathRequest,
            token: token
          }
          return options.fn(resourceDataPathTree, {
            data: data
          })
        }
      }
    }, res.locals);
    if (fs.existsSync(path.join(themeViewsDirectory, "share.hbs")) == true) {
      res.render("share", context)
    } else {
      res.render("default", context);
    }
  } catch(error) {
    if (fs.existsSync(path.join(themeViewsDirectory, "error.hbs"))) {
      res.render("error", {
        error: error
      })
    } else {
      res.render("default", {
        content: error
      })
    }
  }

})

export default router;