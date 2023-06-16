export default function (method, array, options) {
    try {
        switch (method) {
            case "length":
                if (Array.isArray(array)) {
                    return array.length
                } else {
                    return 0
                    throw "input is no array"
                }
                break;
            case "some":
                if (Array.isArray(array)) {
                    if ("key" in options.hash) {
                        return array.some(function (item) {
                            if (options.hash.key in item === false) {
                                throw "key not found"
                            }
                            if ("regex" in options.hash && options.hash.regex === true) {
                                const regex = new RegExp(options.hash.match, "g")
                                return regex.test(item[options.hash.key])
                            }
                            return item[options.hash.key] == options.hash.match
                        })
                    }
                    return array.some(function (item) {
                        return item == options.hash.match
                    })
                }
                break;
            case "filter":
                if (Array.isArray(array)) {
                    const filtered = array.filter(function(item) {
                        return item[options.hash.key] === options.hash.match
                    });
                    if ("index" in options.hash) {
                        if (filtered.length < options.hash.index + 1) {
                            throw "array length smaller than index"
                        }
                        return filtered[options.hash.index]
                    }
                    return filtered
                }
                break;
            case "findIndex":
                if (Array.isArray(array)) {
                    return array.findIndex(function (item) {
                        return item == options.hash.match
                    })
                }
                break;
            case "includes":
                if (Array.isArray(array)) {
                    return array.includes(options.hash.match)
                } else {
                    throw "input is not array"
                }
                break;
            case "from":
                array = [...arguments].slice(1, -1);
                options = arguments[arguments.length -1];
                return array
                break;
        }
    } catch (error) {
        return error
    }
}
