import type { EditorCard, EditorContent, MermaidCDNURL } from "@src/types/index.js";

const { socket } = window;

const indentSpaces = 4;

const scriptURL = new URL(import.meta.url);
const editorIdentifier = scriptURL.searchParams.get("identifier");
const editorName = scriptURL.searchParams.get("name");
if (!editorIdentifier) {
    throw "no editor identifier provided"
}
if (!editorName) {
    throw "no editor name provided"
}

const editor = document.querySelector<HTMLDivElement>(`#${editorIdentifier}`);
if (!editor) {
    throw `can not find editor with identifier ${editorIdentifier}`
}
const editorInput = editor.querySelector(".input");
if (!editorInput) {
    throw "can not find editor input container"
}

let cardSelectVisible: boolean = false;

const cardSelect = await buildCardSelect();
setCardSelectVisibility(false);
buildData();

editorInput.addEventListener("input", (event) => {
    if (!shouldOpenCardSelect(event as InputEvent)) {
        setCardSelectVisibility(false)
        buildData();
        return
    }
    setCardSelectVisibility(true);
});

editorInput.addEventListener("keydown", (e) => {
    const event = e as KeyboardEvent;
    if (event.key !== "Escape") return
    setCardSelectVisibility(false);
})

initializeExistingCards();

/**
 * 
 */
function initializeExistingCards() {
    if (!editor) return
    const cards = editor.querySelectorAll<HTMLDivElement>(".input .editor-card");
    for (const item of cards) {
        setupEditableEditorCard(item);
        initializeEditorCard(item);
        addMinimizeListener(item);
        setMinimizeStatus(item, false);
    }
    updateDeleteButtons();
}

function addMinimizeListener(editorCardElement: HTMLDivElement) {
    const buttonMinimize = editorCardElement.closest(".editor-card-container")?.querySelector<HTMLButtonElement>("button[data-action=minimize]");
    const buttonMaximize = editorCardElement.closest(".editor-card-container")?.querySelector<HTMLButtonElement>("button[data-action=maximize]");
    if (!buttonMinimize) throw "minimize button not found"
    if (!buttonMaximize) throw "maxmize button not found"
    buttonMinimize.addEventListener("click", () => setMinimizeStatus(editorCardElement, true))
    buttonMaximize.addEventListener("click", () => setMinimizeStatus(editorCardElement, false))
}

/**
 * 
 */
function setMinimizeStatus(editorCardElement: HTMLDivElement, minimize: boolean) {
    const buttonMinimize = editorCardElement.closest(".editor-card-container")?.querySelector<HTMLButtonElement>("button[data-action=minimize]");
    const buttonMaximize = editorCardElement.closest(".editor-card-container")?.querySelector<HTMLButtonElement>("button[data-action=maximize]");
    if (!buttonMinimize) throw "minimize button not found"
    if (!buttonMaximize) throw "maxmize button not found"

    if (minimize) {
        buttonMinimize.classList.add("hidden");
        buttonMaximize.classList.remove("hidden");
        editorCardElement.classList.add("minimized");
    } else {
        buttonMinimize.classList.remove("hidden");
        buttonMaximize.classList.add("hidden");
        editorCardElement.classList.remove("minimized");
    }
}

let elementToAddCardTo: { element: HTMLDivElement, position: "before" | "after" } | null = null;

/**
 * 
 */
function initializeEditorCard(editorCardElement: HTMLDivElement) {
    const editorCardContainer = editorCardElement.closest<HTMLDivElement>(".editor-card-container");
    if (!editorCardContainer) throw "card container not found"

    switch (editorCardElement.getAttribute("data-type") as EditorCard["type"]) {
        case "html":
        case "css":
        case "js":
        case "markdown":
        case "mermaid":
            const content = editorCardElement.querySelector<HTMLDivElement>(".content");
            if (!content) return
            const data = editorCardElement.querySelector<HTMLInputElement>("input[name=data-card]");
            if (!data) return
            content.textContent = data.value

            // trigger syntax highlighting
            const event = new Event("input", {
                cancelable: true
            });
            content.dispatchEvent(event)

            const buttonToggleLineNumbers = editorCardContainer.querySelector<HTMLButtonElement>("button[data-action=toggle-line-numbers]");
            if (buttonToggleLineNumbers) {
                buttonToggleLineNumbers.addEventListener("click", () => setLineNumbersVisibility(editorCardElement))
            }
            break;
        case "separator":
            break;
    }


    addMinimizeListener(editorCardElement);
    setMinimizeStatus(editorCardElement, false);

    const buttonDelete = editorCardContainer.querySelector<HTMLButtonElement>(".actions button[data-action=delete-card]");
    if (!buttonDelete) throw "delete button not found"
    buttonDelete.addEventListener("click", () => deleteEditorCard(editorCardElement));

    const buttonsAddCard = editorCardContainer.querySelectorAll<HTMLButtonElement>(".actions button[data-action=add-card]");
    for (const button of buttonsAddCard) {
        const position = button.getAttribute("data-option") as ("before" | "after");
        button.addEventListener("click", () => {
            const { bottom, left } = button.getBoundingClientRect()
            setCardSelectPosition(bottom, left);
            setCardSelectVisibility();
            elementToAddCardTo = {
                element: editorCardElement,
                position
            };
        })

    }
}

function setCardSelectPosition(top: number, left: number) {
    cardSelect.style.setProperty("top", `${top}px`)
    cardSelect.style.setProperty("left", `${left}px`)
}

/**
 * 
 */
function shouldOpenCardSelect(event: InputEvent): boolean {
    if (event.data !== "/") return false
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return false
    const node = selection.focusNode;
    const offset = selection.focusOffset;

    // Text vom Start des aktuellen HTML-Nodes bis zum Cursor prüfen
    const textBeforeCursor = node?.textContent?.substring(0, offset);
    event.preventDefault();
    if (textBeforeCursor !== "/") return false
    // --- NEU: Slash löschen ---
    if (node) {
        const range = selection.getRangeAt(0);
        // Bereich auswählen: Ein Zeichen vor dem Cursor (offset - 1) bis zum Cursor (offset)
        range.setStart(node, offset - 1);
        range.setEnd(node, offset);
        // Ausgewählten Bereich (den Slash) löschen
        range.deleteContents();
    }
    return true
}

/**
 * 
 */
function setCardSelectVisibility(visible?: boolean) {
    if (visible === undefined) {
        visible = cardSelectVisible === false;
    }
    if (visible) {
        cardSelect.classList.remove("hidden")
        cardSelectVisible = true;
    } else {
        cardSelect.classList.add("hidden");
        cardSelectVisible = false;
    }
}

/**
 * 
 */
async function buildCardSelect(): Promise<HTMLDivElement> {
    if (!editor) {
        throw "editor not found"
    }
    const cards = await getCards();
    const cardsByType: Record<string, EditorCard[]> = {};
    for (const item of cards) {
        if (!(item.kind in cardsByType)) {
            cardsByType[item.kind] = [];
        }
        cardsByType[item.kind]?.push(item)
    }

    const container = document.createElement("div");
    container.classList.add("editor-card-select");

    for (const key in cardsByType) {
        const section = document.createElement("section");
        container.appendChild(section);
        const sectionTitle = document.createElement("div");
        sectionTitle.classList.add("title");
        section.appendChild(sectionTitle);
        section.appendChild(sectionTitle);
        sectionTitle.textContent = key;
        const ul = document.createElement("ul");
        section.appendChild(ul);
        for (const card of cardsByType[key]!) {
            const li = document.createElement("li");
            ul.appendChild(li);
            li.textContent = card.title;
            li.setAttribute("data-card-type", card.type);
            li.addEventListener("click", () => addEditorCard(card.type))
        }
    }

    editor.appendChild(container);
    return container
}

/**
 * 
 */
function addEditorCard(type: EditorCard["type"]) {
    if (!editor) throw "editor not found"
    if (!editorInput) throw "editor input not found"
    const cardElementTemplate = editor.querySelector<HTMLTemplateElement>(`.editor-card-template[data-type="${type}"]`)
    if (!cardElementTemplate) {
        console.log(`template for ${type} not found`)
        return
    }
    const clone = document.importNode(cardElementTemplate.content, true);
    const editorCard = clone.querySelector<HTMLDivElement>(".editor-card");
    if (!editorCard) return
    initializeEditorCard(editorCard);
    setupEditableEditorCard(editorCard);
    if (elementToAddCardTo) {
        elementToAddCardTo.element.closest(".editor-card-container")?.[elementToAddCardTo.position](clone)
    } else {
        editorInput.appendChild(clone);
    }
    setCardSelectVisibility(false);
    updateDeleteButtons();
    buildData();
}

/**
 * 
 */
function deleteEditorCard(editorCardElement: HTMLDivElement) {
    const editorCardContainer = editorCardElement.closest<HTMLDivElement>(".editor-card-container");
    if (!editorCardContainer) throw "editor card container not found"
    // do not allow deleting the last element
    if (editor!.querySelectorAll(".input .editor-card").length === 1) {
        return
    }
    editorCardContainer.remove();
    updateDeleteButtons();
    buildData();
}

/**
 * 
 */
function updateDeleteButtons() {
    const cards = editor!.querySelectorAll<HTMLDivElement>(".editor-card");
    const deleteAllowed = cards.length > 1;
    for (const item of cards) {
        const editorCardContainer = item.closest<HTMLDivElement>(".editor-card-container");
    if (!editorCardContainer) throw "editor card container not found"
        const buttonDelete = editorCardContainer.querySelector<HTMLButtonElement>("button[data-action=delete-card]")
        if (!buttonDelete) throw "no delete button found"
        if (deleteAllowed) {
            buttonDelete.removeAttribute("disabled")
        } else {
            buttonDelete.setAttribute("disabled", "")
        }
    }
}

/**
 * 
 */
async function getCards(): Promise<EditorCard[]> {
    return new Promise((resolve, reject) => {
        socket.emit("editor/get-cards", (response: EditorCard[]) => resolve(response))
    })
}

/**
 * 
 */
function buildData() {
    if (!editor) {
        throw "editor not found"
    }
    const cards = editor.querySelectorAll<HTMLDivElement>(".editor-card");
    const data: EditorContent[] = [];
    for (const item of cards) {
        const type = item.getAttribute("data-type") as EditorCard["type"];
        if (!type) {
            continue
        }
        switch (type) {
            case "html":
            case "css":
            case "js":
            case "markdown":
            case "mermaid":
                const value = item.querySelector<HTMLInputElement>("input[name=data-card]")?.value;
                data.push({
                    type,
                    data: value && value !== "" ? value : null
                });
                break;
            case "separator":
                data.push({
                    type
                });
                break;
        }
    }
    const inputData = editor.querySelector<HTMLInputElement>(`input[type=hidden][name=${editorName}]`);
    if (!inputData) {
        throw "no data input found"
    }
    inputData.value = JSON.stringify(data);
}

/**
 * 
 */
function setEditorCardData(editorElement: HTMLDivElement) {
    const content = editorElement.querySelector<HTMLTextAreaElement>(".content")?.value ?? "";
    const editorData = editorElement.querySelector<HTMLInputElement>("input[name=data-card]");
    if (!editorData) {
        throw "editor data element not found"
    }
    editorData.value = content;
    buildData();
}

/**
 * 
 */
function setupEditableEditorCard(editorCardElement: HTMLDivElement, lineNumbers: boolean = true) {
    switch (editorCardElement.getAttribute("data-type") as EditorCard["type"]) {
        case "html":
            enableHTMLAutoCloseTags(editorCardElement);
            enableHTMLSyntaxHighlighting(editorCardElement);
            enableHTMLAutoReplace(editorCardElement);
            if (lineNumbers) {
                enableLineNumbers(editorCardElement)
            }
            editorCardElement.addEventListener("input", () => setEditorCardData(editorCardElement));
            break;
        case "css":
            enableCSSAutoCloseTags(editorCardElement);
            enableCSSSyntaxHighlighting(editorCardElement);
            enableCSSAutoReplace(editorCardElement);
            if (lineNumbers) {
                enableLineNumbers(editorCardElement)
            }
            editorCardElement.addEventListener("input", () => setEditorCardData(editorCardElement));
            break;
        case "js":
            enableJSAutoCloseTags(editorCardElement);
            enableJSSyntaxHighlighting(editorCardElement);
            enableJSAutoReplace(editorCardElement);
            if (lineNumbers) {
                enableLineNumbers(editorCardElement)
            }
            editorCardElement.addEventListener("input", () => setEditorCardData(editorCardElement));
            break;
        case "markdown":
            enableMarkdownAutoCloseTags(editorCardElement);
            enableMarkdownSyntaxHighlighting(editorCardElement);
            enableMarkdownAutoReplace(editorCardElement);
            editorCardElement.addEventListener("input", () => setEditorCardData(editorCardElement));
            break;
        case "mermaid":
            if (lineNumbers) {
                enableLineNumbers(editorCardElement)
            }
            enableMermaidPreview(editorCardElement);
            editorCardElement.addEventListener("input", () => setEditorCardData(editorCardElement));
            break;
    }
}

/**
 * 
 */
function setLineNumbersVisibility(editorCardElement: HTMLDivElement, visible?: boolean) {
    switch (visible) {
        case true:
            editorCardElement.classList.add("has-line-numbers");
            break;
        case false:
            editorCardElement.classList.remove("has-line-numbers");
            break;
        case undefined:
            editorCardElement.classList.toggle("has-line-numbers");
            break;
    }
}

/**
 * 
 */
function enableLineNumbers(editorCardElement: HTMLDivElement) {
    const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
    if (!content) return;

    const lineNumbersDiv = document.createElement("div");
    lineNumbersDiv.classList.add("line-numbers");
    editorCardElement.prepend(lineNumbersDiv);

    const updateLineNumbers = () => {
        // amount of line breaks
        const lines = content.value.split('\n').length;
        lineNumbersDiv.innerHTML = Array.from({ length: lines === 1 ? lines : lines - 1 }, (_, i) => i + 1).join('<br>');
    };

    updateLineNumbers();
    content.addEventListener("input", updateLineNumbers);

    // scroll with content
    content.addEventListener("scroll", () => lineNumbersDiv.scrollTop = content.scrollTop);
}

/**
 * 
 */
function enableHTMLAutoReplace(editorCardElement: HTMLDivElement) {
    const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
    if (!content) return;

    content.addEventListener("keydown", (e) => {
        const event = e as KeyboardEvent;
        
        // Aktuelle Cursor-Position(en) auslesen
        const start = content.selectionStart;
        const end = content.selectionEnd;

        if (event.key === "Tab" && !event.shiftKey) {
            event.preventDefault();
            const spaces = new Array(indentSpaces).fill(" ").join("");
            content.setRangeText(spaces, start, end, "end");
            return;
        }
        else if (event.key === "Tab" && event.shiftKey) {
            // block to maintain focus in the editor
            event.preventDefault();
        }

        const pairs: Record<string, string> = {
            '"': '"',
            "'": "'",
            '`': '`',
            '(': ')',
            '[': ']',
        };

        // Fall A: Einfache Paare wie Anführungszeichen oder normale Klammern
        if (pairs[event.key] !== undefined) {
            event.preventDefault();

            content.setRangeText(event.key + pairs[event.key], start, end, "end");
            // move cursor between opening and closing tags
            content.selectionStart = content.selectionEnd = content.selectionStart - 1;
            return;
        }

        // handlebars
        if (event.key === "{") {
            // check if character before is already an "{"
            if (start > 0 && content.value.charAt(start - 1) === "{") {
                event.preventDefault();
                // add second opening bracket
                content.setRangeText("{}}", start, end, "end");
                // move cursor between opening and closing brackets
                content.selectionStart = content.selectionEnd = content.selectionStart - 2;
            }
        }
    });
}

/**
 * 
 */
function enableHTMLSyntaxHighlighting(editorCardElement: HTMLDivElement) {
    const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
    const preview = editorCardElement.querySelector<HTMLDivElement>(".preview");
    if (!content || !preview) return;

    content.addEventListener("input", () => {
        const rawText = content.value;

        // escape html entities
        let html = rawText
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        // html
        html = html.replace(/&lt;(\/?)([a-zA-Z0-9\-]+)(.*?)&gt;/g, (match, slash, tagName, rest) => {
            // attributes and values
            const coloredRest = rest.replace(/([a-zA-Z0-9\-]+)\s*=\s*(&quot;|".*?"|'.*?')/g,
                "<span class='hl-attribute-key'>$1=</span><span class='hl-attribute-value'>$2</span>"
            );
            return `<span class='hl-tag'>&lt;${slash}${tagName}${coloredRest}&gt;</span>`;
        });

        // handlebars ({{ }} or {{{ }}})
        html = html.replace(/(\{\{[\s\S]*?\}\})/g, "<span class='hl-handlebars'>$1</span>");

        // comments (<!-- -->)
        html = html.replace(/(&lt;!--.*?--&gt;)/g, "<span class='hl-comment'>$1</span>");
        // handlebars comments ({{!-- --}})
        html = html.replace(/({{!--.*?--}})/g, "<span class='hl-comment'>$1</span>");

        preview.innerHTML = html;
    });
}

function enableHTMLAutoCloseTags(editorCardElement: HTMLDivElement) {
    const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
    if (!content) return;

    content.addEventListener("input", (e) => {
        const event = e as InputEvent;
        
        // only react when an opening tag name was fully written
        if (event.data === ">") {
            const cursorPosition = content.selectionStart;
            const textBeforeCursor = content.value.substring(0, cursorPosition);
            
            const match = textBeforeCursor.match(/<([a-zA-Z0-9\-]+)[^>]*>$/);
            const voidElements = ["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"];

            if (match && match[1] && !voidElements.includes(match[1].toLowerCase())) {
                const tagName = match[1];
                const closingTag = `</${tagName}>`;
                // add closing tag
                content.setRangeText(closingTag, cursorPosition, cursorPosition, 'start');
            }
        }
    });
}

/**
 * 
 */
function enableCSSSyntaxHighlighting(editorCardElement: HTMLDivElement) {
    const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
    const preview = editorCardElement.querySelector<HTMLDivElement>(".preview");
    if (!content || !preview) return;

    content.addEventListener("input", () => {
        const rawText = content.value;

        // escape html entities
        let css = rawText
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        // comments (/* */)
        css = css.replace(/(\/\*[\s\S]*?\*\/)/g, "<span class='hl-comment'>$1</span>");

        // properties and values (color: red;)
        css = css.replace(/([a-zA-Z0-9\-]+)(\s*:\s*)([^;{\n\r]+)(;)/g, (match, prop, colonAndSpace, val, semi) => {
            return `<span class='hl-attribute-key'>${prop}</span>${colonAndSpace}<span class='hl-attribute-value'>${val}</span>${semi}`;
        });

        // selectors
        css = css.replace(/([^\n\r\{]+)(\s*\{)/g, (match, selector, brace) => {
            // skip already processed properties
            if (selector.includes('<span')) return match;
            // pseudo classes (:) and elements (::)
            const coloredSelector = selector.replace(/(::?[a-zA-Z0-9\-]+)/g, "<span class='hl-pseudo'>$1</span>");
            return `<span class='hl-tag'>${coloredSelector}</span>${brace}`;
        });

        preview.innerHTML = css;
    });
}

/**
 * 
 */
function enableCSSAutoCloseTags(editorCardElement: HTMLDivElement) {
    const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
    if (!content) return;

    content.addEventListener("input", (e) => {
        const event = e as InputEvent;

        if (event.data === "{") {
            const cursorPosition = content.selectionStart;
            content.setRangeText("}", cursorPosition, cursorPosition, "end");

            // move cursor between brackets
            content.selectionStart = cursorPosition;
            content.selectionEnd = cursorPosition;
        }
    });
}

/**
 * 
 */
function enableCSSAutoReplace(editorElement: HTMLDivElement) {
    const content = editorElement.querySelector<HTMLTextAreaElement>(".content");
    if (!content) return;

    content.addEventListener("keydown", (e) => {
        const event = e as KeyboardEvent;

        // indentation with spaces
        if (event.key === "Tab" && !event.shiftKey) {
            event.preventDefault();
            const spaces = new Array(indentSpaces).fill(" ").join("");
            content.setRangeText(spaces, content.selectionStart, content.selectionEnd, "end");
        }
        else if (event.key === "Tab" && event.shiftKey) {
            // block to maintain focus in the editor
            event.preventDefault();
        }
    });
}

/**
 * 
 */
function enableJSSyntaxHighlighting(editorCardElement: HTMLDivElement) {
    const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
    const preview = editorCardElement.querySelector<HTMLDivElement>(".preview");
    if (!content || !preview) return;

    content.addEventListener("input", () => {
        const rawText = content.value || "";

        // escape html entities
        let js = rawText
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        // multi line comments (/* */))
        js = js.replace(/(\/\*[\s\S]*?\*\/)/g, "<span class='hl-comment'>$1</span>");
        // single line comments (//)
        js = js.replace(/(\/\/[^\n]*)/g, "<span class='hl-comment'>$1</span>");

        // strings ('' and "")
        js = js.replace(/(&quot;|&#39;|"|'|`)(.*?)\1/g, "<span class='hl-string'>$1$2$1</span>");

        // reserved keywords
        const keywords = "const|let|var|function|return|if|else|for|while|class|new|import|export|true|false|null|undefined|switch|case|break|default|async|await";

        const varNames = new Set<string>();

        // searches for variable names after const, let and var
        const declarationRegex = /\b(const|let|var)\s+([a-zA-Z_$][0-9a-zA-Z_$]*)\b/g;
        let match;
        while ((match = declarationRegex.exec(rawText)) !== null) {
            const varName = match[2];
            if (!varName) continue
            // prevents reserved keywords being treated as variable names
            if (!keywords.includes(varName)) varNames.add(varName)
        }

        if (varNames.size > 0) {
            const varRegex = new RegExp(`(?![^<]*>)\\b(${Array.from(varNames).join('|')})\\b`, "g");
            js = js.replace(varRegex, "<span class='hl-variable'>$1</span>");
        }

        // functions
        js = js.replace(/(?![^<]*>)\b([a-zA-Z0-9_]+)(\s*\()/g, (match, funcName, parenthesis) => {
            return `<span class='hl-function'>${funcName}</span>${parenthesis}`;
        });

        // reserved keywords
        const keywordRegex = new RegExp(`(?![^<]*>)\\b(${keywords})\\b`, "g");
        js = js.replace(keywordRegex, "<span class='hl-keyword'>$1</span>");

        // numbers
        js = js.replace(/(?![^<]*>)\b(\d+)\b/g, "<span class='hl-number'>$1</span>");

        preview.innerHTML = js;
    });
}

/**
 * 
 */
function enableJSAutoCloseTags(editorCardElement: HTMLDivElement) {
    const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
    if (!content) return;

    let isAutoClosing = false;

    content.addEventListener("input", (e) => {
        if (isAutoClosing) return;

        const event = e as InputEvent;
        if (!event.data) return;

        const closingPairs: { [key: string]: string } = {
            "{": "}",
            "(": ")",
            "[": "]",
            '"': '"',
            "'": "'",
            "`": "`"
        };

        const closingChar = closingPairs[event.data];
        if (!closingChar) return

        isAutoClosing = true;
        // the current position after typing the first char
        const cursorPosition = content.selectionStart;
        // add the closing char at the cursor position
        // add closing character
        content.setRangeText(closingChar, cursorPosition, cursorPosition, "end");
        // move the cursor back between the opening and closing char
        content.selectionStart = cursorPosition;
        content.selectionEnd = cursorPosition;
        isAutoClosing = false;
    });
}

/**
 * 
 */
function enableJSAutoReplace(editorCardElement: HTMLDivElement) {
    const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
    if (!content) return;

    content.addEventListener("keydown", (e) => {
        const event = e as KeyboardEvent;

        // indentation with spaces
        if (event.key === "Tab" && !event.shiftKey) {
            event.preventDefault();
            const spaces = new Array(indentSpaces).fill(" ").join("");
            content.setRangeText(spaces, content.selectionStart, content.selectionEnd, "end");
        }
        else if (event.key === "Tab" && event.shiftKey) {
            // block to maintain focus in the editor
            event.preventDefault();
        }
    });
}

/**
 * 
 */
function enableMarkdownSyntaxHighlighting(editorElement: HTMLDivElement) {
    const content = editorElement.querySelector<HTMLTextAreaElement>(".content");
    const preview = editorElement.querySelector<HTMLDivElement>(".preview");
    if (!content || !preview) return;

    content.addEventListener("input", () => {
        const rawText = content.value || "";

        // escape html entities
        let md = rawText
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        // multi line code blocks
        md = md.replace(/(`{3})([\s\S]*?)\1/g, "<span class='hl-code-block'>$1$2$1</span>");

        // inline code blocks
        md = md.replace(/(?![^<]*>)(`)(.*?)\1/g, "<span class='hl-code-inline'>$1$2$1</span>");

        // strong text (** and __)
        md = md.replace(/(?![^<]*>)(\*\*|__)(.*?)\1/g, "<span class='hl-bold'>$1$2$1</span>");

        // italic text (* and _)
        md = md.replace(/(?![^<]*>)(\*|_)(.*?)\1/g, "<span class='hl-italic'>$1$2$1</span>");

        // headings
        md = md.replace(/(?![^<]*>)^(#+\s+.*)$/gm, "<span class='hl-heading'>$1</span>");

        // block quotes (> and &gt;)
        md = md.replace(/(?![^<]*>)^(&gt;\s+.*)$/gm, "<span class='hl-quote'>$1</span>");

        // lists (- and *)
        md = md.replace(/(?![^<]*>)^([ \t]*[-*+][ \t]+)/gm, "<span class='hl-list'>$1</span>");

        // links ([text](URL))
        md = md.replace(/(?![^<]*>)(\[.*?\])(\(.*?\))/g, "<span class='hl-link-text'>$1</span><span class='hl-link-url'>$2</span>");

        // forces rendering of last line
        if (rawText.endsWith("\n")) {
            md += "\n ";
        }

        // convert line breaks into html
        // needs to happen at the end for the other regex-rules to work
        md = md.replace(/\n/g, "<br>");

        preview.innerHTML = md;
    });
}

/**
 * 
 */
function enableMarkdownAutoCloseTags(editorElement: HTMLDivElement) {
    const content = editorElement.querySelector<HTMLTextAreaElement>(".content");
    if (!content) return;

    // prevent endless loops
    let isAutoClosing = false;

    content.addEventListener("input", (e) => {
        if (isAutoClosing) return;

        const event = e as InputEvent;
        if (!event.data) return;

        const closingPairs: { [key: string]: string } = {
            "{": "}",
            "(": ")",
            "[": "]",
            '"': '"',
            "'": "'",
            "`": "`",
            "*": "*",
            "_": "_"
        };

        const closingChar = closingPairs[event.data];
        if (!closingChar) return

        isAutoClosing = true;
        // the current position after typing the first char
        const cursorPosition = content.selectionStart;
        // add the closing char at the cursor position
        content.setRangeText(closingChar, cursorPosition, cursorPosition, 'end');
        // move the cursor back between the opening and closing char
        content.selectionStart = cursorPosition;
        content.selectionEnd = cursorPosition;
        isAutoClosing = false;
    });
}

/**
 * 
 */
function enableMarkdownAutoReplace(editorElement: HTMLDivElement) {
    const content = editorElement.querySelector<HTMLTextAreaElement>(".content");
    if (!content) return;

    content.addEventListener("keydown", (e) => {
        const event = e as KeyboardEvent;

        // indentation with spaces
        if (event.key === "Tab" && !event.shiftKey) {
            event.preventDefault();
            const spaces = new Array(indentSpaces).fill(" ").join("");
            content.setRangeText(spaces, content.selectionStart, content.selectionEnd, "end");
        } 
        else if (event.key === "Tab" && event.shiftKey) {
            // block to maintain focus in the editor
            event.preventDefault();
        }
    });
}

type MermaidLib = {
    initialize: (config: Record<string, unknown>) => void;
    render: (id: string, definition: string, container?: Element) => Promise<{ svg: string }>;
};

declare global {
    interface Window {
        mermaid?: MermaidLib;
    }
}

let mermaidLoadPromise: Promise<MermaidLib> | null = null;

/**
 * reloads the mermaid lib once via a cdn script
 */
function loadMermaid(): Promise<MermaidLib> {
    if (window.mermaid) {
        return Promise.resolve(window.mermaid);
    }
    if (!mermaidLoadPromise) {
        mermaidLoadPromise = new Promise((resolve, reject) => {
            const script = document.createElement("script");
            const mermaidCdnUrl: MermaidCDNURL = "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js";
            script.src = mermaidCdnUrl;
            script.addEventListener("load", () => {
                if (!window.mermaid) {
                    reject(new Error("Mermaid-Bibliothek konnte nicht initialisiert werden"));
                    return;
                }
                window.mermaid.initialize({ startOnLoad: false });
                resolve(window.mermaid);
            });
            script.addEventListener("error", () => reject(new Error("Mermaid-Bibliothek konnte nicht geladen werden")));
            document.head.appendChild(script);
        });
    }
    return mermaidLoadPromise;
}

let mermaidDiagramCounter = 0;

/**
 * rendert den Inhalt einer Mermaid-Card live als SVG-Diagramm in die Vorschau
 */
function enableMermaidPreview(editorCardElement: HTMLDivElement) {
    const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
    const preview = editorCardElement.querySelector<HTMLDivElement>(".mermaid-preview");
    if (!content || !preview) return;

    let renderToken = 0;

    const render = async () => {
        const definition = content.value.trim();
        const currentToken = ++renderToken;

        if (!definition) {
            preview.classList.remove("mermaid-error");
            preview.innerHTML = "";
            return;
        }

        try {
            const mermaid = await loadMermaid();
            const id = `mermaid-diagram-${mermaidDiagramCounter++}`;
            // Container explizit angeben, da Mermaid ohne dieses Argument ein
            // Render-Hilfselement direkt an document.body haengt - bei einem
            // Fehler bleibt dessen Fehlergrafik dort haengen, statt in der Card zu landen
            const { svg } = await mermaid.render(id, definition, preview);
            // verwerfen, falls währenddessen bereits weitergetippt wurde
            if (currentToken !== renderToken) return;
            preview.classList.remove("mermaid-error");
            preview.innerHTML = svg;
        } catch (error) {
            if (currentToken !== renderToken) return;
            preview.classList.add("mermaid-error");
            preview.textContent = error instanceof Error ? error.message : String(error);
        }
    };

    let debounceTimeout: ReturnType<typeof setTimeout> | null = null;
    content.addEventListener("input", () => {
        if (debounceTimeout) {
            clearTimeout(debounceTimeout);
        }
        debounceTimeout = setTimeout(render, 300);
    });

    render();
}