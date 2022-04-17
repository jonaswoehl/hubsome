/*
user edit form
data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
*/
try {
  const formUserEdit = document.querySelector("#form_user-edit");
  // when the user submits the form using the button in the header
  formUserEdit.onsubmit = function(element) {
    element.preventDefault();
    // compile the data for the server
    let userEditUuid = formUserEdit.querySelector('input[name="userEditUuid"]').value;
    let genderUuid = formUserEdit.querySelector("#select_gender").dataset.resourceGroupUuid;
    let firstName = formUserEdit.querySelector('input[name="firstName"]').value;
    let lastName = formUserEdit.querySelector('input[name="lastName"]').value;
    let email = formUserEdit.querySelector('input[name="email"]').value;
    let roleUuid = formUserEdit.querySelector("#select_role").dataset.resourceGroupUuid;
    let emailUpdate = (formUserEdit.querySelector("#user_email_update").dataset.active === "true");
    let active = (formUserEdit.querySelector("#user_active").dataset.active === "true");
    let formData = {
      userUuid: userUuid,
      userEditUuid: userEditUuid,
      genderUuid: genderUuid,
      firstName: firstName,
      lastName: lastName,
      email: email,
      roleUuid: roleUuid,
      emailUpdate: emailUpdate,
      active: active
    }
    // emit the socket to the server
    socket.emit("backend/user/edit", formData);
  }
} catch(error) {
  console.log(error)
}

socket.on("backend/user/edit", function(data) {
  socketStatusOverlay(data);
})

/*
user add form
data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
*/
try {
  const formUserAdd = document.querySelector("#form_user-add");
  // when the user submits the form using the button in the header
  formUserAdd.onsubmit = function(element) {
    element.preventDefault();
    // compile the data for the server
    let genderUuid = formUserAdd.querySelector("#select_gender").dataset.resourceGroupUuid;
    let firstName = formUserAdd.querySelector('input[name="firstName"]').value;
    let lastName = formUserAdd.querySelector('input[name="lastName"]').value;
    let email = formUserAdd.querySelector('input[name="email"]').value;
    let roleUuid = formUserAdd.querySelector("#select_role").dataset.resourceGroupUuid;
    let emailUpdate = (formUserAdd.querySelector("#user_email_update").dataset.active === "true");
    let active = (formUserAdd.querySelector("#user_active").dataset.active === "true");
    let formData = {
      userUuid: userUuid,
      genderUuid: genderUuid,
      firstName: firstName,
      lastName: lastName,
      email: email,
      roleUuid: roleUuid,
      emailUpdate: emailUpdate,
      active: active
    }
    console.log(formData);
    // emit the socket to the server
    socket.emit("backend/user/add", formData);
  }
} catch(error) {
  console.log(error)
}

socket.on("backend/user/add", function(data) {
  socketStatusOverlay(data);
})
