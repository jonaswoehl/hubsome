/**
 * 
 * @param {import("@hubsome/types").Global} globalItem 
 * @returns {Promise<import("@hubsome/types").Global>}
 */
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