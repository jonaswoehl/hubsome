// --------------------------------------------------
// {{#get}}{{/get}} helper
// filter syntax: {{#get filter="[key]:[value], [key2]:[value2], ..."}}{{/get}}
// the order of the filters is important since the filtered array is passed from one filter to the next one
// gets the first item that matches the requested resource and the provided filters
// creates a new context inside
// --------------------------------------------------

import * as shared from "../shared/index.js";

export default function(resource, options) {
    let locals = options.data.root._locals;
    let result = "";
    let context;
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
                // enable the use of booleans by converting them from type "string" to "boolean"
                if (/true|false/g.test(value)) {
                    value = (value === "true")
                }
                // filtering
                context = contextModified.filter(function(item) {
                    return item[key] == value
                })
            }
        }
        if (context.length > 0) {
            result = options.fn(context[0])
        }
    }
    return result
}