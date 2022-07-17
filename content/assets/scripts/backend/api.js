let overlayApiCreate = document.querySelector(".overlay-api_create");
let buttonApiCreate = document.querySelector('.button[data-resource="api"][data-action="create"]');
if (buttonApiCreate) {
  buttonApiCreate.addEventListener("click", function() {
    displayOverlay(overlayApiCreate);
  })
}

const listPlaceholder = document.querySelector(".list-placeholder");
if (listPlaceholder && buttonApiCreate) {
  listPlaceholder.addEventListener("click", function() {
    buttonApiCreate.click();
  })
}

let formApiCreate = document.querySelector("#form_api-create");
if (formApiCreate) {
    formApiCreate.addEventListener("submit", function(event) {
    event.preventDefault();
    socket.emit("backend/api/create", {
      user_uuid: userUuid,
      name: formApiCreate.querySelector('input[name="name"]').value
    })
  })
  // listen for server response
  socket.on("backend/api/create", function(data) {
    console.log(data)
    socketStatusOverlay(data);
  })
}

let formApiEdit = document.querySelector("#form_api-edit");
if (formApiEdit) {
  formApiEdit.addEventListener("submit", function(event) {
    event.preventDefault();
    socket.emit("backend/api/edit", {
      user_uuid: userUuid,
      api_uuid: formApiEdit.dataset.uuid,
      name: formApiEdit.querySelector('input[name="name"]').value,
      description: formApiEdit.querySelector('textarea[name="description"]').value,
      active: (formApiEdit.querySelector('.toggle[data-resource="api"][data-attribute="active"]').dataset.active == "true"),
      config: {
        resource: {
          advisor: (formApiEdit.querySelector('.toggle[data-resource="api"][data-attribute="advisor"]').dataset.active == "true"),
          article: (formApiEdit.querySelector('.toggle[data-resource="api"][data-attribute="article"]').dataset.active == "true"),
          business: (formApiEdit.querySelector('.toggle[data-resource="api"][data-attribute="business"]').dataset.active == "true"),
          division: (formApiEdit.querySelector('.toggle[data-resource="api"][data-attribute="division"]').dataset.active == "true"),
          member: (formApiEdit.querySelector('.toggle[data-resource="api"][data-attribute="member"]').dataset.active == "true"),
          membership: (formApiEdit.querySelector('.toggle[data-resource="api"][data-attribute="membership"]').dataset.active == "true"),
          page: (formApiEdit.querySelector('.toggle[data-resource="api"][data-attribute="page"]').dataset.active == "true"),
          post: (formApiEdit.querySelector('.toggle[data-resource="api"][data-attribute="post"]').dataset.active == "true"),
          tag: (formApiEdit.querySelector('.toggle[data-resource="api"][data-attribute="tag"]').dataset.active == "true")
        },
        access: {
          permission: {
            read: (formApiEdit.querySelector('.toggle[data-resource="api"][data-attribute="read"]').dataset.active == "true"),
            write: (formApiEdit.querySelector('.toggle[data-resource="api"][data-attribute="write"]').dataset.active == "true"),
            edit: (formApiEdit.querySelector('.toggle[data-resource="api"][data-attribute="edit"]').dataset.active == "true")
          }
        }
      }
    })
  })
  socket.on("backend/api/edit", function(data) {
    console.log(data)
    socketStatusOverlay(data);
  })
  // --------------------
  // clipboard functionality
  // --------------------
  let clipboardToggle = document.querySelectorAll('.icon-toggle[data-action="clipboard"]');
  clipboardToggle.forEach(function(clipboardToggleItem) {
    clipboardToggleItem.addEventListener("click", function() {
      console.log("click")
      let clipboardTarget = clipboardToggleItem.closest(".content-profile-action-item").querySelector('*[data-clipboard="target"]');
      writeToClipboard(clipboardTarget.textContent)
    })
  })
  // listen for server response
}