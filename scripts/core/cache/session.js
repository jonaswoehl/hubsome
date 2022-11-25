import NodeCache from "node-cache";
const cache = new NodeCache();

function get(sessionId) {
    try {
        const cacheSession = cache.get(sessionId);
        if (cacheSession === undefined) {
            return null
        } else {
            return cacheSession
        }
    } catch(error) {
        throw error
    }
}

function set(sessionId, data) {
    try {
        cache.set(sessionId, data)
        return true
    } catch(error) {
        throw error
    }
}

function clear() {
    try {
        cache.flushAll();
        return true
    } catch(error) {
        throw error
    }
}

function clearBySession(sessionId) {
    try {
        cache.del(sessionId);
        return true
    } catch(error) {
        throw error
    }
}

export {cache, get, set, clear, clearBySession}