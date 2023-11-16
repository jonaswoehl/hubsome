

export default function (policyData, resourceData, resource) {
    try {
        if (!policyData[resource]) {
            true
        }
        return policyData[resource].some(function(item) {
            return item.uuid === resourceData.uuid
        })
    } catch(error) {
        throw error
    }
}