// --------------------------------------------------
// global variables
// --------------------------------------------------
let statusOverlaySuccess = document.querySelector("#overlay-status-success");
let statusOverlayError = document.querySelector("#overlay-status-error");
let clipboardOverlay = document.querySelector("#overlay-status-clipboard");
const siteHeader = document.querySelector("#site-header");
const siteBody = document.querySelector("#site-body");
const siteFooter = document.querySelector("#site-footer");
const siteOverlay = document.querySelector("#site-overlay");
const focusElements = [siteHeader, siteBody, siteFooter];
const socket = io("/backend");

// --------------------------------------------------
// handling of status overlays
// --------------------------------------------------
function socketStatusOverlay(data) {
  console.log(data)
  if (typeof data == "object" && "status" in data) {
    switch (data.status) {
      case "success":
        showStatusOverlay(statusOverlaySuccess);
        break;
      case "error":
        showStatusOverlay(statusOverlayError);
        break;
    }
  }
}

// --------------------------------------------------
// file downloads
// --------------------------------------------------
// converts a buffer to a file and automatically downloads it
function downloadBlob(buffer, fileName) {
  // convert the buffer to a file
  let blob = new Blob([buffer], {type: "buffer"});
  // append an anonymous link to the DOM for downloading the file
  let tempLink = document.createElement("a");
  tempLink.href = window.URL.createObjectURL(blob);
  tempLink.download = fileName;
  // start the download
  tempLink.click();
  // remove the temporary element from the DOM again
  tempLink.remove();
}

// --------------------------------------------------
// handling of overlays
// --------------------------------------------------
// generic function for showing an overlay and defocusing the site content
function displayOverlay(overlay) {
  focusElements.forEach(function(item) {
    // check if item is defined (e.g. the backend does not have a footer)
    if (item) {
      // defocus all elements in the background
      item.classList.add("defocus");
      // wait until the transition is done to prevent the event firing directly
      item.ontransitionend = function() {
        // add a named event listener to be able to remove it again
        // hide the overlay when the user clicks outside of it
        item.addEventListener("click", clickedOutsideOverlay);
        // pass overlay to the event listener
        item.overlay = overlay;
      }
    }
  });
  // make the overlay visible
  overlay.classList.add("visible");
  overlay.classList.remove("hidden");
  // if there is an input element, highlight it
  if (overlay.dataset.autofocus == "true") {
    overlay.querySelector('input[type="text"]').focus();
  }
}
// generic function for hiding an overlay and refocusing the site content
function hideOverlay(overlay) {
  focusElements.forEach(function(item) {
    if (item) {
      item.classList.remove("defocus");
      // wait until the transition is done
      item.ontransitionend = function() {
        // remove the event listener again
        item.removeEventListener("click", clickedOutsideOverlay);
      }
    }
  });
  // make the overlay invisible
  overlay.classList.add("hidden");
  overlay.classList.remove("visible");
}

function clickedOutsideOverlay(event) {
  hideOverlay(event.currentTarget.overlay);
}
// --------------------------------------------------
// custom toggle switches
// --------------------------------------------------
function addToggleEventlistener(toggleItem) {
  toggleItem.addEventListener("click", function() {
    if (toggleItem.dataset.active === "true") {
      toggleItem.classList.remove("toggle_active");
      toggleItem.dataset.active = false;
    } else {
      toggleItem.classList.add("toggle_active");
      toggleItem.dataset.active = true;
    }
  })
}
try {
  var toggle = document.querySelectorAll(".toggle");
  // make the toggles switchable and enable the visual feedback
  // the state of the toggle needs to be read via the data attribute
  toggle.forEach(function(toggleItem) {
    if (toggleItem.dataset.active === "true") {
      toggleItem.classList.add("toggle_active")
    }
    addToggleEventlistener(toggleItem);
  })
} catch(error) {
  console.log(error)
}

// --------------------------------------------------
// custom toggle button
// --------------------------------------------------
let buttonSelect = document.querySelectorAll(".button-select");
if (buttonSelect) {
  buttonSelect.forEach(function(buttonSelectItem) {
    let indicator = buttonSelectItem.querySelector(".indicator");
    let selectOption = buttonSelectItem.querySelectorAll(".select-option");
    indicator.style.width = 100 / selectOption.length + "%";
    selectOption.forEach(function(selectOptionItem, index) {
      selectOptionItem.addEventListener("click", function() {
        indicator.style.left = 100 / selectOption.length * index + "%";
        buttonSelectItem.dataset.uuid = selectOptionItem.dataset.uuid
      })
    })
  })
}

let buttonMultiSelect = document.querySelectorAll(".button-multi-select");
if (buttonMultiSelect) {
  buttonMultiSelect.forEach(function(buttonMultiSelectItem) {
    let selectOption = buttonMultiSelectItem.querySelectorAll(".select-option");
    selectOption.forEach(function(selectOptionItem) {
      selectOptionItem.addEventListener("click", function(event) {
        if (event.target.dataset.active == "true") {
          event.target.dataset.active = "false"
        } else {
          event.target.dataset.active = "true"
        }
      })
    })
  })
}

// --------------------------------------------------
// custom select element for single values
// --------------------------------------------------
try {
  var select = document.querySelectorAll(".select");
  // apply the styles for all selects in the current document
  select.forEach(function(selectItem) {
    // get the necessary elements
    let selectOptionContainer = selectItem.querySelector(".select_option-container");
    let selectToggle = selectItem.querySelector(".select_toggle");
    let selectOptionActive = selectItem.querySelector(".select_option-active");
    let selectOptionItems = selectItem.querySelectorAll(".select_option-item");
    // make the options selectable and trigger the collapsing of the select element when an option is selected
    selectOptionItems.forEach(function(selectOptionItem) {
      selectOptionItem.onclick = function() {
        // set the data attribute of the active element
        selectOptionActive.dataset.resourceGroupUuid = selectOptionItem.dataset.resourceGroupUuid;
        // display the business name of the newly selected option item
        selectOptionActive.querySelector(".select_option-item-active").innerHTML = selectOptionItem.innerHTML;
        // collapse the options container
        switchSelect(selectToggle, selectOptionContainer);
      }
    })
    // set the max height of the option container
    setSelectOptionContainerHeight(selectOptionContainer);
    // make the item rows visible on click and animate the toggle
    selectOptionActive.onclick = function() {
      switchSelect(selectToggle, selectOptionContainer);
    }
  })
} catch {
  console.log("no select elements in the current document")
}

// function for setting the max height of the option container
// needs to be in global scope for elements that are hidden when the DOM is loaded (e.g. overlays) and thus have no height at this moment
function setSelectOptionContainerHeight(selectOptionContainer) {
  // get the height of one item row
  let selectOptionItemHeight = selectOptionContainer.querySelector(".select_option-item").clientHeight;
  // set the maximum visible elements, the rest needs to be scrolled
  selectOptionContainer.style.maxHeight = selectOptionItemHeight * 5 + "px";
}

// generic function for selecting and collapsing a custom select element
function switchSelect(selectToggle, selectOptionContainer) {
  if (selectOptionContainer.classList.contains("visible")) {
    // if the options are already visible
    selectToggle.classList.remove("select_toggle-active");
    selectOptionContainer.classList.remove("visible");
  } else {
    // if the options are not visible yet
    selectToggle.classList.add("select_toggle-active");
    selectOptionContainer.classList.add("visible")
  }
}

// generic function for showing an overlay and automatically hiding it again after some seconds
function showStatusOverlay(statusOverlay) {
  // show the overlay
  statusOverlay.classList.remove("overlay-status-hidden");
  // initialize the timeout
  let timeout;
  // set the timeout
  timeout = window.setTimeout(function() {
    // hide the overlay again
    statusOverlay.classList.add("overlay-status-hidden");
    // clear the timeout
    window.clearTimeout(timeout)
  }, 5000);
}

// --------------------------------------------------
// custom select element for multiple values
// --------------------------------------------------
function addMultiSelectEventlistener(multiSelectItem) {
  let multiSelectOptions = multiSelectItem.querySelector(".multi-select_options");
  let multiSelectOption = multiSelectItem.querySelectorAll(".multi-select_option");
  let multiSelectResult = multiSelectItem.querySelectorAll(".multi-select_result");

  let input = multiSelectItem.querySelector('input[name="multi-select_input"]');
  let results = multiSelectItem.querySelector(".multi-select_results");
  // when the input field is clicked for adding a new entry
  input.addEventListener("focus", function() {
    // display the availabe options to be selected
    multiSelectOptions.dataset.visible = "true";

  });
  // initialize a variable that makes sure that an option item is clickable and thtat the option container hides again when the input is unfocused and no option is clicked
  // otherwise the "blur" event would fire before the click event of the option was captured
  let mouseover = false;
  // when the option string input is not focused anymore
  input.addEventListener("blur", function() {
    // only hide the selection container when an option is not clicked
    if (mouseover == false) {
      // display the availabe options to be selected
      multiSelectOptions.dataset.visible = "false";
    }
  });
  // setup the main functionality for adding and removing items from the select element
  multiSelectOption.forEach(function (multiSelectOptionItem) {
    // add the event listeners that make sure the auto hiding of the option container works as expected
    multiSelectOptionItem.addEventListener("mouseover", function() {
      mouseover = true
    })
    multiSelectOptionItem.addEventListener("mouseout", function() {
      mouseover = false
    })
    // make all option items visible by default
    multiSelectOptionItem.dataset.visible = true;
    // handle already existing results
    // e.g. from database requests
    multiSelectResult.forEach(function(item) {
      if (item.dataset.uuid === multiSelectOptionItem.dataset.uuid) {
        multiSelectOptionItem.dataset.visible = false;
        let toggleItem = item.querySelector(".multi-select_result-toggle");
        addToggleEventListener(toggleItem);
      }
    })
    // when a select option is selected
    multiSelectOptionItem.addEventListener("click", function () {
      // make a copy of the node for further processing
      let copy = this.cloneNode(true);
      // hide the selected item so it can not be select twice
      this.classList.add("hidden")
      this.dataset.visible = "false";
      // initialize the dom elements
      let spanValue = document.createElement("span");
      spanValue.classList.add("multi-select_result-value");
      // option elements may contain multiple spans (e.g. for additional description)
      // move all span elements of the option into the result
      let multiSelectOptionNodes = copy.querySelectorAll("span");
      multiSelectOptionNodes.forEach(function(nodeItem) {
        spanValue.appendChild(nodeItem)
      })
      let spanToggle = document.createElement("span");
      spanToggle.classList.add("multi-select_result-toggle");
      addToggleEventListener(spanToggle);
      // create the html element and its childs for the selected items
      spanToggle.appendChild(document.createTextNode("x"));
      copy.innerHTML = "";
      copy.classList.replace("multi-select_option", "multi-select_result")
      copy.appendChild(spanValue);
      copy.appendChild(spanToggle);
      results.appendChild(copy);
      // make the select options invisible again after one was selected
      multiSelectOptions.classList.replace("visible", "hidden");
      // prepare for the next selection
      // empty the search input value again for a new search
      input.value = "";
      // iterate over all options for the select item
      multiSelectOption.forEach(function(item) {
        // if the option contains the "hidden" class due to the keyboard search, compare it to the data attribute and make it visible again for the next search request
        if (item.dataset.visible === "true" && item.classList.contains("hidden")) {
          item.classList.remove("hidden");
        }
      })
      validateLimit(multiSelectItem);
      // hide the selection container again
      multiSelectOptions.dataset.visible = "false";
    })
    validateLimit(multiSelectItem)
    // check if a limit is present
    // if the limit is reached, hide the input for adding more items
    function validateLimit(multiSelectItem) {
      let resultCount = multiSelectItem.querySelectorAll(".multi-select_result").length;
      let multiSelectInput = multiSelectItem.querySelector('input[name="multi-select_input"]');
      if (multiSelectItem.dataset.limit && resultCount >= multiSelectItem.dataset.limit) {
        multiSelectInput.classList.add("hidden")
      } else {
        multiSelectInput.classList.remove("hidden")
      }
    }
    // adds an event listener for the toggle of the individual select results
    // enable the functionality for removing a selected item again
    function addToggleEventListener(toggleItem) {
      toggleItem.addEventListener("click", function() {
        // display the item in the selection list again
        multiSelectOptionItem.classList.remove("hidden");
        multiSelectOptionItem.dataset.visible = true;
        // remove the item from the results list
        this.parentNode.remove();
        // display the input again
        validateLimit(multiSelectItem);
      });
    }

  })
  // search functionality
  // update the results after every keypress
  input.addEventListener("keydown", function() {
    // convert to uppercase for preventing case sensitivity
    let searchInput = input.value.toUpperCase();
    // get all options that are still available for selection
    let multiSelectOptionAvailable = multiSelectOptions.querySelectorAll('.multi-select_option:not([data-visible="false"])');
    // compare the input search value with all searchable options
    multiSelectOptionAvailable.forEach(function(optionItem) {
      // get the name of the item to be searched through
      let optionValue = optionItem.textContent;
      // evaluate wether the query and the value match
      if (optionValue.toUpperCase().indexOf(searchInput) > -1) {
        // if the search string matches the option
        optionItem.classList.remove("hidden")
      } else {
        // if the search string does not match the option
        optionItem.classList.add("hidden");
      }
    })
  })
  multiSelectOptionContainerHeight(multiSelectItem);
  // set the max width for the multi select option container
  function multiSelectOptionContainerHeight(multiSelectOptionContainer) {
    // get the height of one item row
    let multiSelectOptionItemHeight;
    if (multiSelectOptionContainer.querySelector('.multi-select_option[data-visible="true"]')) {
      multiSelectOptionItemHeight = multiSelectOptionContainer.querySelector('.multi-select_option[data-visible="true"]').clientHeight;
    } else {
      // fallback when all multi select items where selected and none is visible
      multiSelectOptionItemHeight = 12;
    }
    let multiSelectOptions = multiSelectOptionContainer.querySelector(".multi-select_options");
    // set the maximum visible elements, the rest needs to be scrolled
    multiSelectOptions.style.maxHeight = multiSelectOptionItemHeight * 5 + "px";
  }
}


try {
  let multiSelect = document.querySelectorAll(".multi-select");
  multiSelect.forEach(function (multiSelectItem) {
    addMultiSelectEventlistener(multiSelectItem);
  })
} catch (error) {
  console.log(error)
}

// --------------------------------------------------
// list search
// --------------------------------------------------
try {
  // in case there are multiple lists on the site with multiple search options
  // get all search toggles
  let searchToggle = document.querySelectorAll(".search_toggle-list");
  // get all corresponding search overlays
  // every overlay needs a toggle with the ".search_toggle-list" class
  let overlaySearch = document.querySelectorAll(".overlay-search");
  overlaySearch.forEach(function(overlaySearchItem, index) {
    // attaching an event listener for each overlay and the corresponding toggle
    searchToggle[index].addEventListener("click", function() {
      // display the overlay and blur the rest of the site
      displayOverlay(overlaySearchItem)
    });
    let searchResultContainer = overlaySearchItem.querySelector(".overlay-search-result-container");
    let searchOption = overlaySearchItem.querySelectorAll(".search-option");
    // search functionality
    let searchInput = overlaySearchItem.querySelector('input[name="search-input"]');
    searchInput.addEventListener("keydown", function() {
      searchResultContainer.classList.replace("hidden", "visible");
      let searchInputValue = searchInput.value.toUpperCase();
      searchOption.forEach(function(searchOptionItem) {
        let optionValue = searchOptionItem.textContent;
        if (optionValue.toUpperCase().indexOf(searchInputValue) > -1) {
          searchOptionItem.classList.remove("hidden")
        } else {
          searchOptionItem.classList.add("hidden")
        }
      })
    })
  })

} catch(error) {
  console.log(error)
  console.log("no search toggles")
}

// --------------------------------------------------
// form add section
// --------------------------------------------------
try {
  let contentForm = document.querySelectorAll(".content-form");
  contentForm.forEach(function(contentFormItem) {
    let formSectionAdd = contentFormItem.querySelectorAll(".form_section-add");
    formSectionAdd.forEach(function(formSectionAddItem) {
      formSectionAddItem.addEventListener("click", function() {
        // get the parent node
        let parentNode = this.parentNode;
        // get the last element before the add <div>
        let lastElement = this.previousElementSibling;
        // initialize the variable that will hold a clone of the element to add
        let copy;
        // when the list has drag and drop support the last element is always a drop indicator
        // it has to be made sure that the element before the last element (which actually needs to be copied) is handled
        if (lastElement.classList.contains("drop-indicator")) {
          // get the element before the last element
          let lastItem = lastElement.previousElementSibling;
          // write the element to the copy variable
          copy = lastItem.cloneNode(true);
        } else {
          // create a copy of the last element before the add <div>
          copy = lastElement.cloneNode(true);
        }
        // append the copy before the add element
        parentNode.insertBefore(copy, this);
        // reset uuid if one is present
        if (copy.dataset.uuid) {
          copy.dataset.uuid = "";
        }
        // ------------------------------
        // navigation
        // ------------------------------
        if (copy.classList.contains("setting-navigation-item")) {
          let settingNavigationSection = copy.querySelectorAll(".setting-navigation-section");
          // clear all drop indicators that were copied with so they can be installed cleanly again
          revokeDraggable(copy);
          settingNavigationSection.forEach(function(settingNavigationSectionItem) {
            makeDraggable(settingNavigationSectionItem);
            addNavigationSectionToggleEventListener(settingNavigationSectionItem);
            // enable toggle functionality
            let toggle = settingNavigationSectionItem.querySelectorAll(".toggle");
            toggle.forEach(function(toggleItem) {
              addToggleEventlistener(toggleItem);
            })
            let multiSelect = settingNavigationSectionItem.querySelectorAll(".multi-select");
            multiSelect.forEach(function(multiSelectItem) {
              addMultiSelectEventlistener(multiSelectItem);
            })
          })
          let navigationName = copy.querySelector('input[name="navigation-name"]');
          let navigationCode = copy.querySelector('input[name="navigation-code"]');
          navigationName.value = "";
          navigationCode.value = "";
        }
        // ------------------------------
        // navigation section
        // ------------------------------
        if (copy.classList.contains("setting-navigation-section")) {
          makeDraggable(copy);
          addNavigationSectionToggleEventListener(copy);
          // enable toggle functionality
          let toggle = copy.querySelectorAll(".toggle");
          toggle.forEach(function(toggleItem) {
            addToggleEventlistener(toggleItem);
          })
          let multiSelect = copy.querySelectorAll(".multi-select");
          multiSelect.forEach(function(multiSelectItem) {
            addMultiSelectEventlistener(multiSelectItem);
          })
        }
      })
    })
  })

} catch(error) {
  console.log("error: " + error)
}
// --------------------------------------------------
// make elements draggable
// --------------------------------------------------
// drag element needs to be in global scope
let dragElement;
// enables drag and drop functionality of an element
// adds a single drop indicator before and after the element
function makeDraggable(element) {
  // set the html attribute for general drag and drop support
  element.draggable = "true";
  // get the parent of the element to drag
  let parentNode = element.parentNode;
  // create the html element for indicating a drop zone
  let dropIndicator = document.createElement("div");
  dropIndicator.classList.add("drop-indicator");
  // enable the drop functionality on the drop zone
  makeDroppable(dropIndicator);
  // insert the dropIndicator after the last element
  parentNode.insertBefore(dropIndicator, element.nextSibling);
  // the first element of a droppable list needs also a drop indicator before
  if (parentNode.querySelectorAll(".drop-indicator").length === 1) {
    // write the copy into a variable
    let dropIndicatorClone = dropIndicator.cloneNode(true);
    // the event listeners need to be attached again since cloneNode does not copy them
    makeDroppable(dropIndicatorClone);
    // insert the clone before the element to drag
    parentNode.insertBefore(dropIndicatorClone, element);
  };
  // write the currently dragged element into the global variable
  element.addEventListener("dragstart", function(event) {
    dragElement = event.target;
  })
}
// TO DO
// removes drag and drop functionality
function revokeDraggable(parentItem) {
  parentItem.querySelectorAll(".drop-indicator").forEach(function(dropIndicatorItem) {
    dropIndicatorItem.remove();
  })
}
function makeDroppable(dropIndicator) {
  // highlight the potential dropzone when it is hovered
  dropIndicator.addEventListener("dragenter", toggleDropIndicator);
  // hide the dropzone after it is left and nothing was dropped
  dropIndicator.addEventListener("dragleave", toggleDropIndicator);
  dropIndicator.addEventListener("dragover", function(event) {
    // prevent the default behavior for making a custom solution possible
    event.preventDefault();
  })
  dropIndicator.addEventListener("drop", function(event) {
    // prevent the default behavior for making a custom solution possible
    event.preventDefault();
    // hide the drop indicator again
    toggleDropIndicator();
    // get the drop indicator that was above the dragged element in the original position
    let dropIndicatorAbove = dragElement.previousElementSibling;
    // make sure the target is in another row before executing the drop
    if (dropIndicatorAbove !== event.target) {
      // reposition the dragged element
      dragElement.parentNode.removeChild(dragElement);
      event.target.parentNode.insertBefore(dragElement, event.target.nextSibling);
      // reposition the drop indicator that was above the dragged element
      dragElement.parentNode.removeChild(dropIndicatorAbove);
      event.target.parentNode.insertBefore(dropIndicatorAbove, dragElement.nextSibling);
    }
  })
  // display the dropzone when its hovered with the drag element
  function toggleDropIndicator() {
    dropIndicator.classList.toggle("opaque")
  }
}

// --------------------------------------------------
// update slug previews
// --------------------------------------------------
function updateSlugPreview() {
  let slugPreview = this.parentNode.querySelector("#slug-preview-value");
  slugPreview.textContent = this.value;
}
