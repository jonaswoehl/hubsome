// --------------------------------------------------
// get css styles
// --------------------------------------------------
const css = {
  variable: {
    color: {
      dark_shade_1: getComputedStyle(document.documentElement).getPropertyValue("--color-elaskon-generic-dark-shade-1"),
      dark_shade_2: getComputedStyle(document.documentElement).getPropertyValue("--color-elaskon-generic-dark-shade-2"),
      dark_shade_3: getComputedStyle(document.documentElement).getPropertyValue("--color-elaskon-generic-dark-shade-3"),
      hyperlink: getComputedStyle(document.documentElement).getPropertyValue("--color-elaskon-generic-hyperlink"),
      green: getComputedStyle(document.documentElement).getPropertyValue("--color-elaskon-product-accent-green"),
      web_darkgrey: getComputedStyle(document.documentElement).getPropertyValue("--color-elaskon-web-darkgrey"),
      white: getComputedStyle(document.documentElement).getPropertyValue("--color-elaskon-generic-white")
    }
  }
}


const siteContent = document.querySelector("#site-content");
let userUuid = siteContent.dataset.userUuid;

// --------------------------------------------------
// overlays
// --------------------------------------------------
let overlayProgress = document.querySelector(".overlay-progress");

window.addEventListener("load", function() {
  siteContent.classList.remove("preload");
})

function toggleAllOtherOverlays(displayOverlay) {
  let siteOverlay = document.querySelector("#site-overlay");
  Array.from(siteOverlay.children).forEach(function(siteOverlayItem) {
    if (siteOverlayItem !== displayOverlay) {
      siteOverlayItem.classList.toggle("defocus");
    }
  })
}

// --------------------------------------------------
// custom inputs
// --------------------------------------------------
// --------------------
// multi select
// --------------------
// ----------
// visible on site load
// ----------
let multiSelect = document.querySelectorAll(".multi-select");
if (multiSelect) {
  updateMultiSelectVisibility(multiSelect);
}
// --------------------
// toggle switch
// --------------------
// ----------
// visible on site load
// ----------
let toggle = document.querySelectorAll(".toggle");
// make the toggles switchable and enable the visual feedback
// the state of the toggle needs to be read via the data attribute
if (toggle) {
  toggle.forEach(function(toggleItem) {
    if (toggleItem.dataset.active === "true") {
      toggleItem.classList.add("toggle_active")
    }
    addToggleEventlistener(toggleItem);
  })
}
// ----------
// dynamically added
// ----------
let observer = new MutationObserver(function(mutationList) {
  // iterate over all detected changes
  mutationList.forEach(function(mutationItem) {
    let multiSelect = mutationItem.target.querySelectorAll(".multi-select");
    if (multiSelect.length > 0) {
      updateMultiSelectVisibility(multiSelect)
    }
    let toggle = mutationItem.target.querySelectorAll(".toggle");
    if (toggle) {
      updateToggleVisibility(toggle)
    }
  })
});
// start observing the changes
observer.observe(siteContent, {
  attributes: false,
  characterData: false,
  childList: true,
  subtree: true
})
// ----------
// shared function that updates all multi select items once they become visible
// ----------
function updateMultiSelectVisibility(multiSelect) {
  multiSelect.forEach(function (multiSelectItem) {
    let callback = function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          addMultiSelectEventlistener(multiSelectItem);
        }
      })
    }
    let observer = new IntersectionObserver(callback);
    observer.observe(multiSelectItem);
  })
}
function updateToggleVisibility(toggle) {
  toggle.forEach(function(toggleItem) {
    let callback = function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          addToggleEventlistener(toggleItem);
        }
      })
    }
    let observer = new IntersectionObserver(callback);
    observer.observe(toggleItem);
  })
}

// --------------------------------------------------
// backend main navigation
// --------------------------------------------------
let navigationContainer = document.querySelector(".navigation-container");
let navigation = navigationContainer.querySelector(".navigation");
let navigationList = navigationContainer.querySelector(".navigation-list");
let backendNavigationGroupTitle = navigationContainer.querySelectorAll(".navigation-group-title");
let navigationGroupTitle = navigationContainer.querySelectorAll(".navigation-group-title");
navigationGroupTitle.forEach(function(navigationGroupTitleItem) {
  let navigationGroupItem = navigationGroupTitleItem.parentNode.querySelector(".navigation-group-item");
  navigationGroupTitleItem.addEventListener("click", function() {
    navigationGroupItem.dataset.visible = "true";
    navigationList.dataset.navigationGroupVisible = "true";
  })
  let navigationGroupItemButton = navigationGroupTitleItem.parentNode.querySelector(".navigation-group-item-button");
  navigationGroupItemButton.addEventListener("click", function() {
    delete navigationGroupItem.dataset.visible;
    delete navigationList.dataset.navigationGroupVisible;
  })
})

// ----------
// handling of navigation toggle
// ----------
let navigationToggle = document.querySelector("#navigation-toggle");
// get the user id to automatically store the navigation state (visible/hidden)


// set the navgation visibility on site load after the last state was fetched from the database
if (navigation.dataset.visible == "false") {
  navigation.classList.toggle("transparent");
  navigationContainer.classList.toggle("navigation-container-hidden");
}

// handle clicking on the toggle
navigationToggle.addEventListener("click", function() {
  if (navigation.dataset.visible == "false") {
    // when navigation was closed
    navigationContainer.classList.toggle("navigation-container-hidden");
    navigationContainer.addEventListener("transitionend", showNavigation);
  } else {
    // when navigation was opened
    navigation.classList.toggle("transparent");
    navigation.addEventListener("transitionend", hideNavigation)
  }
})

// shows the navigation after the transition of the navigation container was completed
// needs to be a named function so the event listener can be removed again
function showNavigation() {
  navigation.dataset.visible = "true"
  navigation.classList.toggle("transparent");
  navigationContainer.removeEventListener("transitionend", showNavigation);
  socket.emit("backend/user/config/navigation/visibility", {
    user_uuid: userUuid,
    visible: true
  });

}
// hides the navigation after the transition of the navigation was completed
// needs to be a named function so the event listener can be removed again
function hideNavigation() {
  navigation.dataset.visible = "false"
  navigationContainer.classList.toggle("navigation-container-hidden");
  navigation.removeEventListener("transitionend", hideNavigation);
  socket.emit("backend/user/config/navigation/visibility", {
    user_uuid: userUuid,
    visible: false
  });
}

let navigationUserToggle = document.querySelector("#navigation-user_toggle");
let navigationUser = document.querySelector("#navigation-user");
navigationUserToggle.addEventListener("click", function() {
  displayOverlay(navigationUser)
})

// --------------------------------------------------
// post, page editor
// --------------------------------------------------
try {
  var editor = document.querySelectorAll(".editor");
  editor.forEach(function(editorItem) {
    // --------------------
    // syntax highliting
    // --------------------
    let editorCodeInput = editorItem.querySelector(".editor-input");
    let editorCodePreview = editorItem.querySelector(".editor-preview");
    // display and format the html available on site load
    updateEditorPreview();
    // prevent default key behavior for individual control
    editorCodeInput.addEventListener("keydown", function(event) {
      // prevent tab behaviour
      if (event.keyCode == 9) {
        event.preventDefault();
        let start = this.selectionStart;
        let end = this.selectionEnd;
        // place caret in the correct location
        this.value = this.value.substring(0, start) + "\t" + this.value.substring(end);
        this.selectionStart = this.selectionEnd = start + 1;
        // handle tab by regex rules
        updateEditorPreview();
      }
      // enter key
      if (event.keyCode == 13) {
        // prevent the default adding of a linebreak
        event.preventDefault();
        // get the cursor position
        let start = this.selectionStart;
        let end = this.selectionEnd;
        // get the text before the cursor position for further processing
        let textBefore = editorCodeInput.value.substring(0, start);
        if (textBefore.slice(-1) == ">") {
          // get the index of the last occurence of the "<" indicating a a tag (opening or closing)
          let lastIndex = textBefore.lastIndexOf("<");
          // extract the actual string of the tag
          let lastTagBeforeCursor = textBefore.substring(lastIndex, start);
          // check if the tag is an opening tag
          if (lastTagBeforeCursor.includes("/") == true) {
            addRegularLinebreak();
          } else {
            // insert a linebreak and a tab for nicer code formatting
            this.value = this.value.substring(0, start) + "\r\t\r" + this.value.substring(end);
            // re-position the cursor
            this.selectionStart = this.selectionEnd = start + 2;
          }
        } else {
          addRegularLinebreak();
        }
        function addRegularLinebreak() {
          // only insert a regular line break
          editorCodeInput.value = editorCodeInput.value.substring(0, start) + "\r" + editorCodeInput.value.substring(end);
          // re-position the cursor
          editorCodeInput.selectionStart = editorCodeInput.selectionEnd = start + 1;
        }
        updateEditorPreview();
      }
      // toggle code snippet importer
      if (event.altKey && event.keyCode == 32) {
        event.preventDefault();
        let editorInsert = document.querySelector("#editor-insert");
        displayOverlay(editorInsert);
      }
    })
    editorCodeInput.addEventListener("input", updateEditorPreview);
    // update the HTML preview container by calling this function
    function updateEditorPreview() {
      let regex;
      let matches;
      // get the input of the editor field
      let inputValue = editorCodeInput.value;
      editorCodePreview.innerHTML = "";
      let start = editorCodeInput.selectionStart;
      let end = editorCodeInput.selectionEnd;
      let inputUntilStart = inputValue.substring(start, 0);
      let inputFromStart = inputValue.substring(end);
      let regexWhiteSpace = /[^\S\t\n\r]/g;
      try {

        switch (editorItem.dataset.language) {
          case "html":
            // ----------
            // HTML
            // ----------
            // auto complete
            let lastTagBeforeCursor = inputUntilStart.substring(inputUntilStart.lastIndexOf("<"), inputUntilStart.lastIndexOf(">") + 1);
            let openTagRegex = new RegExp(lastTagBeforeCursor, "g");
            let closeTagRegex = new RegExp(generateClosingTag(lastTagBeforeCursor), "g");
            let regexTag = /<[^\/].*?>/g;
            let regexHandlebars = /\{\{/g;
            let regexQuotationMark = /\"|\'/g;
            let tagAmountBeforeCursor = Array.from(inputUntilStart.matchAll(openTagRegex)).length;
            let tagAmountAfterCursor = Array.from(inputFromStart.matchAll(closeTagRegex)).length;
            let skipTags = ["<br>", "<img>"];
            // html tags
            if (regexTag.test(lastTagBeforeCursor) && tagAmountBeforeCursor > tagAmountAfterCursor && skipTags.includes(lastTagBeforeCursor) == false && (regexWhiteSpace.test(inputFromStart.charAt(0)) || inputFromStart.length == 0)) {
              editorCodeInput.value = editorCodeInput.value.substring(0, start) + generateClosingTag(lastTagBeforeCursor) + editorCodeInput.value.substring(end);
              editorCodeInput.selectionStart = editorCodeInput.selectionEnd = start;
            }
            // handlebars brackets
            if (regexHandlebars.test(inputUntilStart.substring(inputUntilStart.length - 2, inputUntilStart.length))) {
              editorCodeInput.value = editorCodeInput.value.substring(0, start) + "}}" + editorCodeInput.value.substring(end);
              editorCodeInput.selectionStart = editorCodeInput.selectionEnd = start;
            }
            // quotation marks
            if (regexQuotationMark.test(inputUntilStart.substring(inputUntilStart.length - 1, inputUntilStart.length))) {
              editorCodeInput.value = editorCodeInput.value.substring(0, start) + '"' + editorCodeInput.value.substring(end);
              editorCodeInput.selectionStart = editorCodeInput.selectionEnd = start;
            }
            // define the regex rules for all tags
            regex = /(?<space>[^\S\t\n\r])|(?<linebreak>\r\n|\r|\n)|(?<tab>(\t))|(?<comment>\{\{!--.*?--\}\}|<!--.*?-->)|(?<tag><(?<tagname>.*?)>|<\/.*?>)|(?<function>#.*?[^\s]+|\/.*?[^\}\}]+|else)|(?<handlebars>\{\{|\}\})|(?<regular>.)/g;
            matches = inputValue.matchAll(regex);
            Array.from(matches).forEach(function(match, matchIndex) {
              let lastChild = editorCodePreview.lastChild;
              let span = document.createElement("span");
              let directMatch = match[0];
              let content = document.createTextNode(directMatch);
              if (match.groups.regular) {
                // ----------
                // regular text
                // ----------
                if (lastChild && lastChild.classList.contains("editor-code_html-regular")) {
                  // if the last node was a text element, expand it for a nicer DOM-structure
                  lastChild.innerHTML += directMatch
                } else {
                  span.classList.add("editor-code_html-regular");
                  content = document.createTextNode(directMatch);
                  span.appendChild(content)
                  editorCodePreview.appendChild(span)
                }
              } else if (match.groups.comment) {
                span.classList.add("editor-code_html-comment");
                content = document.createTextNode(directMatch);
                span.appendChild(content);
                editorCodePreview.appendChild(span);
              } else if (match.groups.handlebars) {
                span.classList.add("editor-code_html-handlebars");
                content = document.createTextNode(directMatch);
                span.appendChild(content);
                editorCodePreview.appendChild(span);
              } else if (match.groups.function) {
                span.classList.add("editor-code_html-function");
                content = document.createTextNode(directMatch);
                span.appendChild(content);
                editorCodePreview.appendChild(span);
              } else if (match.groups.space) {
                // ----------
                // spaces
                // ----------
                span.classList.add("editor-code_html-space");
                span.innerHTML = "<pre>&nbsp;</pre>"
                editorCodePreview.appendChild(span)
              } else if (match.groups.linebreak) {
                // ----------
                // line linebreaks
                // ----------
                let linebreak = document.createElement("br");
                span.classList.add("editor-code_html-linebreak");
                span.appendChild(linebreak);
                editorCodePreview.appendChild(span);
              } else if (match.groups.tab) {
                // ----------
                // tabs
                // ----------
                span.classList.add("editor-code_html-tab");
                span.innerHTML = "<pre>&#9;</pre>";
                editorCodePreview.appendChild(span)
              } else if (match.groups.tag) {
                // ----------
                // tags
                // ----------
                let tagName = directMatch.replace(/<|>|\//g, "").split(" ");
                // prepare the parent <span>
                span.classList.add("editor-code_html-tag");
                if (tagName.length > 0) {
                  span.classList.add("editor-code_html-tag-" + tagName[0]);
                }
                content = document.createTextNode(directMatch);
                // ----------
                // extract the attributes from the tag, if available
                // ----------
                // get an array of all attributes in the tag block
                let attributeBlock = directMatch.split(/\s/g);
                if (attributeBlock.length > 1) {
                  // get the actual tag name
                  let tagStart = document.createTextNode(attributeBlock[0]);
                  // start constructing the span
                  span.appendChild(tagStart);
                  // remove the first element which is the tag name
                  attributeBlock.shift();
                  // re-concat strings that where split by a whitespace but belong together (e.g. inline styles)
                  attributeBlock.forEach(function(item, index) {
                    if (/\:/g.test(item.slice(-1))) {
                      // get the index where the quotation mark is closed again to identify the area where the whitespaces should be processed
                      let indexEnd = attributeBlock.findIndex(function(item2, index2) {
                        // make sure that the index to be found comes after the index of the current match
                        return index2 > index && /\"/g.test(item2)
                      })
                      // concat the items where the whitespaces should be processed
                      for (let i = index; i < indexEnd; i++) {
                        item += " " + attributeBlock[i + 1]
                      }
                      // delete the processed items so they are not rendered twice
                      attributeBlock.splice(index, indexEnd - index + 1, item)
                    }
                  })
                  // construct an own span group for each attribute
                  attributeBlock.forEach(function(attributeItem) {
                    // initialize the <span> objects per attribute
                    let spanAttribute = document.createElement("span");
                    let spanValue = document.createElement("span");
                    // cut off the quotation marks of the definitions to be able to style them differently
                    attributeItem.replace(/\"/g, " ");
                    // split the attribute definitions into an array containing the attribute and its value
                    let tmp = attributeItem.replace(/\"|<|>/g, "").split("=");
                    // create the span for the name of the attribute
                    let spanAttributeContent = document.createTextNode(" " + tmp[0]);
                    spanAttribute.classList.add("editor-code_html-attribute");
                    spanAttribute.appendChild(spanAttributeContent);
                    // append the attribute and its value as separate <span>s to the actual <span>
                    span.appendChild(spanAttribute);
                    // create the span for the value of the attribute
                    let spanValueContent = document.createTextNode("");
                    if (tmp[1]) {
                      spanValueContent = document.createTextNode(tmp[1]);
                    }
                    spanValue.classList.add("editor-code_html-attribute-value");
                    if (span.lastChild.classList.contains("editor-code_html-attribute-value") == false) {
                      span.appendChild(document.createTextNode('="'))
                    }
                    spanValue.appendChild(spanValueContent);
                    span.appendChild(spanValue);
                    if (span.lastChild.classList.contains("editor-code_html-attribute-value") == true) {
                      span.appendChild(document.createTextNode('"'))
                    }


                  });
                  // close the tag again
                  span.appendChild(document.createTextNode(">"));
                } else {
                  // if no attributes where found just append the <tag>
                  span.appendChild(content)
                }
                // apend the span for the whole match
                editorCodePreview.appendChild(span);
              }
            })
            break;
          case "text":
            // ----------
            // regular text
            // ----------
            regex = /(?<space>[^\S\t\n\r])|(?<linebreak>\r\n|\r|\n)|(?<tab>(\t))|(?<regular>[a-zA-Z,\.;-]|\d)/g;
            matches = inputValue.matchAll(regex);
            Array.from(matches).forEach(function(match, matchIndex) {
              let lastChild = editorCodePreview.lastChild;
              let span = document.createElement("span");
              let directMatch = match[0];
              let content = document.createTextNode(directMatch);
              if (match.groups.regular) {
                // ----------
                // regular text
                // ----------
                if (lastChild && lastChild.classList.contains("editor-code_html-regular")) {
                  // if the last node was a text element, expand it for a nicer DOM-structure
                  lastChild.innerHTML += directMatch
                } else {
                  span.classList.add("editor-code_html-regular");
                  content = document.createTextNode(directMatch);
                  span.appendChild(content)
                  editorCodePreview.appendChild(span)
                }
              } else if (match.groups.space) {
                // ----------
                // spaces
                // ----------
                if (lastChild && lastChild.classList.contains("editor-code_html-regular")) {
                  // if the last node was a text element, expand it for a nicer DOM-structure
                  lastChild.innerHTML += "&nbsp;"
                } else {
                  span.classList.add("editor-code_html-space");
                  span.innerHTML = "<pre>&nbsp;</pre>"
                  editorCodePreview.appendChild(span)
                }
              } else if (match.groups.linebreak) {
                // ----------
                // line linebreaks
                // ----------
                let linebreak = document.createElement("br");
                span.classList.add("editor-code_html-linebreak");
                span.appendChild(linebreak);
                editorCodePreview.appendChild(span);
              };
            });
            break;
          case "css":
            // ----------
            // CSS
            // ----------
            // auto complete
            // brackets
            let lastBracketBeforeCursor = inputUntilStart.substring(inputUntilStart.lastIndexOf("{"), inputUntilStart.lastIndexOf("}") + 1);
            let regexBracket = /{|}/g;
            let bracketAmountBeforeCursor = Array.from(inputUntilStart.matchAll(/{/g)).length;
            let bracketAmountAfterCursor = Array.from(inputFromStart.matchAll(/}/g)).length;
            if (regexBracket.test(lastBracketBeforeCursor) && bracketAmountBeforeCursor > bracketAmountAfterCursor && (regexWhiteSpace.test(inputFromStart.charAt(0)) || inputFromStart.length == 0)) {
              editorCodeInput.value = editorCodeInput.value.substring(0, start) + "}" + editorCodeInput.value.substring(end);
              editorCodeInput.selectionStart = editorCodeInput.selectionEnd = start;
            }
            regex = /(?<space>[^\S\t\n\r])|(?<linebreak>\r\n|\r|\n)|(?<tab>(\t))|\.(?<class>.*?)|\#(?<id>.*?)\s|(?<function>.*?)\(|(?<bracket>{|})|(?<attribute>.*?):|(?<value>.*?);|(?<regular>[a-zA-Z,\.;:-\s]|\d)/gm;
            matches = inputValue.matchAll(regex);
            Array.from(matches).forEach(function(match, matchIndex) {
              let lastChild = editorCodePreview.lastChild;
              let span = document.createElement("span");
              let directMatch = match[0];
              let content = document.createTextNode(directMatch);
              if (match.groups.class) {
                // ----------
                // regular text
                // ----------
                if (lastChild && lastChild.classList.contains("editor-code_css-class")) {
                  // if the last node was a text element, expand it for a nicer DOM-structure
                  lastChild.innerHTML += directMatch
                } else {
                  span.classList.add("editor-code_css-class");
                  content = document.createTextNode(directMatch);
                  span.appendChild(content)
                  editorCodePreview.appendChild(span)
                }
              } else if (match.groups.id) {
                // ----------
                // regular text
                // ----------
                if (lastChild && lastChild.classList.contains("editor-code_css-id")) {
                  // if the last node was a text element, expand it for a nicer DOM-structure
                  lastChild.innerHTML += directMatch
                } else {
                  span.classList.add("editor-code_css-id");
                  content = document.createTextNode(directMatch);
                  span.appendChild(content)
                  editorCodePreview.appendChild(span)
                }
              } else if (match.groups.bracket) {
                span.classList.add("editor-code_css-bracket");
                span.appendChild(content);
                editorCodePreview.appendChild(span);
              } else if (match.groups.attribute) {
                // ----------
                // regular text
                // ----------
                if (lastChild && lastChild.classList.contains("editor-code_css-attribute")) {
                  // if the last node was a text element, expand it for a nicer DOM-structure
                  lastChild.innerHTML += directMatch
                } else {
                  span.classList.add("editor-code_css-attribute");
                  content = document.createTextNode(directMatch);
                  span.appendChild(content)
                  editorCodePreview.appendChild(span)
                }
              } else if (match.groups.value) {
                // ----------
                // regular text
                // ----------
                if (lastChild && lastChild.classList.contains("editor-code_css-value")) {
                  // if the last node was a text element, expand it for a nicer DOM-structure
                  lastChild.innerHTML += directMatch
                } else {
                  span.classList.add("editor-code_css-value");
                  content = document.createTextNode(directMatch);
                  span.appendChild(content)
                  editorCodePreview.appendChild(span)
                }
              } else if (match.groups.regular) {
                // ----------
                // regular text
                // ----------
                if (lastChild && lastChild.classList.contains("editor-code_html-regular")) {
                  // if the last node was a text element, expand it for a nicer DOM-structure
                  lastChild.innerHTML += directMatch
                } else {
                  span.classList.add("editor-code_html-regular");
                  content = document.createTextNode(directMatch);
                  span.appendChild(content)
                  editorCodePreview.appendChild(span)
                }
              } else if (match.groups.space) {
                // ----------
                // spaces
                // ----------
                if (lastChild && lastChild.classList.contains("editor-code_html-regular")) {
                  // if the last node was a text element, expand it for a nicer DOM-structure
                  lastChild.innerHTML += "&nbsp;"
                } else {
                  span.classList.add("editor-code_html-space");
                  span.innerHTML = "<pre>&nbsp;</pre>"
                  editorCodePreview.appendChild(span)
                }
              } else if (match.groups.tab) {
                // ----------
                // tabs
                // ----------
                span.classList.add("editor-code_html-tab");
                span.innerHTML = "<pre>&#9;</pre>";
                editorCodePreview.appendChild(span)
              } else if (match.groups.linebreak) {
                // ----------
                // line linebreaks
                // ----------
                let linebreak = document.createElement("br");
                span.classList.add("editor-code_html-linebreak");
                span.appendChild(linebreak);
                editorCodePreview.appendChild(span);
              };
            });
            break;
        }
        // sort to rows
        let currentNodes = editorCodePreview.childNodes;
        let rowArray = [];
        let lineDiv = document.createElement("div");
        let divRowNumber = document.createElement("div");
        divRowNumber.classList.add("editor-code_html-line_number");
        let divRowContent = document.createElement("div");
        divRowContent.classList.add("editor-code_html-line_content");
        lineDiv.classList.add("editor-code_html-line");
        lineDiv.appendChild(divRowNumber);
        lineDiv.appendChild(divRowContent);
        let lineNumber = 1;
        divRowNumber.textContent = lineNumber;
        if (currentNodes.length > 0) {
          currentNodes.forEach(function(nodeItem, index) {
            divRowNumber.textContent = lineNumber;
            divRowContent.appendChild(nodeItem.cloneNode(true));
            if (nodeItem.classList.contains("editor-code_html-linebreak")) {
              lineNumber++;
              rowArray.push(lineDiv.cloneNode(true));
              divRowNumber.textContent = lineNumber;
              divRowContent.innerHTML = "";
            }
            if (index == currentNodes.length - 1) {
              rowArray.push(lineDiv.cloneNode(true));
            }
          })
        } else {
          divRowNumber.textContent = lineNumber;
          rowArray.push(lineDiv.cloneNode(true));
        }
        editorCodePreview.innerHTML = "";
        rowArray.forEach(function(item) {
          editorCodePreview.appendChild(item);
        });
        if (editorCodePreview.offsetHeight > 0) {
          editorCodeInput.style.height = editorCodePreview.offsetHeight + "px";
        }
      } catch(error) {
        console.log(error)
        editorCodePreview.textContent = inputValue;
      }
    }
    // --------------------
    // tracking of changes
    // --------------------
    let observer = new MutationObserver(function(mutationList) {
      // iterate over all detected changes
      mutationList.forEach(function(mutationItem) {
        // filter out certain changes to prevent infinite loops or interpret the expanding animation as change
        let regex = /data-update|class/g;
        // if any other change was detected, mark the parent expand element as updated
        if (regex.test(mutationItem.attributeName) == false) {
          editorItem.dataset.update = "true";
        }
      })
    });
    // start observing the changes
    observer.observe(editorItem, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true
    })
  })
} catch(error) {
  console.log(error)
}

function generateClosingTag(openingTag) {
  // generate the respective closing tag for auto-completion
  // make sure that additional attributes are not copied into the closing tag
  let closingTag = openingTag.split(" ")[0].replace("<", "</");
  // if attributes where in the opening tag, the generated closing tag does not end with ">" by default
  if (closingTag.slice(-1) !== ">") {
    closingTag += ">"
  };
  return closingTag;
}

// --------------------------------------------------
// slug preview
// --------------------------------------------------
let inputSlug = document.querySelector('input[name="slug"]');
if (inputSlug) {
  inputSlug.addEventListener("input", updateSlugPreview);
}

// --------------------------------------------------
// editor sidebar
// --------------------------------------------------
let editorSidebar = document.querySelector("#editor_sidebar");
if (editorSidebar) {
    let editorSidebarToggle = document.querySelector("#editor_sidebar-toggle");
    let editorSidebarContent = editorSidebar.querySelector(".editor-sidebar-content");
    let editorMain = editorSidebar.parentElement.querySelector(".content-editor-main");
    let editorSidebarSlideWidth;
    // ----------
    // sidebar toggle
    // ----------
    editorSidebarToggle.addEventListener("click", function(event) {
      // check if the sidebar is already opened
      if (editorSidebar.dataset.visible == "false") {
        // sidebar is not open yet
        editorSidebar.dataset.visible = "true";
        editorSidebar.addEventListener("transitionend", displayEditorSidebarContent);
        socket.emit("backend/user/config/editor/sidebar/visible", {
          user_uuid: userUuid,
          visible: true
        })
        // get the width of the first sidebar slide now it is not display: none; anymore
        editorSidebarSlideWidth = editorSidebar.querySelector(".content-editor-sidebar-slide").offsetWidth;
      } else {
        // sidebar is already open
        editorSidebarContent.dataset.visible = "false";
        socket.emit("backend/user/config/editor/sidebar/visible", {
          user_uuid: userUuid,
          visible: false
        })
        editorSidebarContent.addEventListener("transitionend", hideEditorSidebarContent);
      }
      function displayEditorSidebarContent() {
        editorSidebarContent.dataset.visible = "true";
        editorSidebar.removeEventListener("transitionend", displayEditorSidebarContent)
      }
      function hideEditorSidebarContent() {
        editorSidebar.dataset.visible = "false";
        editorSidebarContent.removeEventListener("transitionend", hideEditorSidebarContent)
      }
    })
  
    // ----------
    // jumping to different slides
    // ----------
    let editorSidebarButtonSectionCode = editorSidebar.querySelectorAll(".editor_sidebar-button-section-code");
    editorSidebarButtonSectionCode.forEach(function(item, index) {
      // when a slide marker is clicked
      item.addEventListener("click", function() {
        // set the scroll to the appropriate position
        editorSidebarContent.style.transform = "translateX(" + ((index + 1) * -100) + "%)";
      })
    })
    // ----------
    // jumping back to the root slide
    // ----------
    // allows multiple back buttons (e.g. on each slide besides the root slide)
    let editorSidebarSectionBack = editorSidebar.querySelectorAll(".form_section-editor-back");
    editorSidebarSectionBack.forEach(function(item) {
      item.addEventListener("click", function() {
        editorSidebarContent.style.transform = "translateX(0)"
      })
    })
}

// --------------------------------------------------
// shortcut
// submit forms with alt + s shortcut
// --------------------------------------------------
// get all forms of the document
let form = document.querySelectorAll('form[data-shortcut="true"]');
if (form) {
  // iterate over the forms
  form.forEach(function(formItem) {
    // attach an event listener for when a key is pressed
    // the event listener must be attached to the document so it works also when no input of the form is highlighted at the moment of the keypress
    document.addEventListener("keydown", function(event) {
      // evaluate if the key combinations were alt + s
      if (event.altKey && event.keyCode == 83) {
        // prevent the default behaviour which would be the file save dialog
        event.preventDefault();
        // get the matching submit button for the form
        // the button can either be a child of the form or linked by the "form" attribute
        let button = new Set([
          formItem.querySelector('button[type="submit"]'),
          document.querySelector('button[form="' + formItem.getAttribute("id") + '"]')
        ])
        // iterate over the matches (should only be one actual match)
        button.forEach(function(buttonItem) {
          // make sure that the empty array index is not processed
          if (buttonItem !== null) {
            // trigger a button click to fire the "submit" event listener
            buttonItem.click();
          }
        })
      }
    })
  })
}

// --------------------------------------------------
// shortcut
// open create overlay for resources
// --------------------------------------------------
let createButton = document.querySelectorAll('.button[data-action="create"]');
if (createButton) {
  document.addEventListener("keydown", function() {
    if (event.altKey && event.keyCode == 78) {
      createButton.forEach(function(item) {
        item.click()
      })
    }
  })
}

// --------------------------------------------------
// file import overlay
// --------------------------------------------------
// generic behavior of dropzones, independtend of file type
let fileDropzone = document.querySelectorAll('*[data-drop-resource="file"]');
if (fileDropzone) {
  // ----------
  // valid resize file formats
  // ----------
  // all valid file extensions for automatic resizing
  // data is requested from the server
  let imageResizeExtension = [];
  socket.emit("system/file/thumbnail", {
    type: "supported_extensions"
  });
  socket.on("system/file/thumbnail", function(data) {
    if (data.status == "success") {
      imageResizeExtension = data.data
    }
  })
  fileDropzone.forEach(function(fileDropzoneItem) {
    // get the file input element
    let importFile = fileDropzoneItem.querySelector('input[name="import_file"]');
    // open the system file select dialog when clicking on the dropzone
    fileDropzoneItem.addEventListener("click", function() {
      importFile.click();
    })
    fileDropzoneItem.addEventListener("dragover", function(event) {
      event.preventDefault();
    });
    // when drag hovers the dropzone
    fileDropzoneItem.addEventListener("dragenter", toggleDropIndicator);
    fileDropzoneItem.addEventListener("dragleave", toggleDropIndicator);
    function toggleDropIndicator() {
      fileDropzoneItem.classList.toggle("upload_file-dropzone-hover")
    }
    fileDropzoneItem.addEventListener("drop", function(event) {
      // prevent the default behaviour
      event.preventDefault();
      // write the dropped files into the input element
      importFile.files = event.dataTransfer.files;
      updateImportFile();
    });
    // catch file updates that where done via the file picker and not drag and drop
    importFile.addEventListener("change", function() {
      updateImportFile();
    });
    // generic function that updates the file preview
    function updateImportFile() {
      fileDropzoneItem.dataset.update = "true";
      let importFilePreview = fileDropzoneItem.querySelector(".import_file-preview");
      if (importFilePreview) {
        const reader = new FileReader();
        reader.addEventListener("loadend", function(event) {
          importFilePreview.src = reader.result;
          let importFileIcon = fileDropzoneItem.querySelector(".import_file-icon");
          importFileIcon.classList.add("transparent");
        }, false);
        reader.readAsDataURL(importFile.files[0]);
      }
    }
  })
  // import overlays
  let overlayImport = document.querySelectorAll('.overlay-file_upload');
  overlayImport.forEach(function(overlayImportItem, index) {
    let importForm = overlayImportItem.querySelector(".form-file_upload");
    let submitButton = overlayImportItem.querySelector('button[type="submit"]');
    // if the upload form allows for renaming files (e.g. uploads in the file browser), disable the input until a file was selected
    let nameInput;
    if (importForm.querySelector('input[name="name"]')) {
      nameInput = importForm.querySelector('input[name="name"]');
      nameInput.disabled = true;
    }
    // setup drag and drop file upload
    let importFileDropzone = overlayImportItem.querySelector('*[data-drop-resource="file"]');
    let importFile = importFileDropzone.querySelector('input[name="import_file"]');
    function toggleDropIndicatorInvalid() {
      importFileDropzone.classList.toggle("file-dropzone_invalid");
      window.clearTimeout(toggleDropIndicatorInvalid)
    }
    importFileDropzone.addEventListener("drop", function(event) {
      // handle different file types individually
      switch (importFileDropzone.dataset.dropResourceGroup) {
        case "file":
          // ----------
          // file type "file"
          // ----------
          let importFileName = this.querySelector(".import_file-name");
          // hide the initial call to action
          let importFileStatus = this.querySelector(".import_file-status");
          importFileStatus.classList.add("hidden");
          // get the name of the dropped file and display it as preview
          let fileName = importFile.files[0].name;
          importFileName.textContent = fileName;
          // if an input is present to edit the name of the file before upload, make it editable and fill it with the original file name
          if (nameInput !== null) {
            nameInput.disabled = false;
            nameInput.value = getActualFileName(fileName);
          }
          // if the dropped file is a resizeable image, display the option to do so
          if (imageResizeExtension.some(function(item) {
            return item == getFileExtension(fileName).toLocaleLowerCase();
          })) {
            let imageResize = overlayImportItem.querySelector(".image-resize");
            imageResize.dataset.visible = "true";
          }
          break;
        case "media":
          // ----------
          // file type "media"
          // ----------
          // validate that the file type is correct for the purpose
          if (validateImportFileFormat(event.dataTransfer.files[0], "media") == false) {
            importFileDropzone.classList.toggle("upload_file-dropzone-hover");
            // display an error indicator
            importFileDropzone.classList.toggle("file-dropzone_invalid");
            // remove the indicator automatically after one second
            window.setTimeout(toggleDropIndicatorInvalid, 1000);
            importFile.files = null;
            // exit the event listener function
            return;
          }
          submitButton.classList.remove("button_disabled");
          break;
      }
    });
  })
}

function getActualFileName(fileName) {
  // split the array at all appearences of a dot
  let fileNameWithoutExtension = fileName.split(".");
  // cut the extension from the file Name
  fileNameWithoutExtension.pop();
  return fileNameWithoutExtension.toString();
}

function getFileExtension(fileName) {
  // split the array at all appearences of a dot
  let fileNameWithoutExtension = fileName.split(".");
  // cut the extension from the file Name
  return "." + fileNameWithoutExtension.pop();
}

function validateImportFileFormat(file, fileType) {
  switch (fileType) {
    case "image":
      break;
    case "media":
      // all valid file extensions for the file type "media"
      let valid = [".jpg", ".jpeg", ".png", ".svg"];
      // check if the file to be validated matches on of the valid file types
      if (valid.includes(getFileExtension(file.name).toLowerCase())) {
        return true
      } else {
       return false
      }
      break;
  }
}

// generic function for submitting a form and its containing files to the server
// {uploadForm} is an element which contains  file input, a progress bar, etc.
function uploadFile(uploadForm, displayData) {
  return new Promise(async function(resolve, reject) {
    // get the data of the uploaded file
    let uploadFile = uploadForm.querySelector('input[name="import_file"]').files;
    // split the uploaded data into chunks that are sent individually to the server
    // allows tracking of the upload progress
    let chunk = await chunkArray(uploadFile[0], 100);
    switch (uploadForm.dataset.fileResourceGroup) {
      case "file":
        // ----------
        // file type "file"
        // ----------
        // get the relevant data for a file upload of type "file"
        let path = uploadForm.querySelector('input[name="path"]').value;
        let nameFile = uploadForm.querySelector('input[name="name"]').value;
        // start emitting the first chunk
        uploadFileChunk(chunk[0], uploadFile, path, nameFile);
        socket.on("backend/file/upload/progress", function(data) {
          updateProgressBar(data);
          if (data.progress < 100) {
            uploadFileChunk(chunk[data.progress], uploadFile, path, nameFile);
          } else {
            // the last emit to the server triggering the actual writing of the file
            uploadFileChunk(null, uploadFile, path, nameFile);
            socket.off("backend/file/upload/progress")
          }
        })
        break;
      case "media":
        // ----------
        // file type "media"
        // ----------
        // get the relevant data for a file upload of type "media"
        let resourceGroup = uploadForm.dataset.resourceGroup;
        let resourceUuid;
        if (uploadForm.dataset.resourceUuid) {
          resourceUuid = uploadForm.dataset.resourceUuid;
        } else if (uploadForm.dataset.uuid) {
          resourceUuid = uploadForm.dataset.uuid
        };
        let mediaResourceGroup = uploadForm.dataset.mediaResourceGroup;
        // check if the file should be resized
        let resize = false;
        if (uploadForm.querySelector('.toggle[data-resource="image"][data-attribute="resize"]') && uploadForm.querySelector('.toggle[data-resource="image"][data-attribute="resize"]').dataset.active == "true") {
          resize = true;
        }
        // check if a custom name was provided, e.g. for media of type "custom"
        let nameMedia;
        let nameCustom = uploadForm.querySelector('input[type="text"][name="name"]');
        if (nameCustom) {
          nameMedia = nameCustom.value
        } else {
          nameMedia = getActualFileName(uploadFile[0].name)
        }
        // start emitting the first chunk
        uploadMediaChunk(chunk[0], uploadFile, resourceGroup, resourceUuid, mediaResourceGroup, nameMedia, resize);
        socket.on("backend/file/upload/progress", function(data) {
          updateProgressBar(data);
          if (data.progress < 100) {
            uploadMediaChunk(chunk[data.progress], uploadFile, resourceGroup, resourceUuid, mediaResourceGroup, nameMedia, resize)
          } else {
            // the last emit to the server triggering the actual writing of the file
            uploadMediaChunk(null, uploadFile, resourceGroup, resourceUuid, mediaResourceGroup, nameMedia, resize);
            socket.off("backend/file/upload/progress");
            resolve();
          }
        })
        break;
      case "theme":
        // ----------
        // file type "media"
        // ----------
        uploadThemeChunk(chunk[0], uploadFile);
        socket.on("backend/file/upload/progress", function(data) {
          updateProgressBar(data);
          if (data.progress < 100) {
            uploadThemeChunk(chunk[data.progress], uploadFile)
          } else {
            // the last emit to the server triggering the actual writing of the file
            uploadThemeChunk(null, uploadFile);
            socket.off("backend/file/upload/progress");
            resolve();
          }
        })
        break;
    }
    function updateProgressBar(data) {
      // information about the upload progress from the server
      let uploadProgressBar;
      let uploadProgressPercentage;
      let uploadProgressSizeCurrent;
      let uploadProgressSizeSeparator;
      let uploadProgressSizeTotal;
      if (typeof displayData == "object" && displayData.progress.overlay == true) {
        displayOverlay(overlayProgress);
        // information about the upload progress from the server
        uploadProgressBar = overlayProgress.querySelector(".upload_progress-bar");
        uploadProgressPercentage = overlayProgress.querySelector(".upload_progress-percentage");
        uploadProgressSizeCurrent = overlayProgress.querySelector(".upload_progress-size-current");
        uploadProgressSizeSeparator = overlayProgress.querySelector(".upload_progress-size-separator");
        uploadProgressSizeTotal = overlayProgress.querySelector(".upload_progress-size-total");
      } else {
        // information about the upload progress from the server
        uploadProgressBar = uploadForm.querySelector(".upload_progress-bar");
        uploadProgressPercentage = uploadForm.querySelector(".upload_progress-percentage");
        uploadProgressSizeCurrent = uploadForm.querySelector(".upload_progress-size-current");
        uploadProgressSizeSeparator = uploadForm.querySelector(".upload_progress-size-separator");
        uploadProgressSizeTotal = uploadForm.querySelector(".upload_progress-size-total");
      }
      // print the total file size of the file to upload
      uploadProgressSizeTotal.textContent = convertFileSize(uploadFile[0].size);
      // update the progress bar
      uploadProgressBar.style.width = data.progress + "%";
      uploadProgressPercentage.textContent = data.progress + "%";
      uploadProgressSizeSeparator.classList.remove("transparent");
      uploadProgressSizeCurrent.textContent = convertFileSize(uploadFile[0].size / 100 * data.progress)
    }
  })
}

let formFileUpload = document.querySelectorAll(".form-file_upload");
formFileUpload.forEach(function(formFileUploadItem) {
  formFileUploadItem.addEventListener("submit", async function() {
    // prevent the default behavior which is reloading the site
    event.preventDefault();
    await uploadFile(formFileUploadItem);
  })
})
// generic function for uploading chunks (1/100) to the server to await feedback on the upload progress
function uploadFileChunk(chunkItem, uploadFile, path, name) {
  socket.emit("backend/file/upload", {
    // nth chunk
    buffer: chunkItem,
    // indicates the server that the data is sent in chunks
    chunk: true,
    kind: "file",
    user_uuid: userUuid,
    name: name,
    extension: getFileExtension(uploadFile[0].name),
    type: "file",
    path: path
  })
};
function uploadMediaChunk(chunkItem, uploadFile, resourceGroup, resourceUuid, mediaResourceGroup, name, resize) {
  switch (mediaResourceGroup) {
    case "custom":
      socket.emit("backend/file/upload", {
        // nth chunk
        buffer: chunkItem,
        // indicates the server that the data is sent in chunks
        chunk: true,
        kind: "media",
        user_uuid: userUuid,
        media_resource_group: mediaResourceGroup,
        resource_group: resourceGroup,
        resource_uuid: resourceUuid,
        // file name needs to be submitted
        name: name,
        extension: getFileExtension(uploadFile[0].name),
        type: "file",
        resize: resize
      })
      break;
    default:
      socket.emit("backend/file/upload", {
        // nth chunk
        buffer: chunkItem,
        // indicates the server that the data is sent in chunks
        chunk: true,
        kind: "media",
        user_uuid: userUuid,
        media_resource_group: mediaResourceGroup,
        resource_group: resourceGroup,
        resource_uuid: resourceUuid,
        extension: getFileExtension(uploadFile[0].name),
        type: "file"
      })
      break;
  }
  console.log({
    // nth chunk
    buffer: chunkItem,
    // indicates the server that the data is sent in chunks
    chunk: true,
    kind: "media",
    user_uuid: userUuid,
    media_resource_group: mediaResourceGroup,
    resource_group: resourceGroup,
    resource_uuid: resourceUuid,
    extension: getFileExtension(uploadFile[0].name),
    type: "file"
  })
};
function uploadThemeChunk(chunkItem, uploadFile) {
  socket.emit("backend/file/upload", {
    // nth chunk
    buffer: chunkItem,
    // indicates the server that the data is sent in chunks
    chunk: true,
    kind: "theme",
    user_uuid: userUuid,
    name: getActualFileName(uploadFile[0].name),
    extension: getFileExtension(uploadFile[0].name),
    type: "file"
  })
}

// generic function that splits a buffer array into a defined number of pieces
// usefull for progress calculation of uploads
function chunkArray(fileBuffer, steps) {
  return new Promise(function(resolve, reject) {
    let chunkSize = fileBuffer.size / steps;
    const reader = new FileReader();
    reader.readAsArrayBuffer(fileBuffer);
    reader.addEventListener("loadend", function(event) {
      let fileByteArray = [];
      if (event.target.readyState === FileReader.DONE) {
        let arrayBuffer = event.target.result;
        let array = new Uint8Array(arrayBuffer)
        for (const a of array) {
          fileByteArray.push(a)
        }
        let tmpArray = [];
        for (let index = 0; index < fileByteArray.length; index += chunkSize) {
          let chunk = fileByteArray.slice(index, index + chunkSize);
          tmpArray.push(chunk)
        };
        resolve(tmpArray);
      }
    })
  })
}

function convertFileSize(byteSize) {
  let megaByte = byteSize / (1024 * 1024);
  // default
  let fileSizeConverted = megaByte;
  let unit = "mb";
  if (megaByte > 1024) {
    fileSizeConverted = megaByte / 1024;
    unit = "gb";
  } else if (megaByte < 1 ) {
    fileSizeConverted = megaByte * 1024;
    unit = "kb";
  }
  return fileSizeConverted.toFixed(2) + " " + unit;
}

// --------------------------------------------------
// avatar upload overlay
// --------------------------------------------------
let avatarUploadToggle = document.querySelectorAll('.avatar[data-update="true"]');
let avatarUploadOverlay = document.querySelector('.overlay-file_upload[data-media-resource-group="avatar"]');
avatarUploadToggle.forEach(function(avatarItem) {
  avatarItem.addEventListener("click", function() {
    let formFileUpload = avatarUploadOverlay.querySelector(".form-file_upload");
    // transfer the data from the avatar overlay toggle to the avatar overlay
    formFileUpload.dataset.resourceUuid = avatarItem.dataset.uuid;
    formFileUpload.dataset.resourceGroup = avatarItem.dataset.resourceGroup;
    // display the overlay
    displayOverlay(avatarUploadOverlay);
  })
})

socket.on("backend/file/process/progress", function(data) {
  let processOverlay = document.querySelector(".overlay-process");
  let siteOverlay = document.querySelector("#site-overlay");
  switch (data.status) {
    case "pending":
      toggleAllOtherOverlays(processOverlay);
      processOverlay.classList.toggle("hidden");
      break;
    case "success":
      toggleAllOtherOverlays(processOverlay);
      processOverlay.classList.toggle("hidden");
      break;
  }
})
try {
  let editorEmail = document.querySelectorAll(".editor-email");
  editorEmail.forEach(function(editorEmailItem) {
    let editorEmailHeaderVersion = editorEmailItem.querySelectorAll(".editor-email-header_version");
    editorEmailHeaderVersion.forEach(function(editorEmailHeaderVersionItem, editorEmailHeaderVersionIndex) {
      editorEmailHeaderVersionItem.addEventListener("click", function() {
        editorEmailHeaderVersion.forEach(function(item) {
          if (item == editorEmailHeaderVersionItem) {
            item.dataset.active = "true"
          } else {
            item.dataset.active = "false"
          }
        })
        let editorEmailContent = editorEmailItem.querySelector(".editor-email_content");
        editorEmailContent.scrollLeft = editorEmailContent.offsetWidth * editorEmailHeaderVersionIndex;
      })
    })
  })
} catch(error) {
  console.log(error)
}

// --------------------------------------------------
// list export
// --------------------------------------------------
try {
  let exportToggle = document.querySelectorAll(".export_toggle");
  let overlayExport = document.querySelectorAll(".overlay-export");
  overlayExport.forEach(function(overlayExportItem, index) {
    let exportForm = overlayExportItem.querySelector(".form-export");
    // display the overlay when the icon was clicked
    exportToggle[index].addEventListener("click", function() {
      displayOverlay(overlayExportItem);
      let selectOptionContainer = exportForm.querySelectorAll(".select_option-container");
      selectOptionContainer.forEach(function(selectOptionContainerItem) {
        setSelectOptionContainerHeight(selectOptionContainerItem);
      })
    });
  })
} catch(error) {
  console.log(error)
}

// --------------------------------------------------
// list import
// --------------------------------------------------
try {
  let importToggle = document.querySelectorAll(".import_toggle");
  let importOverlay = document.querySelectorAll('.overlay-file_upload[data-action="import"]');
  importOverlay.forEach(function(importOverlayItem, index) {
    // display the overlay when the icon was clicked
    importToggle[index].addEventListener("click", function() {
      displayOverlay(importOverlayItem);
    });
  })
} catch(error) {
  console.log(error)
}

// --------------------------------------------------
// list select
// --------------------------------------------------
try {
  // get all lists in the current document
  let list = document.querySelectorAll(".list");
  // iterate over all lists
  list.forEach(function(item) {
    // check if the current list is marked to have selectable rows
    if (item.dataset.listSelect == "true") {
      // get all rows beside the list header row
      let row = item.querySelectorAll(".list-row");
      // set them to not selected as default
      row.forEach(function(rowItem) {
        rowItem.dataset.select = "false";
      })
    }
  });
  // placed outside the list.forEach() loop since the icons can also be placed in the header bar
  // get the toggle that enables the selection of rows
  let listSelectToggle = document.querySelector(".list-select_toggle");
  // get the select toggles of each individual row
  let listRowSelect = document.querySelectorAll(".list-row-select");
  // check if a select toggle is present before hiding the individual row selects; allows list with all select toggles visible on site load
  if (listSelectToggle) {
    // iterate over the row select toggles
    listRowSelect.forEach(function(listRowSelectItem) {
      // set the default visibility which is hidden
      listRowSelectItem.classList.add("transparent");
      listRowSelectItem.classList.add("list-row-select_hidden");
      listRowSelectItem.dataset.visible = "false";
      // add the event listener for the selection of a row
      listRowSelectItem.addEventListener("click", function() {
        // the row element needs to be the direct parent of the toggle
        if (this.parentNode.dataset.select == "false") {
          this.parentNode.dataset.select = "true"
        } else {
          this.parentNode.dataset.select = "false"
        }
      })
    });
    // show the individual row select toggles after the selecting mode is entered
    listSelectToggle.addEventListener("click", function() {
      // show the row select toggles
      listRowSelect.forEach(function(listRowSelectItem) {
        if (listRowSelectItem.dataset.visible == "false") {
          listRowSelectItem.classList.toggle("list-row-select_hidden");
          listRowSelectItem.addEventListener("transitionend", showListRowSelect)
        } else {
          listRowSelectItem.classList.toggle("transparent");
          listRowSelectItem.addEventListener("transitionend", hideListRowSelect)
        }
      })
    })
  }
  // function for showing the row select toggles
  // must not be anonymous so the event listener can be removed again to avoid unwanted fireing
  function showListRowSelect() {
    this.classList.toggle("transparent");
    this.dataset.visible = "true";
    this.removeEventListener("transitionend", showListRowSelect)
  }
  // function for hiding the row select toggles
  function hideListRowSelect() {
    this.classList.toggle("list-row-select_hidden");
    this.dataset.visible = "false";
    this.removeEventListener("transitionend", hideListRowSelect)
  }
  // ----------
  // keyboard shortcuts
  // ----------
  document.addEventListener("keydown", function(event) {
    // select all items of the list
    if (event.altKey && event.keyCode == 65) {
      event.preventDefault();
      listSelectToggle.click();
      let row = document.querySelectorAll(".list-row");
      row.forEach(function(rowItem) {
        if (rowItem.dataset.select == "false" && rowItem.dataset.status !== "remove") {
          rowItem.dataset.select = "true";
        } else {
          rowItem.dataset.select = "false";
        }
      })
    }
  })
} catch(error) {
  console.log(error)
}

// --------------------------------------------------
// expand element
// --------------------------------------------------
let expand = document.querySelectorAll(".expand");
expand.forEach(function(expandItem) {
  addExpandEventListener(expandItem)
})
function addExpandEventListener(expandItem) {
  let expandToggle = expandItem.querySelector(".expand-header_toggle");
  let expandBody = expandItem.querySelector(".expand-body");
  expandToggle.addEventListener("click", function() {
    if (expandItem.dataset.expand == "false") {
      expandItem.dataset.expand = "true";
      expandBody.dataset.visible = "true";
      expandBody.addEventListener("transitionend", displayExpandBody)
    } else {
      expandBody.classList.toggle("transparent");
      expandBody.addEventListener("transitionend", hideExpandBody)

    }
  })
  function hideExpandBody() {
    expandBody.dataset.visible = "false";
    expandItem.dataset.expand = "false";
    expandBody.removeEventListener("transitionend", hideExpandBody)
  }
  function displayExpandBody() {
    expandBody.classList.toggle("transparent");
    expandBody.removeEventListener("transitionend", displayExpandBody)
  }
}

// --------------------------------------------------
// generic function for copying a string to the clipboard
// --------------------------------------------------
function writeToClipboard(string) {
  // write the url to the systems clipboard
  navigator.clipboard.writeText(string).then(function() {
    // successfully writen to the clipboard
    showStatusOverlay(clipboardOverlay);
  }, function() {
    // permission to the clipboard was denied
    console.log("permission to clipboard denied")
  })
}

// --------------------------------------------------
// conversation elements
// --------------------------------------------------
let conversation = document.querySelectorAll(".conversation");
if (conversation) {
  conversation.forEach(function(item) {
    item.scrollTop = item.scrollHeight
  })
}

// --------------------------------------------------
// socket response handling
// --------------------------------------------------
socket.on("backend/file/upload", function(data) {
  socketStatusOverlay(data);
})

let contentForm = document.querySelectorAll(".content-form");
contentForm.forEach(function(contentFormItem) {
  let contentFormContent = contentFormItem.querySelector("main");
  let contentFormSlideToggle = contentFormItem.querySelectorAll("nav .slide-toggle");
  let indicator = contentFormItem.querySelector("nav .indicator");
  contentFormSlideToggle.forEach(function(item, index) {
    if (index !== 0) {
      item.dataset.active = "false";
    } else {
      item.dataset.active = "true"
      setIndicatorWidth(item)
    }
    item.addEventListener("click", function() {
      contentFormSlideToggle.forEach(function(toggleItem) {
        if (toggleItem !== item) {
          toggleItem.dataset.active = "false"
        } else {
          toggleItem.dataset.active = "true"
        }
      })
      contentFormContent.style.transform = `translateX(-${100 * index}%)`;
      setIndicatorWidth(item)
      positionIndicator(item)
    })
  })
  function setIndicatorWidth(slideToggleItem) {
    indicator.style.width = `${slideToggleItem.clientWidth}px`
  }
  function positionIndicator(slideToggleItem) {
    indicator.style.left = `${slideToggleItem.offsetLeft}px`
  }
})

let overlayFileUpload = document.querySelector('.overlay-file_upload[data-file-kind="media"]');
let fileUploadToggle = document.querySelector('.icon-toggle[data-action="upload"]');
if (overlayFileUpload && fileUploadToggle) {
  fileUploadToggle.addEventListener("click", function() {
    displayOverlay(overlayFileUpload);
  })
}

const colorPickerHex = document.querySelectorAll('.color-picker[data-type="hex"]');
if (colorPickerHex) {
  colorPickerHex.forEach(function(colorPickerHexItem) {
    const input = colorPickerHexItem.querySelector('input[type="text"]');
    updateColorPickerPreview(colorPickerHexItem, input.value)
    input.addEventListener("input", function() {
      updateColorPickerPreview(colorPickerHexItem, input.value)
    })
  })
}
function updateColorPickerPreview(colorPickerItem, colorValue) {
  colorValue = colorValue.toUpperCase();
  const preview = colorPickerItem.querySelector(".preview");
  const value = colorValue.replace("#", "");
  colorPickerItem.querySelector('input[type="text"]').value = value;
  const hex = value !== "" ? `#${value}`.toUpperCase() : value.toUpperCase();
  colorPickerItem.dataset.value = hex;
  preview.style.backgroundColor = hex;
}


const searchOverlay = document.querySelector("#search-overlay");
const searchToggle = document.querySelector("#search-toggle");
// --------------------------------------------------
// keyboard shortcuts
// --------------------------------------------------
document.addEventListener("keydown", function(event) {
  if ((event.metaKey || event.ctrlKey) && event.keyCode == 70) {
    // prevent the default behaviour which would be the file save dialog
    event.preventDefault();
    searchToggle.click();
  }
})

// --------------------------------------------------
// main search overlay
// --------------------------------------------------
let searchIndex = null;
if (searchOverlay) {
  const searchInput = searchOverlay.querySelector('input[type="text"]');
  searchToggle.addEventListener("click", function() {
    socket.emit("search/index");
    socket.on("search/index", function(response) {
      if (response.status == "success") {
        searchIndex = response.data;
        displayOverlay(searchOverlay);
      }
    })
  })

  // ----------
  // key up/down toggle through seach results
  // ----------
  // start value
  let markCounter = 0;
  searchInput.addEventListener("keydown", function(event) {
    const searchResultItem = searchOverlay.querySelectorAll(".search-result-item");
    if (searchResultItem && searchInput.value !== "") {
      searchResultItem.forEach(function(item) {
        delete item.dataset.select
      })
      // arrow down key
      if (event.keyCode == 40 && searchResultItem[markCounter]) {
        markCounter++;
      }
      // arrow up key
      if (event.keyCode == 38 && searchResultItem[markCounter - 1]) {
        markCounter--;
      }
      // mark the correct search result item as selected
      if (markCounter > 0) {
        searchResultItem[markCounter - 1].dataset.select = "true";
      }
      // enter key
      if (event.keyCode == 13) {
        // get the currently active search result
        const searchResultItemSelect = searchOverlay.querySelector('.search-result-item[data-select="true"]');
        // if a search result is selected, click it
        if (searchResultItemSelect) {
          searchResultItemSelect.click()
        }
      }
    }
  })

  searchInput.addEventListener("input", function(event) {
    try {
      const searchResult = document.querySelector("#search-result");
      const searchResultLength = document.querySelector("#search-result-length span");
      // reset the search results on every query input
      searchResult.innerHTML = null;
      searchResultLength.innerHTML = 0;
      const query = searchInput.value;
      // do not allow empty search queries (spaces, too)
      if (query == "") {
        throw "empty search query"
      }
      // initialize the object that will hold all searchable resources and their items
      let resources = {};
      // only make properties searchable that are an array of objects
      // let target = "member";
      // if ("advisor" in searchIndex) {
      //   target = "advisor"
      // }
      // for (let key in searchIndex[target]) {
      //   if (Array.isArray(searchIndex[target][key])) {
      //     resources[key] = searchIndex[target][key]
      //   }
      // }
      
      // ----------
      // filtering
      // ----------
      // initialize the object that will hold all results ordered by their resources
      let result = {};
      for (let parentKey in searchIndex) {
        // initialize the array in the results object
        // may be empty after the filtering if not matches where found
        result[parentKey] = [];
        // initialize the array that will hold all properties that will be filtered for
        let targetProperty = [];
        switch (parentKey) {
          case "advisor":
            targetProperty.push("first_name", "last_name", "email", "position")
            break;
          case "article":
            targetProperty.push("name", "reference_number")
            break;
          case "article_group":
            targetProperty.push("name")
            break;
          case "api":
            targetProperty.push("name", "description")
            break;
          case "business":
            targetProperty.push("name", "reference_number")
            break;
          case "email":
            targetProperty.push("subject", "html", "status")
            break;
          case "file":
            targetProperty.push("name", "display_name", "description")
            break;
          case "inquiry":
            targetProperty.push("title")
            break;
          case "member":
            targetProperty.push("first_name", "last_name", "email")
            break;
          case "page":
            targetProperty.push("url", "title", "html")
            break;
          case "post":
            targetProperty.push("url", "title", "html")
            break;
          case "user":
            targetProperty.push("first_name", "last_name", "email")
            break;
        }
        // iterate over the filterable properties to check for matches
        targetProperty.forEach(function(propertyItem) {
          // iterate over all searchable resources
          searchIndex[parentKey].forEach(function(resourceItem) {
            // check if the desired property is a searchable string and check if the query matches
            if (typeof resourceItem[propertyItem] == "string" && resourceItem[propertyItem].toLowerCase().includes(query.toLowerCase())) {
              // if a match was found the respective item appended to the result object
              result[parentKey].push(resourceItem)
            }
          })
        })
      }
      // ----------
      // compiling the html for the results list
      // ----------
      let html = "";
      let resultLength = 0;
      // iterate over the resources in the result object
      for (let key in result) {
          // check if any match was found for the resource
          if (result[key].length > 0) {
            // remove all duplicates that may have been created since multiple target properties where matched
            result[key] = [...new Set(result[key])];
            // add the length of the results to the total length count
            resultLength += result[key].length
            let htmlResult = "";
            // iterate over the matches found for the resource
            result[key].forEach(function(item) {
              let htmlSearchResultItem;
              let urlSearchResultItem;
              // display different properties depending on the processed resource
              switch (key) {
                case "advisor":
                  htmlSearchResultItem = `
                    <div>${item.first_name} ${item.last_name}</div>
                    <div>${item.email}</div>
                  `
                  urlSearchResultItem = `/backend/advisor/${item.uuid}/edit`
                  break;
                case "article":
                  htmlSearchResultItem = `
                    <div>${item.name}</div>
                    <div>${item.reference_number ? item.reference_number : ""}</div>
                  `
                  urlSearchResultItem = `/backend/article/${item.uuid}/edit`
                  break;
                case "article_group":
                  htmlSearchResultItem = `
                    <div>${item.name}</div>
                  `
                  urlSearchResultItem = `/barticle`
                  break;
                case "api":
                  htmlSearchResultItem = `
                    <div>${item.name}</div>
                  `
                  urlSearchResultItem = `/backend/api/${item.uuid}/edit`
                  break;
                case "business":
                  htmlSearchResultItem = `
                    <div>${item.name}</div>
                    <div>${item.reference_number}</div>
                  `
                  urlSearchResultItem = `/backend/business/${item.uuid}/edit`
                  break;
                case "email":
                  htmlSearchResultItem = `
                    <div>${item.subject}</div>
                    <div>${item.status !== "" || item.status !== null ? item.status : ""}</div>
                  `
                  urlSearchResultItem = `/backend/emal/${item.uuid}/edit`
                case "file":
                  htmlSearchResultItem = `
                    <div>${item.name}${item.extension ? '<span class="file-extension">' + item.extension + '</span>' : ""}</div>
                    <div>${item.path}</div>
                  `
                  urlSearchResultItem = `/backend/file?path=${item.path}`
                  break;
                case "inquiry":
                  htmlSearchResultItem = `
                    <div>${item.title}</div>
                    <div>${item.status}</div>
                  `
                  urlSearchResultItem = `/backend/inquiry/${item.uuid}/edit`
                  break;
                case "member":
                  htmlSearchResultItem = `
                    <div>${item.first_name} ${item.last_name}</div>
                    <div>${item.email}</div>
                  `
                  urlSearchResultItem = `/backend/member/${item.uuid}/edit`
                  break;                 
                case "page":
                  htmlSearchResultItem = `
                    <div>${item.title}</div>
                    <div>${item.url}</div>
                  `
                  urlSearchResultItem = `/backend/page/${item.uuid}/edit`
                  break;
                case "post":
                  htmlSearchResultItem = `
                    <div>${item.title}</div>
                    <div>/post/${item.slug}</div>
                  `
                  urlSearchResultItem = `/backend/post/${item.uuid}/edit`
                  break;
                case "user":
                  htmlSearchResultItem = `
                    <div>${item.first_name} ${item.last_name}</div>
                    <div>${item.email}</div>
                  `
                  urlSearchResultItem = `/backend/user/${item.uuid}/edit`
                  break;
              }
              if (typeof htmlSearchResultItem !== "undefined") {
                htmlResult += `<a href="${urlSearchResultItem}" class="search-result-item">${htmlSearchResultItem}</a>`
              }
            });
            // after all resources where processed, compile the final html
            html += `
              <div class="search-resource-result" data-resource="${key}">
                <h2>${key}</h2>
                ${htmlResult}
              </div>
            `
          }
      }
      // ----------
      // rendering the html
      // ----------
      searchResult.innerHTML = html;
      searchResultLength.textContent = resultLength;
    } catch(error) {
      console.log(error)
    }
  })
}