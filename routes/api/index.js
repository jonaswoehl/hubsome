// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as route from "../../scripts/route/index.js";

router.get("/:token/:resource/:identifier?", async function(req, res) {
  try {
    // ----------
    // permissions
    // ----------
    // verify that the request is authorized
    let token = req.params.token;
    await database.token.data.verify(token);
    let tokenData = await database.token.data.getByToken(token);
    // get the api rights linked to the request token
    let apiData = await database.api.data.get(tokenData.resource_uuid);
    // write a record to the database for statistics
    await database.history.data.create("api", apiData.uuid, "request");
    // make sure that the api access is not marked as suspended/inactive
    if (apiData.active == true) {
      let apiConfig = apiData.config;
      if (apiConfig.access.permission.read == true) {
        // ----------
        // request data
        // ----------
        // make sure that a resource (e.g. a resource) was specified
        if (req.params.resource) {
          // get the resource as string
          let resource = req.params.resource;
          // evaluate wether the token was given the necessary permissions in the backend
          if (apiConfig.resource[resource]) {
            // initialize the variable that will hold the data of all or a specific resource item(s)
            let resourceData = [];
            // check if an identifier (uuid, code, name) was provided in the request
            if (req.params.identifier) {
              switch (resource) {
                case "article":
                  resourceData.push(await database.article.data.getByReferenceNumber(req.params.identifier));
                  break;
                default:
                  resourceData.push(await database[resource].data.get(req.params.identifier));
                  break;
              }              
            } else {
              resourceData.push(await database[resource].all.get());
              resourceData = resourceData.flat();
            }
            filterInternalProperty(resourceData);
            // write a record to the database for statistics
            await database.history.data.create("api", apiData.uuid, "request_success");
            // send the request result
            res.json({
              status: "success",
              data: resourceData
            })
          } else {
            // write a record to the database for statistics
            await database.history.data.create("api", apiData.uuid, "request_error-permission");
            throw "permission to resource '" + resource + "' denied";
          }
        } else {
          // write a record to the database for statistics
          await database.history.data.create("api", apiData.uuid, "request_error-invalid");
          throw "no resource specified";
        }
      } else {
        // write a record to the database for statistics
        await database.history.data.create("api", apiData.uuid, "request_error-permission");
        throw "permission for method 'read' denied";
      }
    } else {
      // write a record to the database for statistics
      await database.history.data.create("api", apiData.uuid, "request_error-inactive");
      // api access is not marked as "active"
      // hand an error message to the global error
      throw "token suspended"
    }

    // ----------
    // shared function for cleaning up properties only for app internal use
    // ----------
    function filterInternalProperty(resourceData) {
      // properties to be deleted if present
      const internalProperty = ["id", "uuid", "config", "description_internal", "created_by", "updated_by", "custom", "active"];
      if (Array.isArray(resourceData)) {
        resourceData.forEach(function(item) {
          filterKeys(item)
      })
    }
    // iterate 
    function filterKeys(item) {
      if (typeof item == "object") {
        for (let property in item) {
          if (internalProperty.some(function(internalPropertyItem) {
            return internalPropertyItem == property
          })) {
            delete item[property]
          } else {
            if (typeof item[property] == "object") {
              filterInternalProperty(item[property])
            }
          }
        }
      }
    }
  }
  } catch(error) {
    // handling of global error
    res.json({
      status: "error",
      error: error
    })
  }
})

export default router;
