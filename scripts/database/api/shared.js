function extend(apiItem) {
    try {
        apiItem.config = apiItem.config && apiItem.config !== "" ? JSON.parse(apiItem.config) : null;
    } catch(error) {
        throw error
    }
}

export {
    extend
}