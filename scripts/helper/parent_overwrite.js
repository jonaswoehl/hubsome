import { core as cacheCore } from "../core/cache/index.js"

export default function(key, options) {
    try {
        let context = this;
        if (options.hash.resource) {
            context = options.hash.resource
        }
        const { 
            uuid, 
            _resource: resource, 
            parent 
        } = context;
        if (!parent) {
            throw "has no parent"
        }
        if (!resource) {
            throw "no resource provided"
        }
        const cacheOriginal = cacheCore.get("_original");
        console.log(cacheOriginal)
        const resourceOriginal = cacheOriginal[resource].find(function(item) {
            return item.uuid === uuid
        })
        if (resourceOriginal[key] === context[key]) {
            return false
        } else {
            return true
        }
    } catch(error) {
        console.log(error)
        return false
    }
}