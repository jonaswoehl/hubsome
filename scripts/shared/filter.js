function filterByQuery(data, query) {
    try {
        if (!data) {
            throw "invalid data"
        }
        if (!query) {
            throw "missing query"
        }
        // strip away the whitespaces and get multiple filter options if present
        const filterItems = query.split(",");
        // check if multiple filter options where found
        if (filterItems.length > 0) {
            // filter for each filter option one by one
            // the order of the filter queries matters
            for (const item of filterItems) {
                filterContext(data, item)
            }
        } else {
            // only filter once
            filterContext(data, query)
        }
        // shared function that applies the detected filter
        function filterContext(contextModified, filterQuery) {
            // get each key and value of the individual filter query
            let method;
            const regexMethod = /^(?!TYPE_)[A-Z].*?(?=\()/gm;
            if (regexMethod.test(filterQuery)) {
                method = filterQuery.match(regexMethod)[0].toLowerCase();
                filterQuery = filterQuery.replace(regexMethod, "").replace(/^\(|\)$/gm, "");
            }
            let operand;
            for (const item of ["<:", "<", ">:", ">", "!::", "!:", "::", ":"]) {
                if (filterQuery.includes(item)) {
                    operand = item;
                    break;
                }
            }
            let [ key, value ] = filterQuery.split(operand);
            if (/true|false/g.test(value)) {
                value = (value === "true")
            }
            const itemType = [];
            const regexType = /(?<=TYPE_).*?(?=\()/gm;
            if (regexType.test(key)) {
                itemType.push(key.match(regexType)[0].toLowerCase().replace(/^\(|\)$/gm, ""));
                key = key.match(/(?<=\().*?(?=\))/gm)[0]

            } else {
                itemType.push(null)
            }
            if (regexType.test(value)) {
                itemType.push(value.match(regexType)[0].toLowerCase().replace(/^\(|\)$/gm, ""));
                value = value.match(/(?<=\().*?(?=\))/gm)[0]

            } else {
                itemType.push(null)
            }
            // enable the use of booleans by converting them from type "string" to "boolean"
            let level = null;
            if (/\./g.test(key)) {
                level = key.split(".");
                applyFilter(contextModified, level)
            } else {
                applyFilter(contextModified, key)
            }

            function applyFilter(contextModified, key) {
                // filtering
                data = contextModified.filter(function (item) {
                    if (Array.isArray(key) && typeof item[key[0]] === "object") {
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
                                            return object.some(function(item) {
                                                return item[keyItem] == value
                                            })
                                    }
                                }
                                if (keyItem in object) {
                                    // overwrite the root object for the next iteration step
                                    object = object[keyItem]
                                } else {
                                    // exit the iterations to return false for the filter item
                                    throw "not found"
                                }

                            }
                            // when all keys where processed, the array item can be marked as true to remain in the filter
                            return processResult(object, value)
                        } catch (error) {
                            // an error was thrown which means that the filter does not apply, so "false" can be returned
                            return false
                        }
                    } else {
                        // ----------
                        // one dimensional filter
                        // ----------
                        return processResult(item[key], value)
                    }

                    function processResult(item, value) {
                        if (value === undefined) {
                            return true
                        }
                        const [ keyType, valueType ] = itemType;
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
                            case ":":
                                return item == value
                            case "::":
                                return item === value
                            case ">":
                                return item > value
                            case "<":
                                return item < value
                            case ">:":
                                return item >= value
                            case "<:":
                                return item <= value
                            case "!:":
                                return item != value
                            case "!::":
                                return item !== value
                            default:
                                throw "no operand found"
                        }
                    }

                })
            }
        }
        return data.length > 0 ? data : null
    } catch(error) {
        console.log(error)
        throw error
    }
}

export {
    filterByQuery
}