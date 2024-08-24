function compareRecursive(blueprint, object) {
    try {
        if (typeof blueprint !== "object") {
            return true
        }
        if (typeof blueprint !== typeof object) {
            throw `type of blueprint not matching original`
        }
        for (const key in blueprint) {
            if (typeof blueprint[key] !== typeof object[key]) {
                throw `typeof blueprint not matching typeof object at key ${key}`
            }
            compareRecursive(blueprint[key], object[key])
        }
        return true
    } catch(error) {
        return false
    }
}

export {
    compareRecursive
}