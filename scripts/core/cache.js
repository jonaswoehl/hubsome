import { cache as cacheFrontend } from "../../routes/frontend/index.js";
import * as shared from "../shared/index.js";

function clearFrontend() {
    return new Promise(function(resolve, reject) {
       try {
            cacheFrontend.flushAll();
            resolve();
        } catch(error) {
            reject(error);
        }
    })
}

function clearFrontendBySession(sessionId) {
    return new Promise(function(resolve, reject) {
        try {
            cacheFrontend.del(sessionId);
            resolve();
        } catch(error) {
            reject(error)
        }
    })
}

function get(sessionId) {
    return new Promise(function(resolve, reject) {
        try {
            const cache = cacheFrontend.get(sessionId);
            if (cache == undefined) {
                throw `no cache for session_id ${sessionId}`
            }
            resolve(cache) 
        } catch(error) {
            reject(error)
        }
    })
}

export {clearFrontend, clearFrontendBySession, get}