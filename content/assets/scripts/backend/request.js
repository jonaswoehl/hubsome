const formRequestReplay = document.querySelector("#form_request-reply");
if (formRequestReplay) {
    formRequestReplay.addEventListener("submit", function(event) {
        event.preventDefault();
        let requestUuid = formRequestReplay.dataset.uuid;
        let message = formRequestReplay.querySelector('textarea[name="message').value;
        console.log({
            user_uuid: userUuid,
            message: message
        })
        socket.emit("backend/request/reply", {
            user_uuid: userUuid,
            request_uuid: requestUuid,
            message: message
        })
    })
}
socket.on("backend/request/reply", function(data) {
    socketStatusOverlay(data)
})