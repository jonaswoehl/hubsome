// --------------------------------------------------
// role add form
// data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
// --------------------------------------------------
try {
  const formRoleAdd = document.querySelector("#form_role-add");
  // when the user submits the form using the button in the header
  formRoleAdd.onsubmit = function(event) {
    // prevent the site from being reloaded due to the form post
    event.preventDefault();
    // compile the data for the server
    let name = formRoleAdd.querySelector('input[name="name"]').value;
    let code = formRoleAdd.querySelector('input[name="code"]').value;
    let component = [];
    formRoleAdd.querySelectorAll("#multi-select_component .multi-select_result").forEach(function(item) {
      component.push(item.dataset.uuid)
    })
    // structure the data for submitting
    let formData = {
      user_uuid: userUuid,
      name: name,
      code: code,
      component: component
    }
    console.log(formData)
    // emit the socket to the server
    socket.emit("backend/role/add", formData);
  };
} catch(error) {
  console.log(error);
  // TO DO
}

// retrieve the status of the request
socket.on("backend/role/add", function(data) {
  socketStatusOverlay(data);
})

// --------------------------------------------------
// role edit form
// data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
// --------------------------------------------------
try {
  const formRoleEdit = document.querySelector("#form_role-edit");
  // when the user submits the form using the button in the header
  formRoleEdit.onsubmit = function(element) {
    // prevent the site from being reloaded due to the form post
    element.preventDefault();
    // compile the data for the server
    let roleUuid = formRoleEdit.querySelector('input[name="role-uuid"]').value;
    let name = formRoleEdit.querySelector('input[name="name"]').value;
    let code = formRoleEdit.querySelector('input[name="code"]').value;
    let component = [];
    formRoleEdit.querySelectorAll("#multi-select_component .multi-select_result").forEach(function(item) {
      component.push(item.dataset.uuid)
    })
    // structure the data for submitting
    let formData = {
      user_uuid: userUuid,
      role_uuid: roleUuid,
      code: code,
      name: name,
      component: component
    }
    console.log(formData)
    // emit the socket to the server
    socket.emit("backend/role/edit", formData);
  };
} catch(error) {
  console.log(error);
  // TO DO
}

// retrieve the status of the request
socket.on("backend/role/edit", function(data) {
  socketStatusOverlay(data);
})
