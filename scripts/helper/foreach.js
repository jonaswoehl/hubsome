// --------------------------------------------------
// to do
// --------------------------------------------------
import * as shared from "../shared/index.js";
import expressHandlebars from "express-handlebars";
const handlebars = expressHandlebars.create().handlebars;

export default function(context, options) {
  try {
    let result = "";
    if (typeof context === "object") {
      context = Object.values(context)
    }
    if (context && context.length > 0) {
      let data;
      if (options.data) {
        data = handlebars.createFrame(options.data);
      }
      if ("hash" in options && "id" in options.hash) {
        let navigationIndex = context.findIndex(function(item) {
          return item.code == options.hash.id
        });
        if (context[navigationIndex].section.length > 0) {
          context[navigationIndex].section.forEach(function(sectionItem) {
            result += options.fn(sectionItem)
          })
        }
      } else {
        // ----------
        // filtering
        // ----------
        // make sure that the filter hash was provided and that it looks valid (format [key]:[value] or [key]: [value])
        if ("filter" in options.hash && /:/g.test(options.hash.filter)) {
          // strip away the whitespaces and get multiple filter options if present
          let filterItems = options.hash.filter.replace(" ", "").split(",");
          // check if multiple filter options where found
          if (filterItems.length > 0) {
            // filter for each filter option one by one
            // the order of the filter queries matters
            filterItems.forEach(function(item) {
              filterContext(context, item)
            })
          } else {
            // only filter once
            filterContext(context, options.hash.filter)
          }
          // shared function that applies the detected filter
          function filterContext(contextModified, filterQuery) {
            // get each key and value of the individual filter query
            let components = filterQuery.split(":");
            let key = components[0];
            let value = components[1];
            // enable the use of booleans by converting them from type "string" to "boolean"
            
            let level = null;
            if (/\./g.test(key)) {
              level = key.split(".");
              applyFilter(contextModified, level)
            } else {
              if (/true|false/g.test(value)) {
                value = (value === "true")
              }
              applyFilter(contextModified, key)
            }

            function applyFilter(contextModified, key) {
              // filtering
              context = contextModified.filter(function(item) {
                if (Array.isArray(key) && typeof item[key[0]] == "object") {
                    // ----------
                    // multi dimensional filters
                    // ----------
                    try {
                        let object = item[key[0]];
                        // start with an offset of one index since the [0] is the identifier of the root object
                        key.slice(1).forEach(function(keyItem) {
                            // check if the current level is present as object key in the current iteration
                            if (keyItem in object) {
                                // overwrite the root object for the next iteration step
                                object = object[keyItem]
                            } else {
                                // exit the iterations to return false for the filter item
                                throw "not found"
                            }
                        })
                        // when all keys where processed, the array item can be marked as true to remain in the filter
                        return true
                    } catch(error) {
                        // an error was thrown which means that the filter does not apply, so "false" can be returned
                        return false
                    }
                } else {
                    // ----------
                    // one dimensional filter
                    // ----------
                    return item[key] == value
                }
              })
            }
          }
        }
        // after all filtering is done
        context.forEach(function(contextItem, contextIndex) {
          data.index = contextIndex;
          data.last = false;
          data.first = false;
          if (contextIndex == 0) {
            data.first = true;
          }
          if (contextIndex == context.length - 1) {
            data.last = true;
          }
          result += options.fn(context[contextIndex], {
            data: data
          })
        })
      }
    }
    return result
  } catch(error) {
    return options.fn(error)
  }
}
