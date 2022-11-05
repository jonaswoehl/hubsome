export default function(method, input, options) {
    try {
        let result;
        switch (method) {
            case "round":
                if ("decimal" in options.hash === false) {
                    throw 'missing "decimal" parameter'
                }
                if (typeof input === "string") {
                    input = parseInt(input)
                }
                result = input.toFixed(options.hash.decimal)
                break;
        }
        return result
    } catch(error) {
        console.log(`error at "math" helper: ${error}`) 
        return error
    }
}