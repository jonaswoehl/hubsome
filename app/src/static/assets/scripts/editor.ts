import type { EditorCard, EditorContent, MermaidCDNURL } from "@src/types/index.js";

import { initializeSortable } from "./sortable.js";

const { socket } = window;

const indentSpaces = 4;

const highlightPlaceholder = {
    amp: "\u0011",
    lt: "\u0012",
    gt: "\u0013"
} as const;

/** replaces the characters that would be read as markup, before any rule has had a look */
function escapeForHighlighting(value: string): string {
    return value
        .replace(/&/g, highlightPlaceholder.amp)
        .replace(/</g, highlightPlaceholder.lt)
        .replace(/>/g, highlightPlaceholder.gt);
}

/** turns them into real entities again, after every rule has run */
function restoreHighlightingEntities(html: string): string {
    return html
        .replace(new RegExp(highlightPlaceholder.amp, "g"), "&amp;")
        .replace(new RegExp(highlightPlaceholder.lt, "g"), "&lt;")
        .replace(new RegExp(highlightPlaceholder.gt, "g"), "&gt;");
}

/**
 * initializes one editor (partial input/editor): its cards, the selection of cards and the value of its input. every
 * editor has a state of its own - so a page may hold several, and an editor that a refresh renders anew is initialized
 * again (see `initializeEditors`)
 */
async function initializeEditor(editor: HTMLDivElement) {
    /** the name of the input that holds the value of the editor - see the partial input/editor */
    const editorName = editor.dataset.name;
    if (!editorName) {
        throw `no name provided for editor ${editor.id}`
    }
    const editorInput = editor.querySelector(".input");
    if (!editorInput) {
        throw "can not find editor input container"
    }

    let cardSelectVisible: boolean = false;
    /** the cards as they are given - none added, moved or deleted, see `fixed` of the partial input/editor */
    const editorFixed = editor.getAttribute("data-fixed") === "true";
    /** shown only, with the highlighting of the syntax - see `readonly` of the partial input/editor */
    const editorReadonly = editor.getAttribute("data-readonly") === "true";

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

    // a click on the padding of a card (outside its field, e.g. of an empty code card) puts the cursor at the end of it
    editorInput.addEventListener("mousedown", (event) => {
        const card = event.target instanceof HTMLElement && event.target.classList.contains("editor-card") ? event.target : null;
        const field = card?.querySelector<HTMLTextAreaElement>(":scope > textarea.content");
        if (!field || field.readOnly) {
            return;
        }
        event.preventDefault();
        field.focus();
        field.setSelectionRange(field.value.length, field.value.length);
    });

    initializeSortable(editorInput as HTMLElement, {
        item: ".editor-card-container",
        handle: ".actions button[data-action=drag-drop]",
        onChange: () => buildData()
    });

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
            case "json":
            case "markdown":
            case "markdown-wysiwyg":
            case "mermaid":
                const content = editorCardElement.querySelector<HTMLDivElement>(".content");
                if (!content) return
                const data = editorCardElement.querySelector<HTMLInputElement>("input.data-card");
                if (!data) return
                content.textContent = data.value
                if (editorReadonly && content instanceof HTMLTextAreaElement) {
                    content.readOnly = true;
                }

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
        if (editorFixed) return false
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
        const cards = await new Promise<EditorCard[]>((resolve) => {
            socket.emit("editor/get-cards", (response: EditorCard[]) => resolve(response))
        });
        // only the types the field allows - see `card` of the partial input/editor
        const allowed = editor?.getAttribute("data-card")?.split(",").map(type => type.trim()).filter(Boolean);
        return allowed?.length ? cards.filter(card => allowed.includes(card.type)) : cards;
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
                case "json":
                case "markdown":
                case "markdown-wysiwyg":
                case "mermaid":
                    const value = item.querySelector<HTMLInputElement>("input.data-card")?.value;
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
        // one card whose text is the value of the field - see `raw` of the partial input/editor
        inputData.value = editor.getAttribute("data-raw") === "true" ? data[0]?.data ?? "" : JSON.stringify(data);
    }

    /**
     * 
     */
    function setEditorCardData(editorElement: HTMLDivElement) {
        const content = editorElement.querySelector<HTMLTextAreaElement>(".content")?.value ?? "";
        const editorData = editorElement.querySelector<HTMLInputElement>("input.data-card");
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
            case "json":
                enableJSONAutoCloseTags(editorCardElement);
                enableJSONSyntaxHighlighting(editorCardElement);
                // indenting with tab, keeping the indent on enter - the same as for javascript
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
            case "markdown-wysiwyg":
                enableWysiwygAutoCloseTags(editorCardElement);
                enableWysiwygMarkdown(editorCardElement);
                enableWysiwygAutoReplace(editorCardElement);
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

        // hidden element to match line numbers to line breaks in text input
        const measurer = document.createElement("div");
        measurer.classList.add("measurer");
        editorCardElement.appendChild(measurer);

        const updateLineNumbers = () => {
            const computed = getComputedStyle(content);
            const lineHeight = parseFloat(computed.lineHeight) || parseFloat(computed.fontSize) * 1.2;
            measurer.style.font = `${computed.fontStyle} ${computed.fontWeight} ${computed.fontSize}/${computed.lineHeight} ${computed.fontFamily}`;
            measurer.style.width = `${content.clientWidth - parseFloat(computed.paddingLeft) - parseFloat(computed.paddingRight)}px`;

            measurer.innerHTML = "";
            const lineDivs = content.value.split('\n').map(line => {
                const div = document.createElement('div');
                div.textContent = line.length > 0 ? line : "";
                measurer.appendChild(div);
                return div;
            });

            const numberLines: string[] = [];
            lineDivs.forEach((div, index) => {
                const wrappedRows = Math.max(1, Math.round(div.getBoundingClientRect().height / lineHeight));
                numberLines.push(String(index + 1));
                for (let i = 1; i < wrappedRows; i++) {
                    numberLines.push('');
                }
            });
            lineNumbersDiv.innerHTML = numberLines.join('<br>');
        };

        updateLineNumbers();
        content.addEventListener("input", updateLineNumbers);

        // recalculate on resizing of window
        const resizeObserver = new ResizeObserver(() => updateLineNumbers());
        resizeObserver.observe(content);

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
            if (content.readOnly) return;

            if (event.key === "Tab") {
                event.preventDefault();

                const start = content.selectionStart;
                const end = content.selectionEnd;
                const text = content.value;

                // determine line boundaries for selection
                const lineStart = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;

                let effectiveEnd = end;
                if (end > start && text[end - 1] === "\n") {
                    effectiveEnd = end - 1;
                }
                const nextNewline = text.indexOf("\n", effectiveEnd);
                const lineEnd = nextNewline === -1 ? text.length : nextNewline;

                const selectedText = text.substring(lineStart, lineEnd);
                const lines = selectedText.split("\n");

                if (event.shiftKey) {
                    // outdent (shift + tab)
                    let firstLineRemoved = 0;
                    let totalRemoved = 0;

                    const newLines = lines.map((line, index) => {
                        let removeCount = 0;
                        if (line.startsWith("\t")) {
                            removeCount = 1;
                        } else {
                            while (removeCount < indentSpaces && (line[removeCount] === " " || line[removeCount] === "\u00A0")) {
                                removeCount++;
                            }
                        }
                        if (index === 0) {
                            firstLineRemoved = removeCount;
                        }
                        totalRemoved += removeCount;
                        return line.slice(removeCount);
                    });

                    const replacement = newLines.join("\n");
                    content.setRangeText(replacement, lineStart, lineEnd, "end");

                    const newStart = Math.max(lineStart, start - firstLineRemoved);
                    const newEnd = Math.max(newStart, end - totalRemoved);
                    content.selectionStart = newStart;
                    content.selectionEnd = newEnd;
                } else {
                    // indent (tab)
                    if (start !== end && lines.length > 1) {
                        // multi-line indent
                        const indentStr = " ".repeat(indentSpaces);
                        const newLines = lines.map(line => indentStr + line);
                        const replacement = newLines.join("\n");
                        content.setRangeText(replacement, lineStart, lineEnd, "end");

                        content.selectionStart = start + indentSpaces;
                        content.selectionEnd = end + (lines.length * indentSpaces);
                    } else {
                        // single cursor or single line selection indent
                        const spaces = " ".repeat(indentSpaces);
                        content.setRangeText(spaces, start, end, "end");
                    }
                }

                content.dispatchEvent(new Event("input", { bubbles: true }));
                return;
            }

            if (event.key === "Enter") {
                const start = content.selectionStart;
                const end = content.selectionEnd;
                const text = content.value;

                const textBefore = text.substring(0, start);
                const textAfter = text.substring(end);

                const beforeMatchBrace = textBefore.match(/\{[ \t]*$/);
                const afterMatchBrace = textAfter.match(/^[ \t]*\}/);

                const beforeMatchTag = textBefore.match(/<([a-zA-Z0-9\-]+)[^>]*>[ \t]*$/);
                const afterMatchTag = textAfter.match(/^[ \t]*<\/([a-zA-Z0-9\-]+)>/);

                if ((beforeMatchBrace && afterMatchBrace) || (beforeMatchTag && afterMatchTag && beforeMatchTag[1] === afterMatchTag[1])) {
                    event.preventDefault();

                    const lineBeforeCursor = textBefore.substring(textBefore.lastIndexOf("\n") + 1);
                    const currentIndentMatch = lineBeforeCursor.match(/^[ \t]*/);
                    const currentIndent = currentIndentMatch ? currentIndentMatch[0] : "";

                    const contentIndent = currentIndent + " ".repeat(indentSpaces);
                    const closingIndent = currentIndent;

                    let replaceStart = start;
                    let replaceEnd = end;

                    if (beforeMatchBrace && afterMatchBrace) {
                        replaceStart = start - (beforeMatchBrace[0].length - 1);
                        replaceEnd = end + (afterMatchBrace[0].length - 1);
                    } else if (beforeMatchTag && afterMatchTag) {
                        replaceStart = start - (beforeMatchTag[0].length - beforeMatchTag[0].lastIndexOf(">") - 1);
                        replaceEnd = end + (afterMatchTag[0].indexOf("</"));
                    }

                    const replacement = "\n" + contentIndent + "\n" + closingIndent;
                    content.setRangeText(replacement, replaceStart, replaceEnd, "end");

                    const newCursorPos = replaceStart + 1 + contentIndent.length;
                    content.selectionStart = newCursorPos;
                    content.selectionEnd = newCursorPos;

                    content.dispatchEvent(new Event("input", { bubbles: true }));
                    return;
                }

                const lineBeforeCursor = textBefore.substring(textBefore.lastIndexOf("\n") + 1);
                const leadingSpacesMatch = lineBeforeCursor.match(/^[ \t]+/);
                if (leadingSpacesMatch) {
                    event.preventDefault();
                    const indent = leadingSpacesMatch[0];
                    const replacement = "\n" + indent;
                    content.setRangeText(replacement, start, end, "end");

                    const newCursorPos = start + replacement.length;
                    content.selectionStart = newCursorPos;
                    content.selectionEnd = newCursorPos;

                    content.dispatchEvent(new Event("input", { bubbles: true }));
                    return;
                }
            }

            const start = content.selectionStart;
            const end = content.selectionEnd;

            const pairs: Record<string, string> = {
                '"': '"',
                "'": "'",
                '`': '`',
                '(': ')',
                '[': ']',
            };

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

            // also supports multi line comments
            const comments: string[] = [];
            const extractComment = (match: string) => {
                const escaped = match
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;');
                comments.push(`<span class='hl-comment'>${escaped}</span>`);
                return `\u0000${comments.length - 1}\u0000`;
            };
            const textWithoutComments = rawText
                .replace(/\{\{!--[\s\S]*?--\}\}/g, extractComment)
                .replace(/<!--[\s\S]*?-->/g, extractComment);

            // escape html entities
            let html = textWithoutComments
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');

            // html
            html = html.replace(/&lt;(\/?)([a-zA-Z0-9\-]+)(.*?)&gt;/g, (_match, slash, tagName, rest) => {
                // attributes and values
                const coloredRest = rest.replace(/([a-zA-Z0-9\-]+)\s*=\s*(&quot;|".*?"|'.*?')/g,
                    "<span class='hl-attribute-key'>$1=</span><span class='hl-attribute-value'>$2</span>"
                );
                const openBracket = `<span class='hl-tag-bracket hl-tag-open'>&lt;</span>`;
                const closeBracket = `<span class='hl-tag-bracket hl-tag-close'>&gt;</span>`;
                const formattedSlash = slash ? `<span class='hl-tag-slash'>${slash}</span>` : '';

                return `${openBracket}<span class='hl-tag'>${formattedSlash}${tagName}</span>${coloredRest}${closeBracket}`;
            });

            // handlebars ({{ }} or {{{ }}})
            html = html.replace(/(\{\{[\s\S]*?\}\})/g, "<span class='hl-handlebars'>$1</span>");

            // replace place holder characters
            html = html.replace(/\u0000(\d+)\u0000/g, (_match, index) => comments[Number(index)] ?? '');

            preview.innerHTML = html;
        });
    }

    /**
     * 
     */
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

            // held as placeholders rather than as entities until the rules below have run - see
            // `escapeForHighlighting`. a nested `&` would otherwise be torn apart by the element
            // selector rule further down
            let css = escapeForHighlighting(rawText);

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

                let coloredSelector = selector;
                // pseudo classes (:) and elements (::)
                coloredSelector = coloredSelector.replace(/(::?[a-zA-Z0-9\-]+)/g, "<span class='hl-pseudo'>$1</span>");
                // class selectors (.class-name)
                coloredSelector = coloredSelector.replace(/(\.[a-zA-Z_\-][a-zA-Z0-9_\-]*)/g, "<span class='hl-class-selector'>$1</span>");
                // id selectors (#id-name)
                coloredSelector = coloredSelector.replace(/(#[a-zA-Z_\-][a-zA-Z0-9_\-]*)/g, "<span class='hl-id-selector'>$1</span>");
                // element selectors (div, section, ...), excluding parts already wrapped above
                coloredSelector = coloredSelector.replace(/(?<![.#:])(?![^<]*>)\b([a-zA-Z][a-zA-Z0-9\-]*)\b/g, "<span class='hl-tag'>$1</span>");

                return coloredSelector + brace;
            });

            preview.innerHTML = restoreHighlightingEntities(css);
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
            if (content.readOnly) return;

            if (event.key === "Tab") {
                event.preventDefault();

                const start = content.selectionStart;
                const end = content.selectionEnd;
                const text = content.value;

                // determine line boundaries for selection
                const lineStart = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;

                let effectiveEnd = end;
                if (end > start && text[end - 1] === "\n") {
                    effectiveEnd = end - 1;
                }
                const nextNewline = text.indexOf("\n", effectiveEnd);
                const lineEnd = nextNewline === -1 ? text.length : nextNewline;

                const selectedText = text.substring(lineStart, lineEnd);
                const lines = selectedText.split("\n");

                if (event.shiftKey) {
                    // outdent (shift + tab)
                    let firstLineRemoved = 0;
                    let totalRemoved = 0;

                    const newLines = lines.map((line, index) => {
                        let removeCount = 0;
                        if (line.startsWith("\t")) {
                            removeCount = 1;
                        } else {
                            while (removeCount < indentSpaces && line[removeCount] === " ") {
                                removeCount++;
                            }
                        }
                        if (index === 0) {
                            firstLineRemoved = removeCount;
                        }
                        totalRemoved += removeCount;
                        return line.slice(removeCount);
                    });

                    const replacement = newLines.join("\n");
                    content.setRangeText(replacement, lineStart, lineEnd, "end");

                    const newStart = Math.max(lineStart, start - firstLineRemoved);
                    const newEnd = Math.max(newStart, end - totalRemoved);
                    content.selectionStart = newStart;
                    content.selectionEnd = newEnd;
                } else {
                    // indent (tab)
                    if (start !== end && lines.length > 1) {
                        // multi-line indent
                        const indentStr = " ".repeat(indentSpaces);
                        const newLines = lines.map(line => indentStr + line);
                        const replacement = newLines.join("\n");
                        content.setRangeText(replacement, lineStart, lineEnd, "end");

                        content.selectionStart = start + indentSpaces;
                        content.selectionEnd = end + (lines.length * indentSpaces);
                    } else {
                        // single cursor or single line selection indent
                        const spaces = " ".repeat(indentSpaces);
                        content.setRangeText(spaces, start, end, "end");
                    }
                }

                content.dispatchEvent(new Event("input", { bubbles: true }));
                return;
            }

            if (event.key === "Enter") {
                const start = content.selectionStart;
                const end = content.selectionEnd;
                const text = content.value;

                const textBefore = text.substring(0, start);
                const textAfter = text.substring(end);

                const beforeMatch = textBefore.match(/\{[ \t]*$/);
                const afterMatch = textAfter.match(/^[ \t]*\}/);

                if (beforeMatch && afterMatch) {
                    event.preventDefault();

                    const openBraces = (textBefore.match(/\{/g) || []).length;
                    const closeBraces = (textBefore.match(/\}/g) || []).length;
                    const level = Math.max(1, openBraces - closeBraces);

                    const contentIndent = " ".repeat(level * indentSpaces);
                    const closingIndent = " ".repeat(Math.max(0, level - 1) * indentSpaces);

                    const replaceStart = start - (beforeMatch[0].length - 1);
                    const replaceEnd = end + (afterMatch[0].length - 1);

                    const replacement = "\n" + contentIndent + "\n" + closingIndent;
                    content.setRangeText(replacement, replaceStart, replaceEnd, "end");

                    const newCursorPos = replaceStart + 1 + contentIndent.length;
                    content.selectionStart = newCursorPos;
                    content.selectionEnd = newCursorPos;

                    content.dispatchEvent(new Event("input", { bubbles: true }));
                    return;
                }

                const lineBeforeCursor = textBefore.substring(textBefore.lastIndexOf("\n") + 1);
                const leadingSpacesMatch = lineBeforeCursor.match(/^[ \t]+/);
                if (leadingSpacesMatch) {
                    event.preventDefault();
                    const indent = leadingSpacesMatch[0];
                    const replacement = "\n" + indent;
                    content.setRangeText(replacement, start, end, "end");

                    const newCursorPos = start + replacement.length;
                    content.selectionStart = newCursorPos;
                    content.selectionEnd = newCursorPos;

                    content.dispatchEvent(new Event("input", { bubbles: true }));
                    return;
                }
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
            js = js.replace(/(?![^<]*>)(&quot;|&#39;|"|'|`)(.*?)\1/g, "<span class='hl-string'>$1$2$1</span>");

            // booleans (true / false)
            js = js.replace(/(?![^<]*>)\b(true|false)\b/g, "<span class='hl-boolean'>$1</span>");

            // reserved keywords
            const keywords = "const|let|var|function|return|if|else|for|while|class|new|import|export|true|false|null|undefined|switch|case|break|default|async|await";
            // true/false are already highlighted separately as hl-boolean above
            const highlightKeywords = keywords.split("|").filter(keyword => keyword !== "true" && keyword !== "false").join("|");

            const varNames = new Set<string>();
            const constVarNames = new Set<string>();

            // searches for variable names after const, let and var
            const declarationRegex = /\b(const|let|var)\s+([a-zA-Z_$][0-9a-zA-Z_$]*)\b/g;
            let match;
            while ((match = declarationRegex.exec(rawText)) !== null) {
                const kind = match[1];
                const varName = match[2];
                if (!varName) continue
                // prevents reserved keywords being treated as variable names
                if (keywords.includes(varName)) continue
                if (kind === "const") {
                    constVarNames.add(varName)
                } else {
                    varNames.add(varName)
                }
            }

            if (constVarNames.size > 0) {
                const constVarRegex = new RegExp(`(?![^<]*>)\\b(${Array.from(constVarNames).join('|')})\\b`, "g");
                js = js.replace(constVarRegex, "<span class='hl-const-variable'>$1</span>");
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
            const keywordRegex = new RegExp(`(?![^<]*>)\\b(${highlightKeywords})\\b`, "g");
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
            if (content.readOnly) return;

            if (event.key === "Tab") {
                event.preventDefault();

                const start = content.selectionStart;
                const end = content.selectionEnd;
                const text = content.value;

                // determine line boundaries for selection
                const lineStart = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;

                let effectiveEnd = end;
                if (end > start && text[end - 1] === "\n") {
                    effectiveEnd = end - 1;
                }
                const nextNewline = text.indexOf("\n", effectiveEnd);
                const lineEnd = nextNewline === -1 ? text.length : nextNewline;

                const selectedText = text.substring(lineStart, lineEnd);
                const lines = selectedText.split("\n");

                if (event.shiftKey) {
                    // outdent (shift + tab)
                    let firstLineRemoved = 0;
                    let totalRemoved = 0;

                    const newLines = lines.map((line, index) => {
                        let removeCount = 0;
                        if (line.startsWith("\t")) {
                            removeCount = 1;
                        } else {
                            while (removeCount < indentSpaces && line[removeCount] === " ") {
                                removeCount++;
                            }
                        }
                        if (index === 0) {
                            firstLineRemoved = removeCount;
                        }
                        totalRemoved += removeCount;
                        return line.slice(removeCount);
                    });

                    const replacement = newLines.join("\n");
                    content.setRangeText(replacement, lineStart, lineEnd, "end");

                    const newStart = Math.max(lineStart, start - firstLineRemoved);
                    const newEnd = Math.max(newStart, end - totalRemoved);
                    content.selectionStart = newStart;
                    content.selectionEnd = newEnd;
                } else {
                    // indent (tab)
                    if (start !== end && lines.length > 1) {
                        // multi-line indent
                        const indentStr = " ".repeat(indentSpaces);
                        const newLines = lines.map(line => indentStr + line);
                        const replacement = newLines.join("\n");
                        content.setRangeText(replacement, lineStart, lineEnd, "end");

                        content.selectionStart = start + indentSpaces;
                        content.selectionEnd = end + (lines.length * indentSpaces);
                    } else {
                        // single cursor or single line selection indent
                        const spaces = " ".repeat(indentSpaces);
                        content.setRangeText(spaces, start, end, "end");
                    }
                }

                content.dispatchEvent(new Event("input", { bubbles: true }));
                return;
            }

            if (event.key === "Enter") {
                const start = content.selectionStart;
                const end = content.selectionEnd;
                const text = content.value;

                const textBefore = text.substring(0, start);
                const textAfter = text.substring(end);

                const beforeMatch = textBefore.match(/\{[ \t]*$/);
                const afterMatch = textAfter.match(/^[ \t]*\}/);

                if (beforeMatch && afterMatch) {
                    event.preventDefault();

                    const openBraces = (textBefore.match(/\{/g) || []).length;
                    const closeBraces = (textBefore.match(/\}/g) || []).length;
                    const level = Math.max(1, openBraces - closeBraces);

                    const contentIndent = " ".repeat(level * indentSpaces);
                    const closingIndent = " ".repeat(Math.max(0, level - 1) * indentSpaces);

                    const replaceStart = start - (beforeMatch[0].length - 1);
                    const replaceEnd = end + (afterMatch[0].length - 1);

                    const replacement = "\n" + contentIndent + "\n" + closingIndent;
                    content.setRangeText(replacement, replaceStart, replaceEnd, "end");

                    const newCursorPos = replaceStart + 1 + contentIndent.length;
                    content.selectionStart = newCursorPos;
                    content.selectionEnd = newCursorPos;

                    content.dispatchEvent(new Event("input", { bubbles: true }));
                    return;
                }

                const lineBeforeCursor = textBefore.substring(textBefore.lastIndexOf("\n") + 1);
                const leadingSpacesMatch = lineBeforeCursor.match(/^[ \t]+/);
                if (leadingSpacesMatch) {
                    event.preventDefault();
                    const indent = leadingSpacesMatch[0];
                    const replacement = "\n" + indent;
                    content.setRangeText(replacement, start, end, "end");

                    const newCursorPos = start + replacement.length;
                    content.selectionStart = newCursorPos;
                    content.selectionEnd = newCursorPos;

                    content.dispatchEvent(new Event("input", { bubbles: true }));
                    return;
                }
            }
        });
    }

    /**
     * colors the keys, strings, numbers and literals of json and says where it is invalid - below the card, with the
     * message of the parser. an empty card is no error
     */
    function enableJSONSyntaxHighlighting(editorCardElement: HTMLDivElement) {
        const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
        const preview = editorCardElement.querySelector<HTMLDivElement>(".preview");
        const error = editorCardElement.querySelector<HTMLDivElement>(".json-error");
        if (!content || !preview) return;

        const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        // a string (a key when a colon follows), a literal or a number
        const token = /("(?:\\.|[^"\\\n])*")(\s*:)?|\b(true|false|null)\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g;

        content.addEventListener("input", () => {
            const raw = content.value || "";
            let html = "";
            let last = 0;
            for (const match of raw.matchAll(token)) {
                html += escape(raw.slice(last, match.index));
                if (match[1] !== undefined) {
                    html += match[2] !== undefined
                        ? `<span class='hl-key'>${escape(match[1])}</span>${escape(match[2])}`
                        : `<span class='hl-string'>${escape(match[1])}</span>`;
                } else if (match[3] !== undefined) {
                    html += `<span class='hl-boolean'>${match[3]}</span>`;
                } else {
                    html += `<span class='hl-number'>${match[0]}</span>`;
                }
                last = (match.index ?? 0) + match[0].length;
            }
            html += escape(raw.slice(last));
            preview.innerHTML = html;

            if (!error) return;
            let message: string | null = null;
            if (raw.trim() !== "") {
                try {
                    JSON.parse(raw);
                } catch (parseError) {
                    message = parseError instanceof Error ? parseError.message : String(parseError);
                }
            }
            error.textContent = message ?? "";
            error.hidden = message === null;
            editorCardElement.classList.toggle("json-invalid", message !== null);
        });
    }

    /**
     * closes the brackets and quotes of json as they are typed
     */
    function enableJSONAutoCloseTags(editorCardElement: HTMLDivElement) {
        const content = editorCardElement.querySelector<HTMLTextAreaElement>(".content");
        if (!content) return;

        let isAutoClosing = false;
        const closingPairs: Record<string, string> = { "{": "}", "[": "]", '"': '"' };

        content.addEventListener("input", (e) => {
            if (isAutoClosing || content.readOnly) return;
            const event = e as InputEvent;
            if (!event.data) return;
            const cursorPosition = content.selectionStart;
            // typed over a closing char that was added before - kept once instead of twice
            if (['"', "}", "]"].includes(event.data) && content.value[cursorPosition] === event.data) {
                const quoteOpening = event.data === '"' && (content.value.slice(0, cursorPosition - 1).split('"').length - 1) % 2 === 0;
                if (!quoteOpening) {
                    isAutoClosing = true;
                    content.setRangeText("", cursorPosition, cursorPosition + 1, "start");
                    isAutoClosing = false;
                    return;
                }
            }
            const closingChar = closingPairs[event.data];
            if (!closingChar) return;
            isAutoClosing = true;
            content.setRangeText(closingChar, cursorPosition, cursorPosition, "end");
            content.selectionStart = cursorPosition;
            content.selectionEnd = cursorPosition;
            isAutoClosing = false;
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
            if (content.readOnly) return;

            if (event.key === "Tab") {
                event.preventDefault();

                const start = content.selectionStart;
                const end = content.selectionEnd;
                const text = content.value;

                // determine line boundaries for selection
                const lineStart = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;

                let effectiveEnd = end;
                if (end > start && text[end - 1] === "\n") {
                    effectiveEnd = end - 1;
                }
                const nextNewline = text.indexOf("\n", effectiveEnd);
                const lineEnd = nextNewline === -1 ? text.length : nextNewline;

                const selectedText = text.substring(lineStart, lineEnd);
                const lines = selectedText.split("\n");

                if (event.shiftKey) {
                    // outdent (shift + tab)
                    let firstLineRemoved = 0;
                    let totalRemoved = 0;

                    const newLines = lines.map((line, index) => {
                        let removeCount = 0;
                        if (line.startsWith("\t")) {
                            removeCount = 1;
                        } else {
                            while (removeCount < indentSpaces && (line[removeCount] === " " || line[removeCount] === "\u00A0")) {
                                removeCount++;
                            }
                        }
                        if (index === 0) {
                            firstLineRemoved = removeCount;
                        }
                        totalRemoved += removeCount;
                        return line.slice(removeCount);
                    });

                    const replacement = newLines.join("\n");
                    content.setRangeText(replacement, lineStart, lineEnd, "end");

                    const newStart = Math.max(lineStart, start - firstLineRemoved);
                    const newEnd = Math.max(newStart, end - totalRemoved);
                    content.selectionStart = newStart;
                    content.selectionEnd = newEnd;
                } else {
                    // indent (tab)
                    if (start !== end && lines.length > 1) {
                        // multi-line indent
                        const indentStr = " ".repeat(indentSpaces);
                        const newLines = lines.map(line => indentStr + line);
                        const replacement = newLines.join("\n");
                        content.setRangeText(replacement, lineStart, lineEnd, "end");

                        content.selectionStart = start + indentSpaces;
                        content.selectionEnd = end + (lines.length * indentSpaces);
                    } else {
                        // single cursor or single line selection indent
                        const spaces = " ".repeat(indentSpaces);
                        content.setRangeText(spaces, start, end, "end");
                    }
                }

                content.dispatchEvent(new Event("input", { bubbles: true }));
                return;
            }

            if (event.key === "Enter") {
                const start = content.selectionStart;
                const end = content.selectionEnd;
                const text = content.value;

                const textBefore = text.substring(0, start);
                const textAfter = text.substring(end);

                const beforeMatch = textBefore.match(/\{[ \t]*$/);
                const afterMatch = textAfter.match(/^[ \t]*\}/);

                if (beforeMatch && afterMatch) {
                    event.preventDefault();

                    const openBraces = (textBefore.match(/\{/g) || []).length;
                    const closeBraces = (textBefore.match(/\}/g) || []).length;
                    const level = Math.max(1, openBraces - closeBraces);

                    const contentIndent = " ".repeat(level * indentSpaces);
                    const closingIndent = " ".repeat(Math.max(0, level - 1) * indentSpaces);

                    const replaceStart = start - (beforeMatch[0].length - 1);
                    const replaceEnd = end + (afterMatch[0].length - 1);

                    const replacement = "\n" + contentIndent + "\n" + closingIndent;
                    content.setRangeText(replacement, replaceStart, replaceEnd, "end");

                    const newCursorPos = replaceStart + 1 + contentIndent.length;
                    content.selectionStart = newCursorPos;
                    content.selectionEnd = newCursorPos;

                    content.dispatchEvent(new Event("input", { bubbles: true }));
                    return;
                }

                const lineBeforeCursor = textBefore.substring(textBefore.lastIndexOf("\n") + 1);
                const leadingSpacesMatch = lineBeforeCursor.match(/^[ \t]+/);
                if (leadingSpacesMatch) {
                    event.preventDefault();
                    const indent = leadingSpacesMatch[0];
                    const replacement = "\n" + indent;
                    content.setRangeText(replacement, start, end, "end");

                    const newCursorPos = start + replacement.length;
                    content.selectionStart = newCursorPos;
                    content.selectionEnd = newCursorPos;

                    content.dispatchEvent(new Event("input", { bubbles: true }));
                    return;
                }
            }
        });
    }

    function enableWysiwygMarkdown(editorCard: HTMLDivElement) {
        const content = editorCard.querySelector<HTMLDivElement>('.content[contenteditable="true"]');
        const hiddenInput = editorCard.querySelector<HTMLInputElement>('input.data-card');

        if (!content || !hiddenInput) return;

        // enter key reset handling
        content.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && !e.shiftKey) {
                // wait for the browser to create the new line
                setTimeout(() => {
                    const selection = window.getSelection();
                    if (!selection || !selection.focusNode) return;

                    // Den neu erstellten DIV-Block finden
                    const node = selection.focusNode;
                    const block = node.nodeType === Node.TEXT_NODE ? node.parentElement?.closest("div") : (node as HTMLElement).closest?.("div");

                    if (block && block !== content) {
                        // delete all inherited tags if the line is completly empty (besides hidden space characters)
                        const text = block.textContent?.replace(/\u200B/g, '').trim();
                        if (!text) {
                            // reset the line to pure text
                            block.innerHTML = "<br>";

                            const range = document.createRange();
                            range.selectNodeContents(block);
                            range.collapse(true);
                            selection.removeAllRanges();
                            selection.addRange(range);
                        }
                    }
                }, 0);
            }
        });

        const renderMarkdownToHtml = (md: string) => {
            const escaped = md.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
            let html = escaped
                .replace(/^######\s+(.+)$/gm, '<h6>$1</h6>')
                .replace(/^#####\s+(.+)$/gm, '<h5>$1</h5>')
                .replace(/^####\s+(.+)$/gm, '<h4>$1</h4>')
                .replace(/^###\s+(.+)$/gm, '<h3>$1</h3>')
                .replace(/^##\s+(.+)$/gm, '<h2>$1</h2>')
                .replace(/^#\s+(.+)$/gm, '<h1>$1</h1>')
                .replace(/^&gt;\s+(.+)$/gm, '<blockquote>$1</blockquote>')
                .replace(/^-{3,}$/gm, '<hr>')
                .replace(/^(\s*)-\s+(.+)$/gm, (match, spaces, text) => {
                    const depth = Math.floor(spaces.length / 4);
                    const ulOpen = '<ul>'.repeat(depth + 1);
                    const ulClose = '</ul>'.repeat(depth + 1);
                    return `${ulOpen}<li>${text}</li>${ulClose}`;
                })
                .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
                .replace(/__(.+?)__/g, '<b>$1</b>')
                .replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, '<i>$1</i>')
                .replace(/(?<!_)_(?!_)(.+?)(?<!_)_(?!_)/g, '<i>$1</i>')
                .replace(/~~(.+?)~~/g, '<del>$1</del>')
                .replace(/`(.+?)`/g, '<code>$1</code>')
                // only links that open a page - no javascript: or data: urls
                .replace(/\[(.+?)\]\((.+?)\)/g, (_match, text, url) => /^(https?:|mailto:|\/|#)/i.test(url)
                    ? `<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`
                    : text);

            html = html.replace(/<\/ul>\s*<ul>/g, '');
            html = html.replace(/(<\/(h[1-6]|ul|ol|blockquote)>)[ \t]*\n/g, '$1');
            html = html.replace(/\n[ \t]*(<(h[1-6]|ul|ol|blockquote)>)/g, '$1');
            html = html.replace(/(<hr\s*\/?>)[ \t]*\n/g, '$1');
            html = html.replace(/\n[ \t]*(<hr\s*\/?>)/g, '$1');
            return html.replace(/\n/g, '<br>');
        };

        const syncToMarkdown = () => {
            const clone = content.cloneNode(true) as HTMLDivElement;
            // the browser writes attributes into what it edits (e.g. <h1 style="font-family: …"> when two lines are
            // joined, <span style="…"> when text is pasted) - the conversion below only knows the plain tags, so
            // every attribute but the target of a link is dropped and spans and fonts are unwrapped
            for (const element of clone.querySelectorAll<HTMLElement>("*")) {
                for (const attribute of [...element.attributes]) {
                    if (!(element.tagName === "A" && attribute.name === "href")) {
                        element.removeAttribute(attribute.name);
                    }
                }
            }
            for (const element of clone.querySelectorAll("span, font")) {
                element.replaceWith(...element.childNodes);
            }
            const listItems = clone.querySelectorAll('li');

            listItems.forEach(li => {
                let depth = -1;
                let current = li.parentElement;
                while (current && current !== clone) {
                    if (current.tagName === 'UL' || current.tagName === 'OL') depth++;
                    current = current.parentElement;
                }
                const indentSpaces = '    '.repeat(Math.max(0, depth));
                li.innerHTML = `${indentSpaces}- ${li.innerHTML}`;
            });

            // Bei Heading/Blockquote/Trenner direkt gefolgt von einem <div>: dessen eigenes
            // führendes \n reicht als Trennung aus, sonst würde sich die Leerzeile verdoppeln.
            // Nur wenn danach kein <div> folgt (z.B. am Ende oder vor einem weiteren Block-Tag),
            // wird ein eigenes \n angehängt, damit die Blöcke beim Rendern nicht verschmelzen.
            let md = clone.innerHTML
                .replace(/<h([1-6])>(.*?)<\/h\1>(?=<div>)/gi, (_match, level, text) => '#'.repeat(Number(level)) + ' ' + text)
                .replace(/<h([1-6])>(.*?)<\/h\1>/gi, (_match, level, text) => '#'.repeat(Number(level)) + ' ' + text + '\n')
                .replace(/<blockquote>(.*?)<\/blockquote>(?=<div>)/gi, '> $1')
                .replace(/<blockquote>(.*?)<\/blockquote>/gi, '> $1\n')
                .replace(/<hr\s*\/?>(?=<div>)/gi, '---')
                .replace(/<hr\s*\/?>/gi, '---\n')
                .replace(/<li>(.*?)<\/li>/gi, '$1\n')
                .replace(/<\/?(ul|ol)>/gi, '')
                .replace(/<(b|strong)>(.*?)<\/\1>/gi, '**$2**')
                .replace(/<(i|em)>(.*?)<\/\1>/gi, '*$2*')
                .replace(/<(del|s)>(.*?)<\/\1>/gi, '~~$2~~')
                .replace(/<code>(.*?)<\/code>/gi, '`$1`')
                .replace(/<a href="(.*?)".*?>(.*?)<\/a>/gi, '[$2]($1)')
                .replace(/<br\s*\/?>\s*<\/div>/gi, '</div>')
                .replace(/<div>\s*<\/div>/gi, '\n')
                .replace(/<div>(.*?)<\/div>/gi, '\n$1')
                .replace(/<br\s*\/?>/gi, '\n')
                .replace(/&nbsp;/gi, ' ')
                // a tag the conversion does not know (e.g. <u>) keeps its text only - markdown holds no html
                .replace(/<[^>]+>/g, '')
                // the text as typed - renderMarkdownToHtml escapes it again
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .replace(/&quot;/g, '"')
                .replace(/&amp;/g, '&');

            hiddenInput.value = md.trim();
        };

        if (hiddenInput.value) {
            content.innerHTML = renderMarkdownToHtml(hiddenInput.value);
        }

        content.addEventListener('input', () => {
            const selection = window.getSelection();
            if (!selection || !selection.focusNode || !content.contains(selection.focusNode)) {
                syncToMarkdown();
                content.innerHTML = renderMarkdownToHtml(hiddenInput.value);
                return;
            }

            const node = selection.focusNode;

            if (node.nodeType === Node.TEXT_NODE) {
                const text = node.textContent || '';
                const parent = node.parentElement;

                if (parent && parent !== content && parent.tagName !== 'DIV') {
                    const tagName = parent.tagName;
                    const textContent = parent.textContent || '';
                    let charsToRemove = 0;

                    if ((tagName === 'B' || tagName === 'STRONG') && (textContent.endsWith('**') || textContent.endsWith('__'))) charsToRemove = 2;
                    else if ((tagName === 'I' || tagName === 'EM') && (textContent.endsWith('*') || textContent.endsWith('_')) && !textContent.endsWith('**') && !textContent.endsWith('__')) charsToRemove = 1;
                    else if (tagName === 'DEL' && textContent.endsWith('~~')) charsToRemove = 2;
                    else if (tagName === 'CODE' && textContent.endsWith('`')) charsToRemove = 1;

                    if (charsToRemove > 0) {
                        parent.textContent = textContent.slice(0, -charsToRemove);

                        const spaceNode = document.createTextNode('\u200B');
                        parent.parentNode?.insertBefore(spaceNode, parent.nextSibling);

                        const range = document.createRange();
                        range.setStartAfter(spaceNode);
                        range.collapse(true);
                        selection.removeAllRanges();
                        selection.addRange(range);

                        syncToMarkdown(); return;
                    }
                }

                let blockElement: HTMLElement | null = parent;
                let elementToReplace: Node = node;

                while (blockElement && blockElement !== content && blockElement.tagName !== 'DIV' && blockElement.tagName !== 'P' && !/^H[1-6]$/.test(blockElement.tagName) && blockElement.tagName !== 'LI') {
                    // remember the highest element before the block
                    elementToReplace = blockElement;
                    blockElement = blockElement.parentElement;
                }

                if (blockElement) {
                    const blockText = (blockElement === content ? elementToReplace.textContent : blockElement.textContent) || '';

                    const headingMatch = blockText.match(/^(#{1,6})\s+(.+)/);
                    const quoteMatch = blockText.match(/^>\s+(.+)/);
                    const listMatch = blockText.match(/^(\s*)-\s+(.+)/);
                    const hrMatch = blockText.match(/^-{3,}$/);

                    const targetToReplace = blockElement === content ? elementToReplace : blockElement;
                    const parentOfTarget = blockElement === content ? content : blockElement.parentElement;

                    if (headingMatch && parentOfTarget) {
                        const level = headingMatch[1]!.length;
                        replaceWithBlockElement(`h${level}`, headingMatch[2]!, targetToReplace, parentOfTarget, selection);
                        syncToMarkdown(); return;
                    }
                    else if (quoteMatch && parentOfTarget) {
                        replaceWithBlockElement('blockquote', quoteMatch[1]!, targetToReplace, parentOfTarget, selection);
                        syncToMarkdown(); return;
                    }
                    else if (hrMatch && parentOfTarget) {
                        const hr = document.createElement('hr');
                        parentOfTarget.replaceChild(hr, targetToReplace);

                        const range = document.createRange();
                        if (hr.nextSibling) {
                            range.setStartAfter(hr);
                        } else {
                            // divider is the last element, set cursor to next line
                            const newLine = document.createElement('div');
                            newLine.innerHTML = '<br>';
                            hr.after(newLine);
                            range.selectNodeContents(newLine);
                        }
                        range.collapse(true);
                        selection.removeAllRanges();
                        selection.addRange(range);

                        syncToMarkdown(); return;
                    }
                    else if (listMatch && parentOfTarget) {
                        const depth = Math.floor((listMatch[1] || '').length / 4);

                        let topElement = document.createElement('ul');
                        let currentUl = topElement;
                        for (let i = 0; i < depth; i++) {
                            const newUl = document.createElement('ul');
                            currentUl.appendChild(newUl);
                            currentUl = newUl;
                        }
                        const li = document.createElement('li');
                        li.textContent = listMatch[2] ?? "";
                        currentUl.appendChild(li);

                        parentOfTarget.replaceChild(topElement, targetToReplace);

                        const range = document.createRange();
                        range.selectNodeContents(li);
                        range.collapse(false);
                        selection.removeAllRanges();
                        selection.addRange(range);

                        syncToMarkdown(); return;
                    }
                }

                const inlineRules = [
                    { regex: /\*\*(.+?)\*\*/, tag: 'b' },
                    { regex: /__(.+?)__/, tag: 'b' },
                    { regex: /(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/, tag: 'i' },
                    { regex: /(?<!_)_(?!_)(.+?)(?<!_)_(?!_)/, tag: 'i' },
                    { regex: /~~(.+?)~~/, tag: 'del' },
                    { regex: /`(.+?)`/, tag: 'code' }
                ];

                for (const rule of inlineRules) {
                    const match = text.match(rule.regex);
                    if (match) {
                        replaceInlineElement(rule.tag, match[0], match[1]!, node, selection);
                        syncToMarkdown(); return;
                    }
                }

                const linkMatch = text.match(/\[(.+?)\]\((.+?)\)/);
                if (linkMatch) {
                    const matchText = linkMatch[0];
                    const linkText = linkMatch[1];
                    const linkUrl = linkMatch[2];

                    const range = selection.getRangeAt(0);
                    const matchIndex = text.indexOf(matchText);

                    range.setStart(node, matchIndex);
                    range.setEnd(node, matchIndex + matchText.length);
                    range.deleteContents();

                    const aElement = document.createElement('a');
                    aElement.textContent = linkText ?? "";
                    aElement.href = linkUrl ?? "";
                    aElement.target = '_blank';
                    aElement.rel = 'noopener noreferrer';

                    range.insertNode(aElement);
                    range.setStartAfter(aElement);
                    range.collapse(true);
                    selection.removeAllRanges();
                    selection.addRange(range);

                    syncToMarkdown(); return;
                }
            }

            syncToMarkdown();
        });

        function replaceWithBlockElement(tagName: string, innerText: string, node: Node, parent: HTMLElement | null, selection: Selection) {
            const element = document.createElement(tagName);
            element.textContent = innerText;
            if (parent) {
                parent.replaceChild(element, node);
            } else if (node.parentNode) {
                node.parentNode.replaceChild(element, node);
            }
            const range = document.createRange();
            range.selectNodeContents(element);
            range.collapse(false);
            selection.removeAllRanges();
            selection.addRange(range);
        }

        function replaceInlineElement(tagName: string, matchText: string, innerText: string, node: Node, selection: Selection) {
            const text = node.textContent || '';
            const range = selection.getRangeAt(0);

            const cursorOffset = range.startOffset;
            const matchIndex = text.indexOf(matchText);

            range.setStart(node, matchIndex);
            range.setEnd(node, matchIndex + matchText.length);
            range.deleteContents();

            const element = document.createElement(tagName);
            element.textContent = innerText;
            range.insertNode(element);

            const prefixLength = (matchText.length - innerText.length) / 2;
            const isCursorInside = cursorOffset > matchIndex && cursorOffset < matchIndex + matchText.length;

            if (isCursorInside) {
                const innerCursorPos = cursorOffset - matchIndex - prefixLength;
                const clampedPos = Math.max(0, Math.min(innerText.length, innerCursorPos));

                if (!element.firstChild) {
                    element.appendChild(document.createTextNode(''));
                }
                range.setStart(element.firstChild!, clampedPos);
            } else {
                const spaceNode = document.createTextNode('\u200B');
                element.parentNode?.insertBefore(spaceNode, element.nextSibling);
                range.setStartAfter(spaceNode);
            }

            range.collapse(true);
            selection.removeAllRanges();
            selection.addRange(range);
        }
    }

    /**
     * 
     */
    function enableWysiwygAutoReplace(editorElement: HTMLDivElement, indentSpaces: number = 4) {
        const content = editorElement.querySelector<HTMLDivElement>('.content[contenteditable="true"]');
        if (!content) return;

        content.addEventListener("keydown", (e) => {
            const event = e as KeyboardEvent;

            if (event.key === "Tab") {
                // Verhindert in jedem Fall den Fokus-Verlust aus dem Editor
                event.preventDefault();

                const selection = window.getSelection();
                if (!selection || selection.rangeCount === 0) return;

                const node = selection.focusNode;
                if (!node) return;

                // Prüfen, ob sich der Cursor innerhalb eines Listenelements (<li>) befindet
                const parentElement = node.nodeType === Node.TEXT_NODE ? node.parentElement : node as HTMLElement;
                const closestLi = parentElement?.closest('li');

                // Sicherstellen, dass das gefundene <li> auch wirklich Teil unseres Editors ist
                const isInsideList = closestLi && content.contains(closestLi);

                if (isInsideList) {
                    // Listen-Logik (verschachtelt die Liste eine Ebene tiefer oder holt sie zurück)
                    if (!event.shiftKey) {
                        document.execCommand('indent', false);
                    } else {
                        document.execCommand('outdent', false);
                    }
                }
                else if (!event.shiftKey) {
                    // Reguläre Text-Logik (fügt Leerzeichen ein)
                    const range = selection.getRangeAt(0);
                    range.deleteContents();

                    const spaces = " ".repeat(indentSpaces);
                    const textNode = document.createTextNode(spaces);

                    range.insertNode(textNode);
                    range.setStartAfter(textNode);
                    range.collapse(true);

                    selection.removeAllRanges();
                    selection.addRange(range);
                }
                else if (event.shiftKey) {
                    let blockElement: HTMLElement | null = node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as HTMLElement);
                    while (blockElement && blockElement !== content && blockElement.parentElement !== content && blockElement.tagName !== 'DIV' && blockElement.tagName !== 'P' && !/^H[1-6]$/.test(blockElement.tagName)) {
                        blockElement = blockElement.parentElement;
                    }

                    const targetNode = (blockElement && blockElement !== content ? blockElement : node) as HTMLElement;

                    const findFirstTextNode = (n: Node): Text | null => {
                        if (n.nodeType === Node.TEXT_NODE) return n as Text;
                        for (let i = 0; i < n.childNodes.length; i++) {
                            const res = findFirstTextNode(n.childNodes[i]!);
                            if (res) return res;
                        }
                        return null;
                    };

                    const firstText = findFirstTextNode(targetNode);
                    if (firstText && firstText.textContent) {
                        const rawText = firstText.textContent;
                        let removeCount = 0;
                        while (removeCount < indentSpaces && (rawText[removeCount] === ' ' || rawText[removeCount] === '\u00A0')) {
                            removeCount++;
                        }
                        if (removeCount > 0) {
                            firstText.textContent = rawText.slice(removeCount);
                        }
                    }
                }

                content.dispatchEvent(new Event("input", { bubbles: true }));
            }
        });
    }

    /**
     * 
     */
    function enableWysiwygAutoCloseTags(editorElement: HTMLDivElement) {
        const content = editorElement.querySelector<HTMLDivElement>('.content[contenteditable="true"]');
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
                "`": "`",
                "*": "*",
                "_": "_"
            };

            const closingChar = closingPairs[event.data];
            if (!closingChar) return;

            const selection = window.getSelection();
            if (!selection || selection.rangeCount === 0) return;

            const node = selection.focusNode;
            if (!node || node.nodeType !== Node.TEXT_NODE) return;

            isAutoClosing = true;

            const offset = selection.focusOffset;
            const text = node.textContent || '';

            node.textContent = text.slice(0, offset) + closingChar + text.slice(offset);

            // places cursor in between auto closed tags
            const range = document.createRange();
            range.setStart(node, offset);
            range.setEnd(node, offset);
            selection.removeAllRanges();
            selection.addRange(range);

            content.dispatchEvent(new Event("input", { bubbles: true }));

            isAutoClosing = false;
        });
    }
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
 * renders mermaid content as svg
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
            const { svg } = await mermaid.render(id, definition, preview);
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

/** the editors that are initialized - an editor a refresh renders anew is a new element, so it is initialized again */
const editorInitialized = new WeakSet<HTMLDivElement>();

/**
 * initializes every editor of the page that is not initialized yet. the module is loaded once (the browser runs a
 * module only once per url, and the scripts of a refresh do not run at all), so it looks for new editors itself - on
 * load, after a refresh and after an async block arrived
 */
function initializeEditors() {
    for (const editor of document.querySelectorAll<HTMLDivElement>(".editor")) {
        if (editorInitialized.has(editor)) {
            continue;
        }
        editorInitialized.add(editor);
        initializeEditor(editor).catch((error) => console.error(error));
    }
}

/**
 * new editors of a refresh or an async block - the module may run before the runtime (/@hubsome/main.js), which is
 * included after the partial input/editor, so the events are registered once the runtime is there. every deferred and
 * module script has run by DOMContentLoaded
 */
function registerRefresh() {
    if (!window.hubsome) {
        console.error("editor: the runtime (window.hubsome) is missing, editors of a refresh are not initialized");
        return;
    }
    window.hubsome.on("refresh", initializeEditors);
    window.hubsome.on("render-async", initializeEditors);
}

initializeEditors();
if (window.hubsome) {
    registerRefresh();
} else {
    document.addEventListener("DOMContentLoaded", registerRefresh, { once: true });
}
