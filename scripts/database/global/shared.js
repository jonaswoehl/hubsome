async function extend (globalItem) {
    try {
        globalItem._resource = "global";
        return globalItem
    } catch(error) {
        throw error
    }
}

export {
    extend
}