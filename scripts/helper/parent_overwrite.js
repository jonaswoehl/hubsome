import { core as cacheCore } from "../core/cache/index.js"

export default function(key, options) {
    try {
        let context = this;
        if (options.hash.resource) {
            context = options.hash.resource
        }
        if (context.version) {
            return true
        }
        if (!context.parent) {
            return true
        }
        return context[key] !== context.parent[key]
    } catch(error) {
        return false
    }
}