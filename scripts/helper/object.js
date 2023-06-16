

export default function(method, object, options) {
    try {
        if (!object) {
            throw "no object provided"
        }
        if (typeof object !== "object") {
            throw "invalid object provided"
        }
        switch (method) {
            case "keys":
                if (options.hash.output) {
                    switch (options.hash.output) {
                        case "length":
                            return Object.keys(object).length
                    }
                }
                return Object.keys(object)
        }

    } catch(error) {
        console.log(error)
        return ""
    }
}