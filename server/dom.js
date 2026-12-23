/*
 * Page factice : juste assez de DOM pour charger app.js dans Node.
 *
 * Le serveur exécute le même fichier de règles que le navigateur. app.js touche
 * à la page en dehors des règles (boutons, fenêtres, fiches) : ces éléments
 * acceptent tout et ne font rien. Aucune règle ne doit dépendre d'eux.
 */
"use strict";

class FakeClassList {
  add() {} remove() {} toggle() { return false; } contains() { return false; } replace() { return false; }
}

class FakeElement {
  constructor(tag) {
    this.tagName = String(tag || "div").toUpperCase();
    this.classList = new FakeClassList();
    this.dataset = {};
    this.style = { setProperty() {}, removeProperty() {}, getPropertyValue() { return ""; } };
    this.children = [];
    this.childNodes = [];
    this.options = [];
    this.value = "";
    this.textContent = "";
    this.innerHTML = "";
    this.checked = false;
    this.disabled = false;
    this.hidden = false;
    this.open = false;
    this.firstChild = null;
    this.parentNode = null;
  }
  appendChild(c) { return c; }
  append() {} prepend() {} before() {} after() {} remove() {} replaceChildren() {} replaceWith() {}
  insertBefore(c) { return c; }
  removeChild(c) { return c; }
  insertAdjacentHTML() {}
  setAttribute() {} removeAttribute() {} getAttribute() { return null; } hasAttribute() { return false; }
  addEventListener() {} removeEventListener() {} dispatchEvent() { return true; }
  querySelector() { return new FakeElement(); }
  querySelectorAll() { return []; }
  closest() { return null; } contains() { return false; } matches() { return false; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 }; }
  focus() {} blur() {} click() {} select() {} scrollIntoView() {} showModal() {} close() {} show() {}
  getContext() { return null; }
  animate() { return { cancel() {}, finished: Promise.resolve() }; }
}

function createPage(settings) {
  const store = new Map(Object.entries(settings || {}));
  const byId = new Map();
  const document = {
    body: new FakeElement("body"),
    documentElement: new FakeElement("html"),
    head: new FakeElement("head"),
    activeElement: null,
    hidden: false,
    readyState: "complete",
    getElementById(id) {
      if (!byId.has(id)) byId.set(id, new FakeElement());
      return byId.get(id);
    },
    querySelector() { return new FakeElement(); },
    querySelectorAll() { return []; },
    createElement(tag) { return new FakeElement(tag); },
    createElementNS(ns, tag) { return new FakeElement(tag); },
    createTextNode() { return new FakeElement("#text"); },
    createDocumentFragment() { return new FakeElement("#fragment"); },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
    execCommand() { return false; }
  };
  return {
    document,
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { store.set(k, String(v)); },
      removeItem: (k) => { store.delete(k); }
    },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } },
    Image: class extends FakeElement {},
    Audio: class { play() { return Promise.resolve(); } pause() {} },
    location: { host: "", protocol: "https:", href: "", search: "", hash: "", reload() {} },
    navigator: { userAgent: "luxeria-server", maxTouchPoints: 0 },
    history: { replaceState() {} },
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} })
  };
}

module.exports = { createPage, FakeElement };
