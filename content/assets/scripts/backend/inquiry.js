// --------------------------------------------------
// reply form
// --------------------------------------------------
const formInquiryReply = document.querySelector("#form_inquiry-reply");
if (formInquiryReply) {
    formInquiryReply.addEventListener("submit", function(event) {
        event.preventDefault();
        let inquiryUuid = formInquiryReply.dataset.uuid;
        let message = formInquiryReply.querySelector('textarea[name="message').value;
        let sender = null;
        let selectSender = formInquiryReply.querySelector("#select_sender");
        if (selectSender.dataset.resourceGroupUuid !== "") {
            sender = selectSender.dataset.resourceGroupUuid
        }
        console.log({
            user_uuid: userUuid,
            message: message,
            sender: sender
        })
        socket.emit("backend/inquiry/reply", {
            user_uuid: userUuid,
            inquiry_uuid: inquiryUuid,
            sender: sender,
            message: message
        })
    })
}
socket.on("backend/inquiry/reply", function(data) {
    socketStatusOverlay(data)
})


// --------------------------------------------------
// inquiry update form (sidebar)
// --------------------------------------------------
const formInquiryUpdate = document.querySelector("#form_inquiry-update");
if (formInquiryUpdate) {
    formInquiryUpdate.addEventListener("submit", function(event) {
        event.preventDefault();
        let inquiryUuid = formInquiryUpdate.dataset.uuid;
        let status = formInquiryUpdate.querySelector("#select_status").dataset.resourceGroupUuid;
        let advisor = null;
        let advisorUuid = formInquiryUpdate.querySelectorAll("#multi-select_advisor .multi-select_result");
        if (advisorUuid.length > 0) {
            advisor = [];
            advisorUuid.forEach(function(item) {
                advisor.push(item.dataset.uuid)
            })
        }
        let title = formInquiryUpdate.querySelector('input[name="title"]').value;
        let member = [];
        formInquiryUpdate.querySelectorAll("#multi-select_member .multi-select_result").forEach(function(item) {
            member.push(item.dataset.uuid)
        })
        console.log({
            inquiry_uuid: inquiryUuid,
            user_uuid: userUuid,
            title: title,
            status: status,
            advisor: advisor,
            member: member
        })
        socket.emit("backend/inquiry/update", {
            inquiry_uuid: inquiryUuid,
            user_uuid: userUuid,
            title: title,
            status: status,
            advisor: advisor,
            member: member
        })
    })
}

socket.on("backend/inquiry/update", function(data) {
    socketStatusOverlay(data);
})

// --------------------------------------------------
// conversation items
// --------------------------------------------------
const conversationItem = document.querySelectorAll(".conversation-item");
conversationItem.forEach(function(item) {
    let deleteIcon = item.querySelector('svg[data-action="delete"]');
    deleteIcon.addEventListener("click", function() {
        item.dataset.delete = "true";
    })
})