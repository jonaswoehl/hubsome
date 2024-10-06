import * as core from "../core/index.js";
import * as database from "../database/index.js";
import * as shared from "../shared/index.js";
import * as extension from "../extension/index.js";

export default async function (socket, sessionData) {
    // add the socket to a room identified by the session id to allow communication outside of this scope
    socket.join(sessionData.session_id);
    /**
     * 
     * @returns 
     */
    function getSessionMember() {
        return new Promise(async function (resolve, reject) {
            try {
                if ("member" in sessionData.data) {
                    const member = await database.member.data.get(sessionData.data.member.uuid);
                    resolve(member)
                } else {
                    resolve(null)
                }
            } catch (error) {
                reject(error)
            }
        })
    }
    /**
     * 
     * @returns 
     */
    function getSessionAdvisor() {
        return new Promise(async function (resolve, reject) {
            try {
                if ("advisor" in sessionData.data) {
                    const advisor = await database.advisor.data.get(sessionData.data.advisor.uuid);
                    resolve(advisor)
                } else {
                    resolve(null)
                }
            } catch (error) {
                reject(error)
            }
        })
    }
    /**
     * 
     * @returns an object containing the detected resource and its uuid
     */
    function getSessionResource() {
        return new Promise(async function (resolve, reject) {
            let resource = null;
            let resourceUuid = null;
            try {
                const member = await getSessionMember();
                if (member == null) {
                    throw "no session member found"
                }
                resource = "member";
                resourceUuid = member.uuid;
            } catch (error) {
                // to do
            }
            try {
                const advisor = await getSessionAdvisor();
                if (advisor == null) {
                    throw "no session advisor found"
                }
                resource = "advisor";
                resourceUuid = advisor.uuid;
            } catch (error) {
                // to do
            }
            // return the detected resource
            if (resource !== null && resourceUuid !== null) {
                resolve({
                    resource: resource,
                    uuid: resourceUuid
                })
            } else {
                resolve(null)
            }
        })
    }
    // --------------------------------------------------
    // routes
    // --------------------------------------------------
    socket.on("advisor/config/get", async function (callback) {
        try {
            const advisor = await getSessionAdvisor();
            const config = await database.advisor.config.getCustom(advisor.uuid);
            callback({
                status: "success",
                config: config
            })
        } catch (error) {
            callback("advisor/config/get", {
                status: "error",
                error: error
            })
        }
    })
    socket.on("advisor/config/update", async function (data, callback) {
        try {
            const advisor = await getSessionAdvisor();
            if (typeof data == "object") {
                await database.advisor.config.updateCustom(data, advisor.uuid);
            };
            callback({
                status: "success"
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    })
    socket.on("advisor/config/reset", async function (data, callback) {
        try {
            const advisor = await getSessionAdvisor();
            await database.advisor.config.resetCustom(advisor.uuid);
            callback({
                status: "success"
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    })
    socket.on("member/config/get", async function () {
        try {
            const member = await getSessionMember();
            const config = await database.member.config.getCustom(member.uuid);
            socket.emit("member/config/get", {
                status: "success",
                config: config
            })
        } catch (error) {
            socket.emit("member/config/get", {
                status: "error",
                error: error
            })
        }
    })
    socket.on("member/config/update", async function (data) {
        try {
            const member = await getSessionMember();
            if (typeof data == "object") {
                await database.member.config.updateCustom(data, member.uuid);
            };
            socket.emit("member/config/update", {
                status: "success"
            })
        } catch (error) {
            socket.emit("member/config/update", {
                status: "error",
                error: error
            })
        }
    })
}
