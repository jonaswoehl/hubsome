/**
 *
 * @param {*} data
 * @param {string} query
 * @param {object} [options]
 * @param {string} [options.query_separator]
 * @returns
 */
function filterByQuery(data, query, options) {
    try {
        if (!data) {
            throw "invalid data";
        }
        if (!query) {
            throw "missing query";
        }
        if (!Array.isArray(data)) {
            data = [data];
        }
        // strip away the whitespaces and get multiple filter options if present
        const filterItems = query.split(
            options?.query_separator ?? /,(?=[^,].*:)/gm
        );
        // check if multiple filter options where found
        if (filterItems.length > 0) {
            // filter for each filter option one by one
            // the order of the filter queries matters
            for (const item of filterItems) {
                filterContext(data, item);
            }
        } else {
            // only filter once
            filterContext(data, query);
        }

        /**
         * shared function that applies the detected filter
         * @param {any[]} contextModified
         * @param {string} filterQuery
         */
        function filterContext(contextModified, filterQuery) {
            // get each key and value of the individual filter query
            let method;
            const regexMethod = /^(?!TYPE_)[A-Z].*?(?=\()/gm;
            if (regexMethod.test(filterQuery)) {
                method = filterQuery.match(regexMethod)?.[0].toLowerCase();
                filterQuery = filterQuery
                    .replace(regexMethod, "")
                    .replace(/^\(|\)$/gm, "");
            }
            /** @type {string | null} */
            let operand = null;
            for (const item of [
                ":REGEX:",
                "<:",
                "<",
                ">:",
                ">",
                "!::",
                "!:",
                "::",
                ":"
            ]) {
                if (filterQuery.includes(item)) {
                    operand = item;
                    break;
                }
            }
            if (!operand) {
                throw `no operand found in filter query ${filterQuery}`;
            }

            let [key, value] = filterQuery.split(operand);
            switch (value) {
                case "true":
                case "false":
                    if (/true|false/g.test(value)) {
                        value = value === "true";
                    }
                    break;
                case "null":
                    value = null;
                    break;
            }
            const itemType = [];
            const regexType = /(?<=TYPE_).*?(?=\()/gm;
            if (regexType.test(key)) {
                itemType.push(
                    key
                        .match(regexType)?.[0]
                        .toLowerCase()
                        .replace(/^\(|\)$/gm, "")
                );
                key = key.match(/(?<=\().*?(?=\))/gm)?.[0] ?? "";
            } else {
                itemType.push(null);
            }
            if (regexType.test(value)) {
                itemType.push(
                    value
                        .match(regexType)?.[0]
                        .toLowerCase()
                        .replace(/^\(|\)$/gm, "")
                );
                value = value.match(/(?<=\().*?(?=\))/gm)?.[0] ?? "";
            } else {
                itemType.push(null);
            }
            // enable the use of booleans by converting them from type "string" to "boolean"
            let level = null;
            if (/\./g.test(key)) {
                level = key.split(".");
                applyFilter(contextModified, level);
            } else {
                applyFilter(contextModified, key);
            }

            /**
             *
             * @param {any[]} contextModified
             * @param {string[] | string} key
             */
            function applyFilter(contextModified, key) {
                // filtering
                data = contextModified.filter(function (item) {
                    if (
                        Array.isArray(key) &&
                        typeof item[key[0]] === "object"
                    ) {
                        // ----------
                        // multi dimensional filters
                        // ----------
                        try {
                            let object = item[key[0]];
                            // start with an offset of one index since the [0] is the identifier of the root object
                            for (const keyItem of key.slice(1)) {
                                // check if the current level is present as object key in the current iteration
                                if (method && Array.isArray(object)) {
                                    switch (method) {
                                        case "some":
                                            return object.some(function (item) {
                                                return item[keyItem] == value;
                                            });
                                    }
                                }
                                if (keyItem in object) {
                                    // overwrite the root object for the next iteration step
                                    object = object[keyItem];
                                } else {
                                    // exit the iterations to return false for the filter item
                                    throw "not found";
                                }
                            }
                            // when all keys where processed, the array item can be marked as true to remain in the filter
                            return processResult(object, value);
                        } catch (error) {
                            // an error was thrown which means that the filter does not apply, so "false" can be returned
                            return false;
                        }
                    } else {
                        // ----------
                        // one dimensional filter
                        // ----------
                        return processResult(item[key], value);
                    }

                    /**
                     *
                     * @param {*} item
                     * @param {*} [value]
                     * @returns {boolean} returns the result of the operand operation
                     */
                    function processResult(item, value) {
                        if (value === undefined) {
                            return true;
                        }
                        const [keyType, valueType] = itemType;
                        if (keyType) {
                            switch (keyType) {
                                case "date":
                                    item = new Date(item);
                                    break;
                                case "int":
                                    item = parseInt(item);
                                    break;
                            }
                        }
                        if (valueType) {
                            switch (valueType) {
                                case "date":
                                    value = new Date(value);
                                    break;
                                case "int":
                                    value = parseInt(value);
                                    break;
                            }
                        }
                        switch (operand) {
                            case ":REGEX:":
                                const regex = new RegExp(value, "gm");
                                return regex.test(item);
                            case ":":
                                return item == value;
                            case "::":
                                return item === value;
                            case ">":
                                return item > value;
                            case "<":
                                return item < value;
                            case ">:":
                                return item >= value;
                            case "<:":
                                return item <= value;
                            case "!:":
                                return item != value;
                            case "!::":
                                return item !== value;
                            default:
                                throw "no operand found";
                        }
                    }
                });
            }
        }
        return data.length > 0 ? data : null;
    } catch (error) {
        throw error;
    }
}

function removeCircularReferences(object, replacer) {
    "use strict";

    // Make a deep copy of an object or array, assuring that there is at most
    // one instance of each object or array in the resulting structure. The
    // duplicate references (which might be forming cycles) are replaced with
    // an object of the form

    //      {"$ref": PATH}

    // where the PATH is a JSONPath string that locates the first occurance.

    // So,

    //      var a = [];
    //      a[0] = a;
    //      return JSON.stringify(JSON.decycle(a));

    // produces the string '[{"$ref":"$"}]'.

    // If a replacer function is provided, then it will be called for each value.
    // A replacer function receives a value and returns a replacement value.

    // JSONPath is used to locate the unique object. $ indicates the top level of
    // the object or array. [NUMBER] or [STRING] indicates a child element or
    // property.

    var objects = new WeakMap(); // object to path mappings

    return (function derez(value, path) {
        // The derez function recurses through the object, producing the deep copy.
        var old_path; // The path of an earlier occurance of value
        var nu; // The new object or array
        // If a replacer function was provided, then call it to get a replacement value.
        if (replacer !== undefined) {
            value = replacer(value);
        }
        // typeof null === "object", so go on if this value is really an object but not
        // one of the weird builtin objects.
        if (
            typeof value === "object" &&
            value !== null &&
            !(value instanceof Boolean) &&
            !(value instanceof Date) &&
            !(value instanceof Number) &&
            !(value instanceof RegExp) &&
            !(value instanceof String)
        ) {
            // If the value is an object or array, look to see if we have already
            // encountered it. If so, return a {"$ref":PATH} object. This uses an
            // ES6 WeakMap.
            old_path = objects.get(value);
            if (old_path !== undefined) {
                return { $ref: old_path };
            }
            // Otherwise, accumulate the unique value and its path.
            objects.set(value, path);
            // If it is an array, replicate the array.
            if (Array.isArray(value)) {
                nu = [];
                value.forEach(function (element, i) {
                    nu[i] = derez(element, path + "[" + i + "]");
                });
            } else {
                // If it is an object, replicate the object.
                nu = {};
                Object.keys(value).forEach(function (name) {
                    nu[name] = derez(
                        value[name],
                        path + "[" + JSON.stringify(name) + "]"
                    );
                });
            }
            return nu;
        }
        return value;
    })(object, "$");
}

function retrocycle($) {
    "use strict";
    // Restore an object that was reduced by decycle. Members whose values are
    // objects of the form
    //      {$ref: PATH}
    // are replaced with references to the value found by the PATH. This will
    // restore cycles. The object will be mutated.

    // The eval function is used to locate the values described by a PATH. The
    // root object is kept in a $ variable. A regular expression is used to
    // assure that the PATH is extremely well formed. The regexp contains nested
    // * quantifiers. That has been known to have extremely bad performance
    // problems on some browsers for very long strings. A PATH is expected to be
    // reasonably short. A PATH is allowed to belong to a very restricted subset of
    // Goessner's JSONPath.

    // So,
    //      var s = '[{"$ref":"$"}]';
    //      return JSON.retrocycle(JSON.parse(s));
    // produces an array containing a single element which is the array itself.

    var px =
        /^\$(?:\[(?:\d+|"(?:[^\\"\u0000-\u001f]|\\(?:[\\"\/bfnrt]|u[0-9a-zA-Z]{4}))*")\])*$/;

    (function rez(value) {
        // The rez function walks recursively through the object looking for $ref
        // properties. When it finds one that has a value that is a path, then it
        // replaces the $ref object with a reference to the value that is found by
        // the path.

        if (value && typeof value === "object") {
            if (Array.isArray(value)) {
                value.forEach(function (element, i) {
                    if (typeof element === "object" && element !== null) {
                        var path = element.$ref;
                        if (typeof path === "string" && px.test(path)) {
                            value[i] = eval(path);
                        } else {
                            rez(element);
                        }
                    }
                });
            } else {
                Object.keys(value).forEach(function (name) {
                    var item = value[name];
                    if (typeof item === "object" && item !== null) {
                        var path = item.$ref;
                        if (typeof path === "string" && px.test(path)) {
                            value[name] = eval(path);
                        } else {
                            rez(item);
                        }
                    }
                });
            }
        }
    })($);
    return $;
}

export { filterByQuery, removeCircularReferences };
