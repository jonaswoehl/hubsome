function getSortProperty(item, selector) {
    if (/\./gm.test(selector)) {
        let result = item;
        const split = selector.split(".");
        for (const item of split) {
            result = result[item]
        }
        return result
    }
    return item[selector]
}

function sortByQuery(array, query) {
    try {
        if (/:/gm.test(query)) {
            const [ sortKey, sortMethod ] = query.split(":");
            switch (sortMethod) {
                case "descending":
                    array.sort(function(a, b) {
                        a = getSortProperty(a, sortKey);
                        b = getSortProperty(b, sortKey);
                        if (a > b) {
                            return -1
                        }
                        if (a < b) {
                            return 1
                        }
                        return 0
                    })
                    break;
                case "ascending":
                    array.sort(function(a, b) {
                        a = getSortProperty(a, sortKey);
                        b = getSortProperty(b, sortKey);
                        if (a > b) {
                            return 1
                        }
                        if (a < b) {
                            return -1
                        }
                        return 0
                    })
                    break;
                default:
                    throw "invalid sorting method provided"
            }
        } else {
            array.sort(function(a, b) {
                if (a > b) {
                    return -1
                }
                if (a <b) {
                    return 1
                }
                return 0
            })
        }
        return array
    } catch(error) {
        throw error
    }
}

export {
    sortByQuery
}