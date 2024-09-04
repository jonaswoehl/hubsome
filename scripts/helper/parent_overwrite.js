import { core as cacheCore } from "../core/cache/index.js"

export default function(key, options) {
    try {
        let context = this;
        if (options.hash.resource) {
            context = options.hash.resource
        }
        const { 
            _resource: resource, 
            parent 
        } = context;
        if (context.version) {
            return true
        }
        if (!parent) {
            throw "has no parent"
        }
        if (!resource) {
            throw "no resource provided"
        }
        return context[key] !== parent[key]
    } catch(error) {
        console.log(error)
        return false
    }
}