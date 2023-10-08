import * as core from "../core/index.js";
import * as database from "../database/index.js";
import * as shared from "../shared/index.js";
import * as route from "../route/index.js";
import * as extension from "../extension/index.js";
import * as theme from "../theme/index.js";
import hook from "../hook/index.js";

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
    socket.on("member/config/email/update/all/update", async function (data) {
        try {
            const member = await getSessionMember();
            const memberConfig = await database.member.config.get(member.uuid);
            if (data === false) {
                for (let key in memberConfig.email.update) {
                    memberConfig.email.update[key] = false
                }
            }
            memberConfig.email.update.all = data;
            await database.member.config.update(member.uuid, memberConfig);
            socket.emit("member/config/email/update/all/update", {
                status: "success"
            })
        } catch (error) {
            socket.emit("member/config/email/update/all/update", {
                status: "error",
                error: error
            })
        }
    })
    socket.on("member/config/email/update/inquiry/update", async function (data) {
        try {
            const member = await getSessionMember();
            const memberConfig = await database.member.config.get(member.uuid);
            memberConfig.email.update.inquiry = data;
            await database.member.config.update(member.uuid, memberConfig);
            socket.emit("member/config/email/update/inquiry/update", {
                status: "success"
            })
        } catch (error) {
            socket.emit("member/config/email/update/inquiry/update", {
                status: "error",
                error: error
            })
        }
    })
    socket.on("member/config/email/update/share/update", async function (data) {
        try {
            const member = await getSessionMember();
            const memberConfig = await database.member.config.get(member.uuid);
            memberConfig.email.update.share = data;
            await database.member.config.update(member.uuid, memberConfig);
            socket.emit("member/config/email/update/share/update", {
                status: "success"
            })
        } catch (error) {
            socket.emit("member/config/email/update/share/update", {
                status: "error",
                error: error
            })
        }
    })

    // --------------------------------------------------
    // chats
    // --------------------------------------------------
    socket.on("chat/create", async function (callback) {
        try {
            const sessionResource = await getSessionResource();
            const chatUuid = shared.uuid.create();
            await database.chat.data.create(chatUuid, sessionResource.resource, sessionResource.uuid);
            await database.chat.data.setActive(chatUuid, true);
            socket.join(`chat/${chatUuid}`);
            callback({
                status: "success",
                uuid: chatUuid
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    })
    socket.on("chat/request", async function (data) {
        try {
            if ("chat_uuid" in data == false) {
                throw "no chat uuid provided"
            }
            const chatUuid = data.chat_uuid;
            const sessionResource = await getSessionResource();
            const permission = await database.chat.data.validateResource(chatUuid, sessionResource.resource, sessionResource.uuid);
            if (permission == false) {
                throw "permission denied"
            }
            const messageUuid = shared.uuid.create();
            await database.message.data.create(sessionResource.uuid, sessionResource.resource, data.message, messageUuid);
            await database.chatHasResource.message.create(chatUuid, messageUuid);
            const message = await database.message.data.get(messageUuid);
            socket.join(`chat/${chatUuid}`);
            socket.to(`chat/${chatUuid}`).emit(`chat/${chatUuid}`, {
                status: "success",
                data: message
            })
            socket.emit("chat/request", {
                status: "success"
            });
        } catch (error) {
            socket.emit("chat/request", {
                status: "error",
                error: error
            })
        }
    })
    socket.on("chat/response", async function (data, callback) {
        try {
            if ("chat_uuid" in data == false) {
                throw "no chat uuid provided"
            }
            const chatUuid = data.chat_uuid;
            const messageUuid = shared.uuid.create();
            await database.message.data.create(data.advisor_uuid, "advisor", data.message, messageUuid);
            await database.chatHasResource.message.create(chatUuid, messageUuid);
            const message = await database.message.data.get(messageUuid);
            socket.join(`chat/${chatUuid}`);
            socket.to(`chat/${chatUuid}`).emit(`chat/${chatUuid}`, {
                status: "success",
                data: message
            })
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

    socket.on("chat/room/connect", function (data, callback) {
        try {
            socket.join(`chat/${data.chat_uuid}`);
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

    // --------------------------------------------------
    // inquiries
    // --------------------------------------------------
    socket.on("inquiry/create", async function (data) {
        try {
            const sessionResource = await getSessionResource();
            if (sessionResource == null) {
                throw "no session resource found"
            }
            const uuid = shared.uuid.create();
            await database.inquiry.data.create(data.title, null, "open", uuid);
            await database.inquiryHasResource[sessionResource.resource].update({
                inquiry_uuid: uuid,
                resource: [sessionResource.uuid],
                config: null
            })
            socket.emit("inquiry/create", {
                status: "success"
            })
        } catch (error) {
            socket.emit("inquiry/create", {
                status: "error",
                error: error
            })
        }
    });

    socket.on("inquiry/reply", async function (data, callback) {
        try {
            const sessionResource = await getSessionResource();
            if (resource == null) {
                throw "no resource found in session"
            }
            const messageUuid = shared.uuid.create();
            await database.message.data.create(sessionResource.uuid, sessionResource.resource, data.message, messageUuid);
            await database.inquiryHasResource.message.create(data.inquiry_uuid, data.message);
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

    // --------------------------------------------------
    // cookie
    // --------------------------------------------------
    socket.on("cookie/consent", async function (data, callback) {
        try {
            await database.session.data.updateCookieConsent(sessionData.session_id, data.consent);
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
    
    // --------------------------------------------------
    // extensions
    // --------------------------------------------------
    socket.on("extension", async function (data, callback) {
        try {
            const extensionRoot = await extension.get(data.id);
            const cacheSession = core.cache.session.get(sessionData.session_id, "frontend", true);
            const extensionContext = await core.context.extension.get(data.id, sessionData.session_id);
            // execute the method
            let async = false;
            if ("async" in data) {
                async = data.async;
            } else {
                try {
                    async = extensionRoot[data.method]() instanceof Promise;
                } catch (error) { };
            };
            const extensionResponse = async ? await extensionRoot[data.method]("options" in data ? data.options : null, cacheSession, extensionContext) : extensionRoot[data.method]("options" in data ? data.options : null, cacheSession, extensionContext);
            callback({
                status: "success",
                data: extensionResponse
            })
        } catch (error) {
            callback({
                status: "error",
                error: error
            })
        }
    })
}
