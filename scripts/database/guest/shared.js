/**
 * 
 * @param {import("@hubsome/types").Guest} guestItem 
 * @returns {Promise<import("@hubsome/types").Guest>}
 */
async function extend (guestItem) {
    try {
        guestItem._resource = "guest";
        return guestItem
    } catch(error) {
        throw error
    }
}

export {
    extend
}