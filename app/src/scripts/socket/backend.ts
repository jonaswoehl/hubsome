import type {
    ResourceTable,
    ResourceUUID,
    SocketClient,
    EditorCard
} from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import file from "@src/scripts/file/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";

export default function (
    socket: SocketClient,
    sessionData: SocketClient["session"]
) {
    function getUserUuid(): ResourceUUID {
        const userUuid = sessionData.data?.user?.uuid;
        if (!userUuid) {
            throw "no signed in user found for this socket session";
        }
        return userUuid;
    }

    // enrollment/management of passkeys for the signed in backend user
    socket.on("passkey/registration-options", async (data, callback) => {
        try {
            callback({
                status: "success",
                data: await hook["passkey/registration/options"]("user", getUserUuid())
            });
        } catch (error) {
            callback({
                status: "error",
                error
            });
        }
    });

    socket.on("passkey/registration-verify", async (data: { challenge: string, credential: any, name?: string | null }, callback) => {
        try {
            const { challenge, credential, name } = data;
            callback({
                status: "success",
                data: await hook["passkey/registration/verify"](
                    "user",
                    getUserUuid(),
                    challenge,
                    credential,
                    name
                )
            });
        } catch (error) {
            callback({
                status: "error",
                error
            });
        }
    });

    socket.on("editor/get-cards", (callback) => {
        const cards: EditorCard[] = [
            {
                type: "markdown-wysiwyg",
                kind: "text",
                title: "Markdown WYSIWYG",
                editable: true
            },
            {
                type: "markdown",
                kind: "text",
                title: "Markdown",
                editable: true
            },
            {
                type: "html",
                kind: "code",
                title: "HTML",
                editable: true
            },
            {
                type: "css",
                kind: "code",
                title: "CSS",
                editable: true
            },
            {
                type: "js",
                kind: "code",
                title: "Javscript",
                editable: true
            },
            {
                type: "json",
                kind: "code",
                title: "JSON",
                editable: true
            },
            {
                type: "mermaid",
                kind: "visual",
                title: "Mermaid Diagramm",
                editable: true
            },
            {
                type: "separator",
                kind: "element",
                title: "Separator",
                editable: false
            }
        ]
        callback(cards)
    })

    socket.on("editor/raw", async function (data, callback) {
        try {
            const { resource, uuid, property } = data as {
                resource: ResourceTable;
                uuid: ResourceUUID;
                property: string;
            };
            const sessionCache = core.cache.session.get(
                socket.session.session_id,
                "backend",
                false
            );
            if (!sessionCache) {
                throw `no cache for session ${socket.session.session_id} found`;
            }
            const resourceData = sessionCache[resource]?.find(
                (item) => item.uuid === uuid
            );
            if (!resourceData) {
                throw `can not find ${resource} with uuid ${uuid}`;
            }
            callback({
                status: "success",
                data: resourceData[property]
            });
        } catch (error) {
            callback({
                status: "error",
                error
            });
        }
    });

    // download of file(s) as archive
    socket.on("backend/file/download", async function (data) {
        try {
            if (data.batch == true) {
                // download of multiple files at once
                if (data.archive == true) {
                    // create a .zip containing all files in the original folder structure
                    // file uuids are expected as an array
                    let buffer = await file.archive.create(
                        data.resource,
                        "buffer"
                    );
                    socket.emit("backend/file/download", {
                        status: "success",
                        buffer: buffer
                    });
                } else {
                    // TO DO, e.g. all files independently
                }
            } else {
                // file uuid is expected as string
                if (data.type == "directory") {
                    // if the requested file item is a directory, a .zip archive is compiled recursively
                    // get the data of the requested directory
                    const fileData = await database.file.data.get(
                        data.file_uuid
                    );
                    if (!fileData) {
                        throw `file with uuid ${data.file_uuid} not found`;
                    }
                    // create the zip
                    let buffer = await file.archive.create(
                        [fileData.uuid],
                        "buffer"
                    );
                    socket.emit("backend/file/download", {
                        status: "success",
                        buffer: buffer,
                        name: fileData.name,
                        extension: ".zip"
                    });
                } else {
                    // returns a raw buffer for the requested file uuid
                    let fileReadData = await file.system.read(data.file_uuid);
                    socket.emit("backend/file/download", {
                        status: "success",
                        buffer: fileReadData.buffer,
                        name: fileReadData.name,
                        extension: fileReadData.extension
                    });
                }
            }
        } catch (error) {
            socket.emit("backend/file/download", {
                status: "error",
                error: error
            });
        }
    });
}