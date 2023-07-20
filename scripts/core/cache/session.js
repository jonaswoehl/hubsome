const cache = new Map();
import * as database from "../../database/index.js";
import { getSessionIdByResource } from "../../session/registry.js";

function get(sessionId, clone) {
    try {
        if (cache.has(sessionId) === false) {
            return null
        }
        return clone !== undefined && clone === true ? structuredClone(cache.get(sessionId)) : cache.get(sessionId)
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
        cache.clear();
        return true
    } catch(error) {
        throw error
    }
}

function clearBySession(sessionId) {
    try {
        cache.delete(sessionId);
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

function updateSessionResourceCart(resourceUuid, resource) {
    return new Promise(async function(resolve, reject) {
        try {
            const sessionId = getSessionIdByResource(resourceUuid);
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

export {
    cache, 
    get, 
    set, 
    clear, 
    clearBySession, 
    clearCart, 
    clearSessionResourceCart, 
    updateCart, 
    updateSessionResourceCart, 
    updateSessionResourceChat
}