// --------------------------------------------------
// global variables
// --------------------------------------------------
let emailForm = document.querySelector(".email-form");
let formEmailAdd = document.querySelector("#form_email-add");
let formEmailEdit = document.querySelector("#form_email-edit");
let emailRecipient = emailForm.querySelector(".email_recipient");
let overlayEmailRecipientAdd = document.querySelector(".overlay-email_recipient-add");
let emailRecipientAddToggle = emailForm.querySelector(".email_recipient-add");
// --------------------------------------------------
// overlay for adding/removing recipient groups
// --------------------------------------------------
// ----------
// displaying
// ----------
emailRecipientAddToggle.addEventListener("click", function() {
  let emailRecipientInput = emailForm.querySelectorAll(".email_recipient-input");
  // iterate over the currently visible recipient groups
  emailRecipientInput.forEach(function(emailRecipientInputItem) {
    // get the corresponding select item in the overlay for selecting/deselecting recipient groups
    let overlayEmailRecipient = overlayEmailRecipientAdd.querySelector('.email-recipient-resource-item[data-resource="' + emailRecipientInputItem.dataset.resource + '"]');
    overlayEmailRecipient.dataset.select = "true";
  });
  // display the overlay
  displayOverlay(overlayEmailRecipientAdd);
});
// ----------
// make recipient groups selectable
// ----------
let emailRecipientResourceItem = overlayEmailRecipientAdd.querySelectorAll(".email-recipient-resource-item");
emailRecipientResourceItem.forEach(function(item) {
  item.addEventListener("click", function() {
    if (item.dataset.select == "true") {
      // recipient group was previously selected
      item.dataset.select = "false"
    } else {
      // recipient group was not selected yet
      item.dataset.select = "true"
    }
  })
})
// ----------
// submit the selection to the server and receive the rendered html inputs for each recipient group
// ----------
let formEmailRecipientAdd = document.querySelector("#form-email_recipient-add");
formEmailRecipientAdd.addEventListener("submit", function(event) {
  // prevent the default submit behavior
  event.preventDefault();
  // get all selectable resources of the overlay
  let recipientResource = formEmailRecipientAdd.querySelectorAll(".email-recipient-resource-item");
  // initialize the array that will hold all resource inputs to be added
  let resource = [];
  // iterate over all selectable resources
  recipientResource.forEach(function(recipientResourceItem) {
    // get the corresponding multi select input container for the recipient group
    let emailRecipientInput = emailRecipient.querySelector('.email_recipient-input[data-resource="' + recipientResourceItem.dataset.resource + '"]');
    // check if the resource group is marked as selected
    if (recipientResourceItem.dataset.select == "true") {
      // if there is no input for the resource group visible, mark the resource group to be rendered by the server
      if (emailRecipientInput == null) {
        resource.push(recipientResourceItem.dataset.resource)
      }
    } else {
      // there is already an input for the resource group visible and it was unchecked in the overlay afterwords
      if (emailRecipientInput !== null) {
        // remove the element from the DOM
        emailRecipientInput.remove();
      }
    }
  })
  // submit the resource groups to be rendered to the server
  socket.emit("backend/render/email/recipient-input", {
    resource: resource
  });
})
// listen for the rendered html
socket.on("backend/render/email/recipient-input", function(data) {
  switch (data.status) {
    case "success":
      let insertHtml = document.createRange().createContextualFragment(data.html);
      let multiSelect = insertHtml.querySelector(".multi-select");
      emailRecipient.insertBefore(insertHtml, emailRecipientAddToggle);
      addMultiSelectEventlistener(multiSelect);
      hideOverlay(overlayEmailRecipientAdd)
      break;
    case "error":
      break;
  }
})
// --------------------------------------------------
// add form
// --------------------------------------------------
try {
  formEmailAdd.addEventListener("submit", function(event) {
    event.preventDefault();
    let uuidArray = [];
    let emailRecipientInput = emailForm.querySelectorAll(".email_recipient-input");
    // get all entered and currently visible recipients
    emailRecipientInput.forEach(function(emailRecipientInputItem) {
      let uuid = {};
      uuid.resource = emailRecipientInputItem.dataset.resource;
      let resourceUuid = emailRecipientInputItem.querySelectorAll(".multi-select_result");
      let tmpArray = [];
      if (resourceUuid.length > 0) {
        resourceUuid.forEach(function(resourceUuidItem) {
          tmpArray.push(resourceUuidItem.dataset.uuid)
        })
      }
      uuid.uuid = tmpArray;
      uuidArray.push(uuid);
    })
    let html = emailForm.querySelector('.editor[data-language="html"] .editor-input').value;
    let text = emailForm.querySelector('.editor[data-language="text"] .editor-input').value;
    let subject = emailForm.querySelector('input[name="subject"]').value;
    socket.emit("backend/email/add", {
      user_uuid: userUuid,
      recipient: uuidArray,
      html: html,
      text: text,
      subject: subject
    })
  })
} catch(error) {
  console.log(error)
}

socket.on("backend/email/add", function(data) {
  socketStatusOverlay(data);
})
// --------------------------------------------------
// edit form
// --------------------------------------------------
try {
  formEmailEdit.addEventListener("submit", function(event) {
    event.preventDefault();
    let emailUuid = emailForm.dataset.uuid;
    let mailboxUuid = emailForm.querySelector("#select_mailbox").dataset.resourceGroupUuid;
    let uuidArray = [];
    let emailRecipientInput = emailForm.querySelectorAll(".email_recipient-input");
    // get all entered and currently visible recipients
    emailRecipientInput.forEach(function(emailRecipientInputItem) {
      let uuid = {};
      uuid.resource = emailRecipientInputItem.dataset.resource;
      let resourceUuid = emailRecipientInputItem.querySelectorAll(".multi-select_result");
      let tmpArray = [];
      if (resourceUuid.length > 0) {
        resourceUuid.forEach(function(resourceUuidItem) {
          tmpArray.push(resourceUuidItem.dataset.uuid)
        })
      }
      uuid.uuid = tmpArray;
      uuidArray.push(uuid);
    })
    let html = emailForm.querySelector('.editor[data-language="html"] .editor-input').value;
    let text = emailForm.querySelector('.editor[data-language="text"] .editor-input').value;
    let subject = emailForm.querySelector('input[name="subject"]').value;
    socket.emit("backend/email/edit", {
      email_uuid: emailUuid,
      mailbox_uuid: mailboxUuid,
      user_uuid: userUuid,
      recipient: uuidArray,
      html: html,
      text: text,
      subject: subject
    })
  })
} catch(error) {
  console.log(error)
}

socket.on("backend/email/edit", function(data) {
  socketStatusOverlay(data);
})

let editorEmail = document.querySelector(".editor-email");
let previewMobileBodyPreview = editorEmail.querySelector(".preview-mobile_body");
let editorInput = editorEmail.querySelectorAll(".editor-input");
editorInput.forEach(function(editorInputItem) {
  updateEmailPreview(editorInputItem);
  editorInputItem.addEventListener("input", function() {
    updateEmailPreview(editorInputItem);
  })
})
function updateEmailPreview(editorInputItem) {
  let emailRecipientInput = document.querySelectorAll(".email_recipient-input");
  let resource = {};
  emailRecipientInput.forEach(function(emailRecipientInputItem) {
    let uuid = [];
    let results = emailRecipientInputItem.querySelectorAll(".multi-select_result");
    results.forEach(function(resultItem) {
      uuid.push(resultItem.dataset.uuid)
    })
    resource[emailRecipientInputItem.dataset.resource] = uuid;
  })
  socket.emit("backend/render/email/preview", {
    email_uuid: emailForm.dataset.uuid,
    html: editorInputItem.value,
    resource: resource,
    view: "editor"
  })
}
socket.on("backend/render/email/preview", function(data) {
  if (data.status == "success") {
    switch(data.view) {
      case "editor":
        previewMobileBodyPreview.innerHTML = data.html
        break;
    }
  } else {
    console.log(data.error)
  }
})

// --------------------------------------------------
// preview
// --------------------------------------------------
let togglePreview = document.querySelector('.icon-toggle[data-action="preview"]');
togglePreview.addEventListener("click", function() {
  let editorEmailPreview = document.querySelectorAll(".editor-email-preview");
  console.log(editorEmailPreview)
  editorEmailPreview.forEach(function(editorEmailPreviewItem) {
    if (editorEmailPreviewItem.dataset.visible == "true") {
      editorEmailPreviewItem.dataset.contentVisible = "false";
      editorEmailPreviewItem.addEventListener("transitionend", hideEditorEmailPreview)
    } else {
      editorEmailPreviewItem.dataset.visible = "true"
      editorEmailPreviewItem.addEventListener("transitionend", displayEditorEmailPreview)
    }
    function displayEditorEmailPreview(editorEmailPreviewItem) {
      editorEmailPreviewItem.dataset.contentVisible = "true";
      editorEmailPreviewItem.removeEventListener("transitionend", displayEditorEmailPreview)
    }
    function hideEditorEmailPreview(editorEmailPreviewItem) {
      editorEmailPreviewItem.dataset.visible = "false"
      editorEmailPreviewItem.removeEventListener("transitionend", hideEditorEmailPreview)
    }
  })
})

// --------------------------------------------------
// sending
// --------------------------------------------------
let toggleOverlayEmailSend = document.querySelector('.icon-toggle[data-action="send"]');
toggleOverlayEmailSend.addEventListener("click", function() {
  socket.emit("backend/render/email/send", {
    email_uuid: emailForm.dataset.uuid,
    view: "send"
  })
  socket.on("backend/render/email/send", function(data) {
    if (data.status == "success") {
      let overlayEmailSend = document.querySelector('.overlay-static[data-resource="email"][data-action="send"]');
      overlayEmailSend.remove();
      siteOverlay.insertAdjacentHTML("beforeend", data.html);
      let newOverlay = document.querySelector('.overlay-static[data-resource="email"][data-action="send"]');
      let formEmailSend = newOverlay.querySelector("#form_email-send");
      formEmailSend.addEventListener("submit", function(event) {
        event.preventDefault();
        socket.emit("backend/email/send", {
          user_uuid: userUuid,
          email_uuid: formEmailSend.dataset.uuid
        })
      })
      displayOverlay(newOverlay);
    }
  })
})


socket.on("backend/email/send", function(data) {
  socketStatusOverlay(data)
})
