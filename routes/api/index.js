// --------------------------------------------------
// built in modules
// --------------------------------------------------
const express = require("express");
var app = express.Router();
// --------------------------------------------------
// custom modules
// --------------------------------------------------
const database = require("../../scripts/database");
const shared = require("../../scripts/shared");

app.get("/:target/:identifier?/:id?", async function(req, res) {
  try {
    // ----------
    // permissions
    // ----------
    // verify that the request is authorized
    let token = req.query.token;
    await database.token.verify("api", token);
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
        // make sure that a target (e.g. a resource) was specified
        if (req.params.target) {
          // get the resource as string
          let resource = req.params.target;
          // evaluate wether the token was given the necessary permissions in the backend
          if (apiConfig.resource[resource]) {
            // initialize the variable that will hold the data of all or a specific resource item(s)
            let resourceData;
            // check if an identifier (uuid, code, name) was provided in the request
            if (req.params.identifier) {
              let resourceUuid = req.params.identifier;
              resourceData = await database[resource].data.get(resourceUuid);
            } else {
              resourceData = await database[resource].all.get();
            }
            // write a record to the database for statistics
            await database.history.data.create("api", apiData.uuid, "request_success");
            // send the request result
            res.json({
              status: "success",
              data: resourceData,
              api: {
                data: apiData
              }
            })
          } else {
            // write a record to the database for statistics
            await database.history.data.create("api", apiData.uuid, "request_error-permission");
            throw "permission to resource '" + resource + "' denied";
          }
        } else {
          // write a record to the database for statistics
          await database.history.data.create("api", apiData.uuid, "request_error-invalid");
          throw "no target specified";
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
  } catch(error) {
    // handling of global error
    res.json({
      status: "error",
      error: error
    })
  }
})

module.exports = app;
