// --------------------------------------------------
// navigation create
// --------------------------------------------------
let overlayNavigationCreate = document.querySelector(".overlay-navigation_create");
let buttonNavigationCreate = document.querySelector('.button[data-resource="navigation"][data-action="create"]');
try {
  buttonNavigationCreate.addEventListener("click", function() {
    displayOverlay(overlayNavigationCreate);
  })
} catch(error) {
  console.log(error)
}

const formNavigationCreate = document.querySelector("#form_navigation-create");
if (formNavigationCreate) {
  formNavigationCreate.addEventListener("submit", function(event) {
    event.preventDefault();

    let name = formNavigationCreate.querySelector('input[name="name"]').value;
    let code = formNavigationCreate.querySelector('input[name="code"]').value;
    console.log("submit", {
      user_uuid: userUuid,
      name: name,
      code: code
    })
    socket.emit("backend/navigation/create", {
      user_uuid: userUuid,
      name: name,
      code: code
    })
    socket.on("backend/navigation/create", function(data) {
      socketStatusOverlay(data);
    })
  })
}

// --------------------------------------------------
// navigation edit
// --------------------------------------------------
// handling of the section state
function toggleSection(sectionItem, options) {
  // get the name element in case the navigation element is a section
  let navigationSectionName = sectionItem.querySelector(".navigation-section-name");
  // get the item element in case the navigation element is a singular item
  let navigationItemName = sectionItem.querySelector(".navigation-item-name");
  let navigationSectionResource = sectionItem.querySelector(".navigation-section-resource");
  if (options !== undefined && options.initialize == true) {
    if (sectionItem.dataset.navigationSubsection == "true") {
      displaySubsection();
    } else {
      hideSubsection();
    }
  } else {
    if (sectionItem.dataset.navigationSubsection == "false") {
      displaySubsection()
      sectionItem.dataset.navigationSubsection = "true";
    } else {
      hideSubsection()
      sectionItem.dataset.navigationSubsection = "false";
    }
  }
  function displaySubsection() {
    navigationSectionName.dataset.visible = "true";
    navigationItemName.dataset.visible = "false";
    navigationSectionResource.dataset.enabled = "true";
  }
  function hideSubsection() {
    navigationSectionName.dataset.visible = "false";
    navigationItemName.dataset.visible = "true";
    navigationSectionResource.dataset.enabled = "false";
  }
}
// needs to be global to be able to attach the event listeners to a new navigation section item
function addNavigationSectionToggleEventListener(sectionItem) {
  // get the toggle that enables giving a navigation item sub items
  let navigationSectionToggle = sectionItem.querySelector('.toggle[data-resource="navigation_section"][data-attribute="subsection"]');
  // change the visual section state when the toggle is switched
  navigationSectionToggle.addEventListener("click", function() {
    toggleSection(sectionItem);
  })
}

function addNavigationSectionDeleteEventListener(sectionItem) {
  let deleteIcon = sectionItem.querySelector('.navigation-section-icon[data-action="delete"]');
  deleteIcon.addEventListener("click", function() {
    sectionItem.remove();
  })
}

try {
  let formNavigationEdit = document.querySelector("#form_navigation-edit");
  // --------------------------------------------------
  // section toggle
  // --------------------------------------------------
  let settingNavigationSection = formNavigationEdit.querySelectorAll(".setting-navigation-section");
  // process each element of a particular navigation individually
  settingNavigationSection.forEach(function(sectionItem) {
    addNavigationSectionToggleEventListener(sectionItem);
    addNavigationSectionDeleteEventListener(sectionItem);
    // make section draggable
    makeDraggable(sectionItem);
    // initialize the state of the section
    toggleSection(sectionItem, {
      initialize: true
    });
  })
  // --------------------------------------------------
  // navigation update
  // --------------------------------------------------
  formNavigationEdit.addEventListener("submit", function(event) {
    event.preventDefault();
    // ----------
    // navigation
    // ----------
      // get the data of the particular navigation item
      let navigationUuid = formNavigationEdit.dataset.uuid;
      let navigationCode = formNavigationEdit.querySelector('input[name="navigation-code"]').value;
      let navigationName = formNavigationEdit.querySelector('input[name="navigation-name"]').value;
      // get all sections inside the navigation
      let settingNavigationSection = formNavigationEdit.querySelectorAll(".setting-navigation-section");
      // initialize the data of particular navigation
      let navigationData = {};
      if (navigationUuid === "") {
        navigationData.uuid = null;
      } else {
        navigationData.uuid = navigationUuid;
      }
      navigationData.code = navigationCode;
      navigationData.name = navigationName;
      navigationData.section = [];
      // iterate over the sections of the individual navigation
      // ----------
      // navigation section
      // ----------
      settingNavigationSection.forEach(function(settingNavigationSectionItem) {
        console.log(settingNavigationSectionItem)
        let navigationSectionData = {};
        // check if the navigation sections is a section or links to a single resource
        if (settingNavigationSectionItem.dataset.navigationSubsection === "true") {
          let navigationSectionName = settingNavigationSectionItem.querySelector('input[name="navigation-section-name"]').value;
          let navigationSectionResourceUuid = settingNavigationSectionItem.querySelectorAll(".multi-select_navigation-section-page .multi-select_result");
          let tmpArray = [];
          navigationSectionResourceUuid.forEach(function(navigationSectionResourceUuidItem) {
            let navigationSectionResourceData = {};
            navigationSectionResourceData.group = "page";
            navigationSectionResourceData.uuid = navigationSectionResourceUuidItem.dataset.uuid;
            tmpArray.push(navigationSectionResourceData);
          });
          navigationSectionData.subsection = true;
          navigationSectionData.name = navigationSectionName;
          navigationSectionData.resource = tmpArray;
        } else {
          let tmpArray = [];
          let navigationResourceUuid = null;
          try {
            navigationResourceUuid = settingNavigationSectionItem.querySelector(".multi-select_navigation-page .multi-select_result").dataset.uuid;
          } catch(error) {
            console.log(error)
          }
          navigationSectionData.subsection = false;
          let navigationResourceData = {
            group: "page",
            uuid: navigationResourceUuid
          };
          tmpArray.push(navigationResourceData);
          navigationSectionData.resource = tmpArray;
        }
        navigationData.section.push(navigationSectionData);
      });
    // compile the data for the server
    let formData = {
      userUuid: userUuid,
      navigation: navigationData
    }
    console.log(formData);
    // pass the data to the server
    socket.emit("backend/navigation/edit", formData);
  })
} catch(error) {
  console.log(error)
}

// retrieve the status of the request
socket.on("backend/navigation/edit", function(data) {
  socketStatusOverlay(data);
})

// --------------------------------------------------
// title edit of expand
// --------------------------------------------------
let expandHeaderTitle = document.querySelectorAll(".expand-header_title");
expandHeaderTitle.forEach(function(item) {
  item.addEventListener("input", function() {
    let navigationSectionName = item.closest(".expand").querySelector('input[name="navigation-section-name"]');
    navigationSectionName.value = item.textContent
  })
})

let navigationSectionName = document.querySelectorAll('input[name="navigation-section-name"]');
navigationSectionName.forEach(function(item) {
  item.addEventListener("input", function() {
    let expandHeaderTitle = item.closest(".expand").querySelector(".expand-header_title");
    expandHeaderTitle.textContent = item.value;
  })
})
