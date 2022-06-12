try {
  let formApiAdd = document.querySelector("#form_api-add");
  formApiAdd.addEventListener("submit", function(event) {
    event.preventDefault();
    socket.emit("backend/api/add", {
      user_uuid: userUuid,
      name: formApiAdd.querySelector('input[name="name"]').value,
      description: formApiAdd.querySelector('textarea[name="description"]').value,
      active: (formApiAdd.querySelector('.toggle[data-resource="api"][data-attribute="active"]').dataset.active == "true"),
      config: {
        resource: {
          advisor: (formApiAdd.querySelector('.toggle[data-resource="api"][data-attribute="advisor"]').dataset.active == "true"),
          business: (formApiAdd.querySelector('.toggle[data-resource="api"][data-attribute="business"]').dataset.active == "true"),
          division: (formApiAdd.querySelector('.toggle[data-resource="api"][data-attribute="division"]').dataset.active == "true"),
          member: (formApiAdd.querySelector('.toggle[data-resource="api"][data-attribute="member"]').dataset.active == "true"),
          membership: (formApiAdd.querySelector('.toggle[data-resource="api"][data-attribute="membership"]').dataset.active == "true"),
          page: (formApiAdd.querySelector('.toggle[data-resource="api"][data-attribute="page"]').dataset.active == "true"),
          post: (formApiAdd.querySelector('.toggle[data-resource="api"][data-attribute="post"]').dataset.active == "true"),
          tag: (formApiAdd.querySelector('.toggle[data-resource="api"][data-attribute="tag"]').dataset.active == "true")
        },
        access: {
          permission: {
            read: (formApiAdd.querySelector('.toggle[data-resource="api"][data-attribute="read"]').dataset.active == "true"),
            write: (formApiAdd.querySelector('.toggle[data-resource="api"][data-attribute="write"]').dataset.active == "true"),
            edit: (formApiAdd.querySelector('.toggle[data-resource="api"][data-attribute="edit"]').dataset.active == "true")
          }
        }
      }
    })
  })
  // listen for server response
  socket.on("backend/api/add", function(data) {
    console.log(data)
    socketStatusOverlay(data);
  })
} catch(error) {
  // to do
}

try {
  let formApiEdit = document.querySelector("#form_api-edit");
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
  console.log(clipboardToggle)
  clipboardToggle.forEach(function(clipboardToggleItem) {
    clipboardToggleItem.addEventListener("click", function() {
      console.log("click")
      let clipboardTarget = clipboardToggleItem.closest(".content-profile-action-item").querySelector('*[data-clipboard="target"]');
      writeToClipboard(clipboardTarget.textContent)
    })
  })
  // listen for server response
} catch(error) {
  // to do
}
