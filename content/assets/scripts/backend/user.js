/*
user edit form
data is transmitted via sockets to the server in order to enable real time feedback without needing to reload
*/
try {
  let buttonUserAdd = document.querySelector('.button[data-resource="user"][data-action="create"]');
  buttonUserAdd.addEventListener("click", function() {
    let overlayUserAdd = document.querySelector(".overlay-user_create");
    displayOverlay(overlayUserAdd);
    let select = overlayUserAdd.querySelectorAll(".select_option-container");
    select.forEach(function(selectItem) {
      setSelectOptionContainerHeight(selectItem);
    })
  })
} catch(error) {
  console.log(error)
}

try {
  const formUserEdit = document.querySelector("#form_user-edit");
  // when the user submits the form using the button in the header
  formUserEdit.addEventListener("submit", function(event) {
    event.preventDefault();
    // compile the data for the server
    let userEditUuid = formUserEdit.querySelector('input[name="userEditUuid"]').value;
    let genderUuid = formUserEdit.querySelector("#select_gender").dataset.resourceGroupUuid;
    let businessUuid = formUserEdit.querySelector("#select_business").dataset.resourceGroupUuid;
    let firstName = formUserEdit.querySelector('input[name="firstName"]').value;
    let lastName = formUserEdit.querySelector('input[name="lastName"]').value;
    let email = formUserEdit.querySelector('input[name="email"]').value;
    let roleUuid = formUserEdit.querySelector("#select_role").dataset.resourceGroupUuid;
    let emailUpdate = (formUserEdit.querySelector('.toggle[data-resource="user"][data-attribute="email_update"]').dataset.active === "true");
    let active = (formUserEdit.querySelector('.toggle[data-resource="user"][data-attribute="active"]').dataset.active === "true");
    let formData = {
      user_uuid: userUuid,
      user_edit_uuid: userEditUuid,
      gender_uuid: genderUuid,
      first_name: firstName,
      last_name: lastName,
      email: email,
      business_uuid: businessUuid,
      role_uuid: roleUuid,
      email_update: emailUpdate,
      active: active
    }
    // emit the socket to the server
    socket.emit("backend/user/edit", formData);
  });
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
  const formUserCreate = document.querySelector("#form_user-create");
  // when the user submits the form using the button in the header
  formUserCreate.onsubmit = function(element) {
    element.preventDefault();
    // compile the data for the server
    let genderUuid = formUserCreate.querySelector("#select_gender").dataset.resourceGroupUuid;
    let firstName = formUserCreate.querySelector('input[name="firstName"]').value;
    let lastName = formUserCreate.querySelector('input[name="lastName"]').value;
    let email = formUserCreate.querySelector('input[name="email"]').value;
    let roleUuid = formUserCreate.querySelector("#select_role").dataset.resourceGroupUuid;
    let formData = {
      userUuid: userUuid,
      genderUuid: genderUuid,
      firstName: firstName,
      lastName: lastName,
      email: email,
      roleUuid: roleUuid
    }
    // emit the socket to the server
    socket.emit("backend/user/add", formData);
  }
} catch(error) {
  console.log(error)
}

socket.on("backend/user/add", function(data) {
  socketStatusOverlay(data);
})
