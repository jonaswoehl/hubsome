// --------------------------------------------------
// {{#get}}{{/get}} helper
// filter syntax: {{#get filter="[key]:[value], [key2]:[value2], ..."}}{{/get}}
// the order of the filters is important since the filtered array is passed from one filter to the next one
// gets the first item that matches the requested resource and the provided filters
// creates a new context inside
// --------------------------------------------------
import expressHandlebars from "express-handlebars";
const handlebars = expressHandlebars.create().handlebars;

export default function(resource, options) {
    try {
        // create a handlebars frame to provide additional data inside the {{#get}}{{/get}} helper
        let data;
        if (options.data) {
            data = handlebars.createFrame(options.data);
        }
        let locals = {};
        // also process cases where no "_locals" object is present (e.g. when the helper was called via engine.frontend().renderView()) where there is no res.locals context
        if (typeof options == "object" && "data" in options && "root" in options.data) {
            if ("_locals" in options.data.root) {
                locals = options.data.root._locals
            } else {
                locals = options.data.root
            }
        }
        // resource="[RESOURCE]" may be provided when calling the helper to overwrite the resource given as first parameter
        // this may improve the readability of the helper
        if ("resource" in options.hash) {
            resource = options.hash.resource;
            // pass information about the retreived context from the get helper
        }
        let result = "";
        let context;
        // ----------
        // nested resource input
        // ----------
        if (/\./g.test(resource)) {
            context = {...locals};
            const level = resource.split(".");
            level.map(function(levelItem) {
                context !== null && levelItem in context ? context = context[levelItem] : context = null
            })
        }
        // make sure to get the resource from the right place by implementing fallbacks
        if (resource in locals) {
            // resource is not assigned to a particular resource (e.g. member or user)
            context = [...locals[resource]]
        } else if ("member" in locals && resource in locals.member) {
            // resource is assigned to member
            context = [...locals.member[resource]]
        } else if ("advisor" in locals && resource in locals.advisor) {
            // resource is assigned to advisor
            context = [...locals.advisor[resource]]
        } else if ("user" in locals && resource in locals.user) {
            // resource is assigned to advisor
            context = [...locals.user[resource]]
        }
        // e.g. used by the media helper to detect the right resource
        data.context = resource;
        if (Array.isArray(context)) {
            if ("filter" in options.hash) {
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
                    let components = filterQuery.replace(/,|\s/g, "").split(":");
                    let key = components[0];
                    let value = components[1];
                    if (/\./g.test(key)) {
                        let level = key.split(".");
                        applyFilter(contextModified, level);
                    } else {
                        // enable the use of booleans by converting them from type "string" to "boolean"
                        if (/true|false/g.test(value)) {
                            value = (value === "true")
                        }
                        applyFilter(contextModified, key);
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
            if (context.length > 0) {
                result = options.fn(context[0], {
                    data: data
                })
            } else {
                result = options.inverse(this)
            }
        }
        return result
    } catch(error) {
        return ""
    }
}