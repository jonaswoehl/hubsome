try {
  let formApiAdd = document.querySelector("#form_api-add");
  formApiAdd.addEventListener("submit", function(event) {
    event.preventDefault();
    socket.emit("backend/api/add", {
      user_uuid: userUuid,
      name: formApiAdd.querySelector('input[name="name"]').value,
      description: formApiAdd.querySelector('textarea[name="description"]').value,
      active: (formApiAdd.querySelector("#api_active").dataset.active == "true"),
      config: {
        resource: {
          advisor: (formApiAdd.querySelector("#api_advisor").dataset.active == "true"),
          business: (formApiAdd.querySelector("#api_business").dataset.active == "true"),
          division: (formApiAdd.querySelector("#api_division").dataset.active == "true"),
          member: (formApiAdd.querySelector("#api_member").dataset.active == "true"),
          membership: (formApiAdd.querySelector("#api_membership").dataset.active == "true"),
          page: (formApiAdd.querySelector("#api_page").dataset.active == "true"),
          post: (formApiAdd.querySelector("#api_post").dataset.active == "true"),
          tag: (formApiAdd.querySelector("#api_tag").dataset.active == "true")
        },
        access: {
          permission: {
            read: (formApiAdd.querySelector("#api_read").dataset.active == "true"),
            write: (formApiAdd.querySelector("#api_write").dataset.active == "true"),
            edit: (formApiAdd.querySelector("#api_edit").dataset.active == "true")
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
      active: (formApiEdit.querySelector("#api_active").dataset.active == "true"),
      config: {
        resource: {
          advisor: (formApiEdit.querySelector("#api_advisor").dataset.active == "true"),
          business: (formApiEdit.querySelector("#api_business").dataset.active == "true"),
          division: (formApiEdit.querySelector("#api_division").dataset.active == "true"),
          member: (formApiEdit.querySelector("#api_member").dataset.active == "true"),
          membership: (formApiEdit.querySelector("#api_membership").dataset.active == "true"),
          page: (formApiEdit.querySelector("#api_page").dataset.active == "true"),
          post: (formApiEdit.querySelector("#api_post").dataset.active == "true"),
          tag: (formApiEdit.querySelector("#api_tag").dataset.active == "true")
        },
        access: {
          permission: {
            read: (formApiEdit.querySelector("#api_read").dataset.active == "true"),
            write: (formApiEdit.querySelector("#api_write").dataset.active == "true"),
            edit: (formApiEdit.querySelector("#api_edit").dataset.active == "true")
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
