// --------------------------------------------------
// member quick create form
// --------------------------------------------------
let overlayMemberCreate = document.querySelector(".overlay-member_create");
let buttonMemberAdd = document.querySelector('.button[data-resource="member"][data-action="create"]');
try {
  buttonMemberAdd.addEventListener("click", function() {
    displayOverlay(overlayMemberCreate);
    let select = overlayMemberCreate.querySelectorAll(".select_option-container");
    select.forEach(function(selectItem) {
      setSelectOptionContainerHeight(selectItem);
    })
  })
} catch(error) {
  console.log(error)
}
try {
  const formMemberCreate = document.querySelector("#form_member-create");
  formMemberCreate.addEventListener("submit", function(event) {
    // prevent the site from being reloaded due to the form post
    event.preventDefault();
    // compile the data for the server
    let genderUuid = formMemberCreate.querySelector("#select_gender").dataset.resourceGroupUuid;
    let firstName = formMemberCreate.querySelector('input[name="firstName"]').value;
    let lastName = formMemberCreate.querySelector('input[name="lastName"]').value;
    let email = formMemberCreate.querySelector('input[name="email"]').value;
    let businessUuid = formMemberCreate.querySelector("#select_business").dataset.resourceGroupUuid;
    // structure the data for submitting
    let formData = {
      user_uuid: userUuid,
      genderUuid: genderUuid,
      firstName: firstName,
      lastName: lastName,
      email: email,
      businessUuid: businessUuid
    };
    // emit the socket to the server
    socket.emit("backend/member/add", formData);
  })
} catch(error) {
  console.log(error);
  // TO DO
}
// retrieve the status of the request
socket.on("backend/member/add", function(data) {
  socketStatusOverlay(data);
  if (data.status == "success") {
    hideOverlay(overlayMemberCreate)
  }
})
// --------------------------------------------------
// member edit form
// --------------------------------------------------
const formMemberEdit = document.querySelector("#form_member-edit");
try {
  // when the user submits the form using the button in the header
  formMemberEdit.addEventListener("submit", function(event) {
    // prevent the site from being reloaded due to the form post
    event.preventDefault();
    // compile the data for the server
    let genderUuid = formMemberEdit.querySelector("#select_gender").dataset.resourceGroupUuid;
    let memberUuid = formMemberEdit.dataset.uuid;
    let firstName = formMemberEdit.querySelector('input[name="firstName"]').value;
    let lastName = formMemberEdit.querySelector('input[name="lastName"]').value;
    let email = formMemberEdit.querySelector('input[name="email"]').value;
    let businessUuid = formMemberEdit.querySelector("#select_business").dataset.resourceGroupUuid;
    let active = (formMemberEdit.querySelector('.toggle[data-resource="member"][data-attribute="active"]').dataset.active === "true");
    let emailUpdate = (formMemberEdit.querySelector('.toggle[data-resource="member"][data-attribute="all"]').dataset.active === "true");
    let property = [];
    formMemberEdit.querySelectorAll('.form_section-element[data-type="property"]').forEach(function(item) {
      let input = item.querySelector('input[type="text"], input[type="number"], textarea');
      property.push({
        code: input.name,
        value: input.value
      })
    })
    // emit the socket to the server
    socket.emit("backend/member/edit", {
      userUuid: userUuid,
      genderUuid: genderUuid,
      memberUuid: memberUuid,
      firstName: firstName,
      lastName: lastName,
      email: email,
      businessUuid: businessUuid,
      active: active,
      config: {
        email: {
          update: {
            all: true
          }
        }
      },
      property: property
    });
  })
} catch(error) {
  console.log(error);
  // TO DO
}
// retrieve the status of the request
socket.on("backend/member/edit", function(data) {
  socketStatusOverlay(data);
})
// --------------------------------------------------
// member impersonation
// --------------------------------------------------
try {
  let iconMemberImpersonate = document.querySelector("#icon-member_impersonate");
  iconMemberImpersonate.addEventListener("click", function() {
    socket.emit("backend/signin/create", {
      resource: "member",
      uuid: formMemberEdit.dataset.uuid
    })
  })
  socket.on("backend/signin/create", function(data) {
    if (data.status == "success") {
      writeToClipboard(data.signin_url);
    }
  })
} catch(error) {
  console.log(error)
}
