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
import * as engine from "../../scripts/engine/index.js";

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
    const pathRequest = req.query.path;
    // data from database
    const tokenData = await database.token.data.getByToken(token);
    if (tokenData == null) {
      throw new shared.error.Create(404)
    }
    let shareData = await database.share.data.get(tokenData.resource_uuid);
    if (shareData == null) {
      throw new shared.error.Create(404)
    }
    let resourceData = await database.file.data.get(shareData.resource_uuid);
    let resourceDataPathTree;
    if (pathRequest && pathRequest !== "/") {
      let fileName = pathRequest.split("/").pop();
      let filePathRequest = path.join(resourceData.path, resourceData.name, pathRequest.replace(new RegExp("/" + fileName + "$", "g"), ""));
      let fileRequestData = await database.file.data.getByNameAndPath(fileName, filePathRequest)
      resourceDataPathTree = await database.file.all.getRecurring(fileRequestData.uuid)
    } else {
      resourceDataPathTree = await database.file.all.getRecurring(shareData.resource_uuid);
    }

    const context = Object.assign({
      share: shareData,
      helpers: {
        file: function(options) {
          let data;
          if (options.data) {
            data = engine.frontend().handlebars.createFrame(options.data);
          }
          data.root = resourceData;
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
      // render the dashboard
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