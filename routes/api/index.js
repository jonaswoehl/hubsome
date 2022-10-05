// --------------------------------------------------
// built in modules
// --------------------------------------------------
import express from "express";
const router = express.Router();
import fs from "fs";
import path from "path";
// --------------------------------------------------
// custom modules
// --------------------------------------------------
import * as database from "../../scripts/database/index.js";
import * as shared from "../../scripts/shared/index.js";
import * as route from "../../scripts/route/index.js";
import * as config from "../../config.js";
import * as file from "../../scripts/file/index.js";
import * as extensionDirectory from "../../content/themes/partner.elaskon.de-theme/extensions/index.js";

router.get("/:token/:resource/:identifier?", async function(req, res) {
  // get the current timestamp for calculating the execution time
  const executionStart = performance.now();
  try {
    // ----------
    // permissions
    // ----------
    // verify that the request is authorized
    const token = req.params.token;
    await database.token.data.verify(token);
    const tokenData = await database.token.data.getByToken(token);
    const identifier = req.params.identifier ? req.params.identifier : null;
    // get the api rights linked to the request token
    const apiData = await database.api.data.get(tokenData.resource_uuid);
    // write a record to the database for statistics
    await database.history.data.create("api", apiData.uuid, "request");
    // make sure that the api access is not marked as suspended/inactive
    if (apiData.active == true) {
      const apiConfig = apiData.config;
      if (apiConfig.access.permission.read == true) {
        // ----------
        // request data
        // ----------
        // make sure that a resource (e.g. a resource) was specified
        if (req.params.resource) {
          // get the resource as string
          const resource = req.params.resource;
          // evaluate wether the token was given the necessary permissions in the backend
          if (apiConfig.resource[resource].active == true) {
            // initialize the variable that will hold the data of all or a specific resource item(s)
            let resourceData = [];
            // check if an identifier (uuid, code, name) was provided in the request
            if (identifier !== null) {
              switch (resource) {
                case "article":
                  resourceData.push(await database.article.data.getByReferenceNumber(identifier));
                  break;
                default:
                  resourceData.push(await database[resource].data.getActive(identifier));
                  break;
              }              
            } else {
              resourceData.push(await database[resource].all.getActive());
              resourceData = resourceData.flat();
            }
            await extendData(resourceData, resource);
            await extendExtensionData(resourceData, resource);
            filterInternalProperty(resourceData);
            // write a record to the database for statistics
            await database.history.data.create("api", apiData.uuid, "request_success");
            // send the request result
            res.json({
              status: "success",
              time: getExecutionTime(),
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
      // properties that are not part of the database structure but are created from core scripts
      const internalProperty = ["custom"];
      // properties to be deleted if present
      if (Array.isArray(resourceData)) {
        resourceData.forEach(function(item) {
          filterKeys(item)
      })
    }
    // iterate 
    function filterKeys(item) {
      if (typeof item == "object") {
        for (let property in item) {
          if (apiData.config.property.exclude !== null && apiData.config.property.exclude.some(function(internalPropertyItem) {
            return internalPropertyItem == property || internalProperty.some(function(item) {
              return item == property
            })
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

  function extendData(resourceData, resource) {
    return new Promise(async function(resolve, reject) {
      const rootData = await database.setting.core.link.getRoot();
      switch (resource) {
        case "article":
          resourceData.forEach(function(item) {
            if ("file" in item == false) {
              item.file = {
                main: {
                  url: `${rootData.url}/media${file.utility.createMediaPathRelative(resource, item.uuid, "avatar")}/avatar.png`
                }
              };
            }
          })
          break;
      }
      resolve()
    })
  }

  /**
   * @param {object} resourceData the object containing the already fetched resource data that will be extended with the extension data
   * @param {string} resource the resource that is requested, e.g. "article"
   * @returns the extended resourceData object
   */
  function extendExtensionData(resourceData, resource) {
    return new Promise(async function(resolve, reject) {
      try {
        // const activeThemeData = await database.theme.data.getActive();
        // const activeThemeFileData = await database.file.data.get(activeThemeData.file_uuid);
        // const themePath = path.join(config.app.root, activeThemeData.path);
        const extension = fs.readdirSync(path.join(config.app.root, "content/themes/partner.elaskon.de-theme/extensions/"));
        await Promise.all(extension.map(async function(extensionItem, index) {
          const extensionFilePath = path.join(config.app.root, `content/themes/partner.elaskon.de-theme/extensions/${extensionItem}`)
          if (fs.lstatSync(extensionFilePath).isDirectory() && fs.existsSync(path.join(extensionFilePath, "config.json"))) {
            const extensionConfig = JSON.parse(fs.readFileSync(path.join(extensionFilePath, "config.json")));
            try {
              if ("setting" in extensionConfig && "core" in extensionConfig.setting && "api" in extensionConfig.setting.core && resource in extensionConfig.setting.core.api && "extend" in extensionConfig.setting.core.api[resource]) {
                const modulePath = path.join(extensionFilePath, "index.js");
                const extensionObject = await import(modulePath);
                let resourceIdentifier;
                switch (resource) {
                  case "article":
                    resourceIdentifier = {
                      reference_number: identifier
                    }
                    break;
                }
                await Promise.all(resourceData.map(async function(resourceDataItem) {
                  await Promise.all(extensionConfig.setting.core.api[resource].extend.map(async function(extendItem) {
                    try {
                      if (extendItem.async == true) {
                        resourceDataItem[extendItem.id] = await extensionObject[extendItem.method](resourceIdentifier);
                      } else {
                        resourceDataItem[extendItem.id] = extensionObject[extendItem.method](resourceIdentifier)
                      }
                      if (extendItem.property.exclude !== null && Array.isArray(extendItem.property.exclude)) {
                        extendItem.property.exclude.forEach(function(excludeItem) {
                          if (excludeItem in resourceDataItem[extendItem.id]) {
                            delete resourceDataItem[extendItem.id][excludeItem]
                          }
                        })
                      }
                    } catch(error) {
                      resourceDataItem[extendItem.id] = null;
                      // throw error
                    }
                  }))
                }))
              } else {
                throw "no methods available"
              }
            } catch(error) {
              throw error
            }
          }
        }))
        resolve()
      } catch(error) {
        resolve()
      }
    })
  }
  } catch(error) {
    // handling of global error
    res.json({
      status: "error",
      time: getExecutionTime(),
      error: error
    })
  }
  /**
   * 
   * @returns a string representing the execution time in ms with an accuracy of two digits
   */
  function getExecutionTime() {
    return `${(performance.now() - executionStart).toFixed(2)} ms`
  }
});



export default router;
