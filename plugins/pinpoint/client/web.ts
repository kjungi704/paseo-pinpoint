import { Platform } from "react-native";

type Box = { top: number; bottom: number; left: number; right: number; width: number };
type Element = {
  parentElement: Element | null;
  readonly isConnected: boolean;
  getClientRects(): ArrayLike<Box>;
  textContent: string;
  value: string;
  style: { top: string; left: string; setProperty(name: string, value: string): void };
  closest(selector: string): Element | null;
  querySelector(selector: string): Element | null;
  querySelectorAll(selector: string): ArrayLike<Element>;
  getAttribute(name: string): string | null;
  removeAttribute(name: string): void;
  setAttribute(name: string, value: string): void;
  append(...children: Element[]): void;
  remove(): void;
  focus(): void;
  getBoundingClientRect(): Box;
  addEventListener(name: string, listener: Listener): void;
};
type Listener = (event: { target: Element | null; key?: string; metaKey?: boolean; isComposing?: boolean; preventDefault(): void }) => void;
type Selection = {
  isCollapsed: boolean;
  rangeCount: number;
  toString(): string;
  getRangeAt(index: number): {
    startContainer: { nodeType: number; parentElement: Element | null };
    endContainer: { nodeType: number; parentElement: Element | null };
    getBoundingClientRect(): Box;
  };
};
declare const document: {
  body: Element;
  head: Element;
  createElement(tag: string): Element;
  getSelection(): Selection | null;
  addEventListener(name: string, listener: Listener, capture?: boolean): void;
  removeEventListener(name: string, listener: Listener, capture?: boolean): void;
};
declare const MutationObserver: new (callback: () => void) => {
  observe(target: Element, options: { childList: boolean; subtree?: boolean; attributes?: boolean; attributeFilter?: string[] }): void;
  disconnect(): void;
};
declare const location: { href: string };
declare const innerWidth: number;
declare const innerHeight: number;

export const markerPrefix = "pinpoint-agent:";
const marker = `[data-testid^="${markerPrefix}"]`;
const reply = '[data-testid="assistant-message"]';
const popup = "[data-pinpoint-popup]";

function findAgent(element: Element): string | undefined {
  for (let pane = element.parentElement; pane && pane !== document.body; pane = pane.parentElement) {
    const markers = pane.querySelectorAll(marker);
    if (markers.length > 1) return;
    if (markers.length === 1) return markers[0].getAttribute("data-testid")?.slice(markerPrefix.length);
  }
}

export function installSelection(add: (agentId: string, quote: string, question: string) => boolean) {
  if (Platform.OS !== "web" || typeof document === "undefined") return () => {};
  const style = document.createElement("style");
  style.textContent = `
    body:has(> [data-cp-select][data-pinpoint-integrated]) >
      [data-cp-select]:not([data-pinpoint-integrated]) { visibility: hidden; }
    [data-cp-select][data-pinpoint-integrated] {
      width: max-content; max-width: calc(100vw - 16px); box-sizing: border-box;
      translate: min(0px, calc(100vw - var(--pinpoint-menu-right, 0px) - 8px)) 0;
      isolation: isolate; z-index: 10002;
    }
    [data-cp-select] > [data-pinpoint-trigger] ~ [data-pinpoint-trigger] { display: none; }
    [data-cp-select][data-pinpoint-integrated] > button {
      appearance: none; box-shadow: none; border: 0; background: transparent;
    }
    [data-cp-select][data-pinpoint-integrated] > button:hover,
    [data-cp-select][data-pinpoint-integrated] > button:focus-visible {
      background: color-mix(in srgb, currentColor 12%, transparent);
    }
    ${popup} { position: fixed; z-index: 10001; display: grid; gap: 8px;
      box-sizing: border-box; max-width: calc(100vw - 16px); padding: 6px;
      border: 1px solid var(--colors-border, #555); border-radius: 8px;
      background: var(--colors-surface2, #252525); color: var(--colors-foreground, #eee);
      box-shadow: 0 4px 16px #0005; font: 13px system-ui; }
    ${popup}[data-editor] { width: 320px; padding: 12px; }
    ${popup} blockquote { margin: 0; padding-left: 8px; border-left: 2px solid;
      white-space: pre-wrap; overflow-wrap: anywhere; max-height: 65px; overflow: auto; }
    ${popup} textarea { font: inherit; color: inherit; background: var(--colors-surface1, #202020);
      border: 1px solid var(--colors-border, #777); border-radius: 5px; padding: 8px; resize: vertical; }
    ${popup} button { cursor: pointer; color: inherit; font: inherit; background: transparent;
      border: 1px solid var(--colors-border, #777); border-radius: 5px; padding: 4px 8px; }
    ${popup} button:hover, ${popup} button:focus-visible { background: var(--colors-surface3, #454545); }
    ${popup} button[data-pinpoint-save] { color: #fff; background: #167548; border-color: #167548; }
    ${popup} button[data-pinpoint-save]:hover,
    ${popup} button[data-pinpoint-save]:focus-visible { background: #125e3a; }
    ${popup} footer { display: flex; gap: 8px; justify-content: flex-end; }
  `;
  document.head.append(style);
  let surface: Element | undefined;
  let editing = false;
  let menu: Element | null = null;
  let menuButton: Element | undefined;
  let editorObserver: InstanceType<typeof MutationObserver> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function hide() {
    editorObserver?.disconnect();
    editorObserver = undefined;
    if (menuButton) {
      menuButton.remove();
      menu?.removeAttribute("data-pinpoint-integrated");
    }
    menuButton = undefined;
    surface?.remove();
    surface = undefined;
    editing = false;
  }

  function place(element: Element, box: Box) {
    const { width, top, bottom } = element.getBoundingClientRect();
    element.style.left = `${Math.max(8, Math.min(box.left, innerWidth - width - 8))}px`;
    element.style.top = `${Math.max(8, Math.min(box.bottom + 8, innerHeight - (bottom - top) - 8))}px`;
  }

  function button(label: string, action: () => void) {
    const element = document.createElement("button");
    element.setAttribute("type", "button");
    element.textContent = label;
    element.addEventListener("click", action);
    return element;
  }

  function show() {
    if (editing) return;
    const hostMenu = document.body.querySelector("[data-cp-select]:not([data-cp-leaving])");
    if (hostMenu === menu && menuButton) return;
    hide();
    menu = hostMenu;
    if (!menu || menu.querySelector("[data-pinpoint-trigger]")) return;
    const selection = document.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount !== 1) return;
    const quote = selection.toString().trim();
    if (!quote) return;
    const range = selection.getRangeAt(0);
    const message = (node: typeof range.startContainer) =>
      (node.nodeType === 1 ? node as unknown as Element : node.parentElement)?.closest(reply);
    const container = message(range.startContainer);
    if (!container || container !== message(range.endContainer)) return;
    const agentId = findAgent(container);
    if (!agentId) return;

    const box = range.getBoundingClientRect();
    const panel = document.createElement("div");
    panel.setAttribute("data-pinpoint-popup", "");
    const trigger = button("Pinpoint", () => {
      editing = true;
      const originalRoute = location.href;
      function originalReplyIsVisible() {
        return originalRoute === location.href && container!.isConnected &&
          container!.getClientRects().length > 0;
      }
      editorObserver = new MutationObserver(() => {
        if (!originalReplyIsVisible()) hide();
      });
      editorObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["hidden", "style", "class", "aria-hidden"],
      });
      menuButton?.remove();
      menu?.removeAttribute("data-pinpoint-integrated");
      menuButton = undefined;
      document.body.append(panel);
      surface = panel;
      panel.setAttribute("data-editor", "");
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-label", "Pinpoint question");
      const preview = document.createElement("blockquote");
      preview.textContent = quote;
      const input = document.createElement("textarea");
      input.setAttribute("aria-label", "Question about the selected passage");
      input.setAttribute("placeholder", "Ask about this passage…");
      input.setAttribute("rows", "3");
      const error = document.createElement("span");
      error.setAttribute("role", "alert");
      const footer = document.createElement("footer");
      const save = () => {
        const question = input.value.trim();
        if (!question) return input.focus();
        if (!originalReplyIsVisible()) return hide();
        try {
          if (!add(agentId, quote, question)) {
            error.textContent = "This chat’s composer is unavailable. Reopen the chat and try again.";
            return input.focus();
          }
          hide();
        } catch {
          error.textContent = "Could not add the question. Try again.";
          input.focus();
        }
      };
      input.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" || !event.metaKey || event.isComposing) return;
        event.preventDefault();
        save();
      });
      const saveButton = button("Add question", save);
      saveButton.setAttribute("data-pinpoint-save", "");
      saveButton.setAttribute("aria-keyshortcuts", "Meta+Enter");
      footer.append(button("Cancel", hide), saveButton);
      panel.append(preview, input, error, footer);
      place(panel, box);
      input.focus();
    });
    trigger.setAttribute("data-pinpoint-trigger", "");
    trigger.addEventListener("mousedown", (event) => event.preventDefault());
    menuButton = trigger;
    menu.append(trigger);
    menu.style.setProperty("--pinpoint-menu-right", `${menu.getBoundingClientRect().right}px`);
    menu.setAttribute("data-pinpoint-integrated", "");
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(show, 0);
  }
  const inside = (event: Parameters<Listener>[0]) => !!event.target?.closest?.(`${popup}, [data-pinpoint-trigger]`);
  // Chat Polish creates its toolbar on its own mouseup timer.
  const observer = new MutationObserver(() => {
    if (document.body.querySelector("[data-cp-select]:not([data-cp-leaving])") !== menu) show();
  });
  observer.observe(document.body, { childList: true });
  const listeners: Array<[string, Listener, boolean?]> = [
    ["mouseup", (event) => { if (!inside(event) && !editing) schedule(); }],
    ["pointerdown", (event) => { if (!inside(event)) hide(); }, true],
    ["keyup", (event) => {
      if (event.key === "Escape") hide();
      else if (!editing && !inside(event)) schedule();
    }],
    ["selectionchange", () => {
      if (!editing && document.getSelection()?.isCollapsed) hide();
    }],
    ["scroll", () => { if (!editing) hide(); }, true],
  ];
  for (const [type, callback, capture] of listeners) document.addEventListener(type, callback, capture);
  return () => {
    observer.disconnect();
    clearTimeout(timer);
    for (const [type, callback, capture] of listeners) document.removeEventListener(type, callback, capture);
    hide();
    style.remove();
  };
}
