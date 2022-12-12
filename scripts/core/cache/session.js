import NodeCache from "node-cache";
const cache = new NodeCache();
import * as database from "../../database/index.js";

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
        cache.set(sessionId, data);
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

function updateCart(resourceUuid, resource, sessionId) {
    return new Promise(async function(resolve, reject) {
        try {
            const cartData = await database.cart.data.getByResource(resource, resourceUuid);
            await database.cart.shared.extendResource(cartData);
            const cacheSession = get(sessionId);
            cacheSession.cart = cartData;
            set(sessionId, cacheSession);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function updateSessionResourceCart(resourceUuid, resource, sessionId) {
    return new Promise(async function(resolve, reject) {
        try {
            const cartData = await database.cart.data.getByResource(resource, resourceUuid);
            await database.cart.shared.extendResource(cartData);
            const cacheSession = get(sessionId);
            cacheSession.session[resource].cart = cartData;
            set(sessionId, cacheSession);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function clearCart(sessionId) {
    try {
        const cacheSession = get(sessionId);
        cacheSession.cart = null;
        cache.set(sessionId, cacheSession);
        return true
    } catch(error) {
        throw error
    }
}

function clearSessionResourceCart(resource, sessionId) {
    try {
        const cacheSession = get(sessionId);
        cacheSession.session[resource].cart = null;
        cache.set(sessionId, cacheSession);
        return true
    } catch(error) {
        throw error
    }
}

function updateSessionResourceChat(resourceUuid, resource, sessionId) {
    return new Promise(async function(resolve, reject) {
        try {
            const chatData = await database.chat.data.getByResource(resourceUuid, resource);
            if (chatData !== null) {
                await database.chat.shared.extend(chatData)            
            }
            const cacheSession = get(sessionId);
            cacheSession.session[resource].chat = chatData;
            set(sessionId, cacheSession);
            resolve();   
        } catch(error) {
            reject(error)
        }
    })
}

export {cache, get, set, clear, clearBySession, clearCart, clearSessionResourceCart, updateCart, updateSessionResourceCart, updateSessionResourceChat}