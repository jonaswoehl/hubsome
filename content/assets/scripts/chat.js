const socketFrontend = io("/");

// --------------------------------------------------
// conversation view
// --------------------------------------------------
const chat = document.querySelector(".chat");
if (chat) {
    try {
        const chatUuid = chat.dataset.uuid;
        connectToRoom(chatUuid);
        socketFrontend.on(`chat/${chatUuid}`, async function(response) {
            if (response.status === "success") {
                displayMessageNotification(response.data)
                 await renderConversation(chatUuid);
            }
        }) 
    } catch(error) {
        console.log(error)
    }

    /**
     * 
     * @param {*} chatUuid 
     * @returns 
     */
    function renderConversation(chatUuid) {
        return new Promise(function(resolve, reject) {
            socket.emit("backend/render/chat/conversation", {
                chat_uuid: chatUuid
            }, function(response) {
                if (response.status === "success") {
                    const insertHtml = document.createRange().createContextualFragment(response.data);
                    const conversation = chat.querySelector(".conversation");
                    conversation.innerHTML = "";
                    conversation.appendChild(insertHtml);
                    resolve()
                } else {
                    reject(response.error)
                }                
            });
        })
    }
    /**
     * 
     * @param {*} conversationItem 
     */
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
            }, function(response) {
                if (response.status === "success") {
                    console.log("connected")
                    resolve()
                } else {
                    reject(`error when joining chat room: ${response.error}`)
                }
                socketFrontend.off("chat/room/connect")
            });
        })
    }

    // --------------------------------------------------
    // reply form
    // --------------------------------------------------
    const formChatReply = document.querySelector("#form_chat-reply");
    if (formChatReply) {
        formChatReply.addEventListener("submit", function(event) {
            event.preventDefault();
            const chatUuid = chat.dataset.uuid;
            const message = formChatReply.querySelector('textarea[name="message').value;
            let sender = null;
            const selectSender = formChatReply.querySelector("#select_sender");
            if (selectSender.dataset.resourceGroupUuid !== "") {
                sender = selectSender.dataset.resourceGroupUuid
            }
            socketFrontend.emit("chat/response", {
                chat_uuid: chatUuid,
                advisor_uuid: sender,
                message: message
            }, async function(response) {
                socketStatusOverlay(response);
                if (response.status === "success") {
                    await renderConversation(chatUuid)
                }
            })
        })
    }
}
