const socketFrontend = io("/");

const chat = document.querySelector(".chat");
if (chat) {
    try {
        const chatUuid = chat.dataset.uuid;
        connectToRoom(chatUuid);
        socketFrontend.on(`chat/${chatUuid}`, async function(response) {
            console.log(response)
            if (response.status === "success") {
                displayMessageNotification(response.data)
                 await renderConversation(chatUuid);
            }
        }) 
    } catch(error) {
        console.log(error)
    }

    function renderConversation(chatUuid) {
        return new Promise(function(resolve, reject) {
            socket.emit("backend/render/chat/conversation", {
                chat_uuid: chatUuid
            });
            socket.on("backend/render/chat/conversation", function(response) {
                if (response.status === "success") {
                    const insertHtml = document.createRange().createContextualFragment(response.data);
                    const conversation = chat.querySelector(".conversation");
                    conversation.innerHTML = "";
                    conversation.appendChild(insertHtml)
                    resolve()
                } else {
                    reject(response.error)
                }
                socket.off("backend/render/chat/conversation")
            })
        })
    }
    async function displayMessageNotification(conversationItem) {
        try {
            await getNotificationPermission();
            const notification = new Notification(`Neue Nachricht von ${conversationItem.sender.data.first_name} ${conversationItem.sender.data.last_name}`, {
                body: conversationItem.message
            })
        } catch(error) {
            console.log(error)
        }

    }

    /**
     * 
     * @returns resolves when the permission was granted
     */
    function getNotificationPermission() {
        return new Promise(function(resolve, reject) {
            try {
                if ("Notification" in window == false) {
                    throw "browser does not support notifications"
                }
                if (Notification.permission === "granted") {
                    resolve()
                }
                if (Notification.permission !== "denied") {
                    Notification.requestPermission().then(function(permission) {
                        if (permission === "granted") {
                            resolve()
                        }
                    })
                }  
            } catch(error) {
                reject(error)
            }
          
        })
    }

    /**
     * 
     * @param {String} chatUuid 
     * @returns resolves when the connection was established successfully
     */
    function connectToRoom(chatUuid) {
        return new Promise(function(resolve, reject) {
            socketFrontend.emit("chat/room/connect", {
                chat_uuid: chatUuid
            });
            socketFrontend.on("chat/room/connect", function(response) {
                if (response.status === "success") {
                    resolve()
                } else {
                    reject(`error when joining chat room: ${response.error}`)
                }
                socket.off("chat/room/connect")
            })
        })
    }
}

