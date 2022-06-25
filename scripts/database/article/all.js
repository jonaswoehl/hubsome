// --------------------------------------------------
// needs to be defined as object in order to be able to call the scripts the same way as inside the routes
// e.g. database
// --------------------------------------------------
import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import * as articleData from "./data.js";
import { InitConfig } from "./data.js";
const database = {
  article: {
    data: articleData
  }
}

function get() {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM article"
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        if (results.length > 0) {
          results.forEach(function(item) {
            item.config = JSON.parse(item.config)
          })
        }
        resolve(results)
      }
    })
  })
}

function getByType(type) {
  return new Promise(function(resolve, reject) {
    connection.query({
      sql: "SELECT * FROM article WHERE type=?",
      values: [type]
    }, function(error, results, fields) {
      if (error) {
        reject(error)
      } else {
        resolve(results)
      }
    })
  })
}

function updateConfigProperty(propertyCore) {
  return new Promise(async function(resolve, reject) {
    try {
      // get all articles
      let articleAll = await get();
      // create a deep clone of the property to enable deleting keys without affecting the object to inserted into the "setting" table at the end of the script
      let property = structuredClone(propertyCore)
      shared.debug("property core copy", property)
      // initialize the "value" property for each item
      property.forEach(function(propertyItem) {
        // strip away all keys that may be changed afterwords
        Object.keys(propertyItem).forEach(function(item) {
          if (item !== "code") {
            delete propertyItem[item]
          }
        })
        propertyItem.value = null;
      })
      // iterate over each article
      await Promise.all(articleAll.map(async function(articleItem) {
        // get the individual article data
        let article = await database.article.data.get(articleItem.uuid);
        // check if the article already has a config object
        if (article.config !== null && "property" in article.config && Array.isArray(article.config.property)) {
          article.config.property.filter(function(originalPropertyItem) {
            return property.some(function(newPropertyItem) {
              return originalPropertyItem.code == newPropertyItem.code
            })
          })
          // iterate over all properties to set
          property.forEach(function(propertyItem) {
            // check if the property already exists
            // if yes, skip it
            if (article.config.property.some(function(configPropertyItem) {
              return configPropertyItem.code == propertyItem.code
            }) == false) {
              // push the empy property item to the articles config
              article.config.property.push(propertyItem)
            }
          })
        } else {
          // if no config is present yet, initialize it
          article.config = new InitConfig();
          // insert the property object as first property object
          article.config.property = property;
        }
        // update the config of the article item
        await database.article.data.updateConfig(article.uuid, article.config)
        resolve()
      }))
    } catch(error) {
      reject(error)
    }
  })
}

function clearConfigProperty() {
  return new Promise(async function(resolve, reject) {
    try {
      // get all articles
      let articleAll = await get();
      await Promise.all(articleAll.map(async function(article) {
        if ("property" in article.config) {
          delete article.config.property;
          await database.article.data.updateConfig(article.uuid, article.config)
        }
      }))
      resolve()
    } catch(error) {
      reject(error)
    }
  })
}

export {get, getByType, updateConfigProperty, clearConfigProperty};