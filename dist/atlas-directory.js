import {fieldGuide} from "./field-guide.js";
import {savedPlaces} from "./saved-places.js";
import "./native-scroll.js";
import { chapters, collections, scaleStops, contentsPage, collectionsPage } from "./atlas-destinations.js";
import { icon } from "./icons.js";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
function element(tag, className, label) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (label) node.textContent = label;
  return node;
}
function glyph(name) {
  const mark = element("i");
  mark.setAttribute("aria-hidden", "true");
  mark.innerHTML = icon(name);
  return mark;
}
function button(label, action, className = "atlas-button") {
  const node = element("button", className, label);
  node.type = "button";
  node.onclick = action;
  return node;
}
function link(label, href, className) {
  const node = element("a", className, label);
  node.href = href;
  return node;
}
// One prompt belongs to the page, even when Contents is closed and rebuilt.
// Consume it before awaiting Chrome so rapid taps cannot reuse the same event.
function installation() {
  const standalone = matchMedia("(display-mode: standalone)");
  const action = button("Install app", request, "atlas-button atlas-install");
  action.prepend(glyph("install"));
  const status = element("p", "atlas-install-status");
  status.id = "atlas-install-status";
  status.setAttribute("role", "status");
  action.setAttribute("aria-describedby", status.id);
  let pending, busy = false, installed = !!navigator.standalone;

  function update(message = "") {
    const hide = installed || standalone.matches;
    if (hide && document.activeElement === action)
      (action.closest("dialog")?.querySelector(".atlas-close") ||
        document.querySelector(".atlas-switch a[aria-current=page]"))?.focus();
    action.hidden = hide;
    action.disabled = busy;
    status.textContent = hide ? "" : message;
  }
  function guidance() {
    return window.isSecureContext
      ? "Open your browser menu and choose Install app or Add to Home screen. If only a shortcut is offered, try a regular Chrome tab."
      : "Open Orbital Atlas over HTTPS in a regular browser tab to install it.";
  }
  async function request() {
    if (busy || installed || standalone.matches) return;
    if (!pending) return update(status.textContent ? "" : guidance());
    const prompt = pending;
    pending = null;
    busy = true;
    update("Confirm in your browser to install Orbital Atlas.");
    let message;
    try {
      const result = await prompt.prompt();
      const choice = result ?? await prompt.userChoice;
      message = choice?.outcome === "accepted"
        ? "Installation requested. Check your device for Orbital Atlas."
        : "Installation cancelled. " + guidance();
    } catch {
      message = guidance();
    } finally {
      busy = false;
      update(message);
    }
  }
  window.addEventListener("beforeinstallprompt", event => {
    if (installed || standalone.matches) return;
    event.preventDefault();
    pending = event;
    if (!busy) update(status.textContent ? "Select Install app to continue." : "");
  });
  window.addEventListener("appinstalled", () => {
    pending = null;
    installed = true;
    update();
  });
  standalone.addEventListener("change", () => update());
  update();
  return { action, status };
}
const install = installation();

function samePage(href) {
  const url = new URL(href, location.href);
  if (url.origin !== location.origin || url.pathname.replace(/index\.html$/, "") !== location.pathname.replace(/index\.html$/, "")) return false;
  return url.search === location.search && url.hash === location.hash || (url.hash === "#/explorer" && !location.hash);
}
function rows(entries, group = "atlas-links") {
  const list = element("ul", group);
  for (const { label, href, group: detail } of entries) {
    const item = element("li");
    const row = link(label, href);
    if (detail) row.append(element("small", "", detail));
    if (samePage(href)) row.setAttribute("aria-current", "page");
    row.append(glyph("forward"));
    item.append(row);
    list.append(item);
  }
  return list;
}

document.querySelector(".atlas-skip")?.addEventListener("click",event => {
  document.getElementById(event.currentTarget.dataset.skip)?.focus({preventScroll:true});
});

let overlay;
let searchModule;
function requestSearch(retry = false) {
  if (searchModule) return searchModule;
  // A rejected module URL remains in the document's module map.
  const url = new URL(import.meta.resolve?.("./atlas-search.js") ?? "./atlas-search.js", import.meta.url);
  if (retry) url.searchParams.set("retry", Date.now());
  return searchModule = import(url.href).catch((error) => {
    searchModule = undefined;
    throw error;
  });
}
function showLookup(mode, trigger) {
  if (overlay) {
    if (overlay.open) overlay.close();
    overlay.remove();
  }
  const dialog = element("dialog", mode === "contents" ? "atlas-dialog atlas-drawer" : "atlas-dialog atlas-quick");
  overlay = dialog;
  const heading = element("h2", "", mode === "contents" ? "Contents" : "Quick jump");
  heading.id = "atlas-dialog-title";
  dialog.setAttribute("aria-labelledby", heading.id);
  const header = element("header", "atlas-dialog-head");
  const close = button("Close", () => dismiss(), "atlas-close");
  close.prepend(glyph("close"));
  header.append(heading, close);
  const body = element("div", "atlas-dialog-body");
  dialog.append(header, body);
  document.body.append(dialog);
  let leaving = false;
  const dismiss = () => {
    if (leaving) return;
    leaving = true;
    if (reduced.matches) return dialog.close();
    dialog.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 125 })
      .finished.then(() => dialog.close(), () => dialog.close());
  };
  dialog.oncancel = (event) => {
    event.preventDefault();
    dismiss();
  };
  dialog.onclick = (event) => {
    if (event.target === dialog) return dismiss();
    const destination = event.target.closest("a[href]");
    if (!destination || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    dialog.close();
    if (destination.href === location.href) window.dispatchEvent(new Event("atlas:repeat-destination"));
  };
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (overlay === dialog) {
      overlay = null;
      if (trigger?.isConnected && !document.querySelector("dialog[open]") &&
          document.activeElement === document.body)
        trigger.focus({preventScroll:true});
    }
  }, { once: true });
  if (mode === "contents") {
    const shortcuts = element("nav", "atlas-shortcuts");
    shortcuts.append(link("Full contents", contentsPage), link("Collections", collectionsPage));
    const search = button("Quick jump", () => showLookup("search", trigger));
    search.prepend(glyph("search"));
    shortcuts.append(search);
    body.append(shortcuts);
    const sunlight = link("Follow sunlight · 5 stops","./cosmos.html#sun?journey=light","atlas-button");
    if (document.querySelector("#sky-stage") && !document.querySelector("dialog[open]:not(.atlas-dialog)")) {
      sunlight.onclick = event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        dialog.close();
        window.dispatchEvent(new CustomEvent("atlas:sunlight",{detail:trigger}));
      };
    }
    const actions = element("div", "atlas-actions");
    actions.append(sunlight, install.action);
    body.append(actions, install.status, savedPlaces(), fieldGuide());
    chapters.forEach(({ title, icon, entries }, index) => {
      const fold = element("details", "atlas-fold");
      const label = element("summary", "", title);
      label.prepend(glyph(icon));
      fold.append(label, rows(entries));
      fold.open = entries.some(({ href }) => samePage(href)) || (!location.hash && index === 0);
      body.append(fold);
    });
  } else buildSearch(body);
  dialog.showModal();
  if (mode === "search") dialog.querySelector("input").focus();
}
function buildSearch(body) {
  const input = element("input", "atlas-search");
  input.type = "search";
  input.placeholder = "Section, object or catalog number";
  input.autocomplete = "off";
  input.setAttribute("aria-label", "Search the atlas");
  const filter = element("select");
  filter.setAttribute("aria-label", "Filter results");
  filter.append(new Option("All categories", "All"));
  const field = element("div", "atlas-search-field");
  field.append(input, filter);
  const status = element("p", "atlas-result-state");
  status.setAttribute("aria-live", "polite");
  const area = element("div");
  area.id = "atlas-search-results";
  area.setAttribute("role","region");
  area.setAttribute("aria-label","Matching destinations");
  input.setAttribute("aria-controls",area.id);
  status.id = "atlas-count";
  status.setAttribute("aria-atomic","true");
  input.setAttribute("aria-describedby",status.id);
  area.addEventListener("keydown", event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || event.isComposing) return;
    const links = [...area.querySelectorAll("a")];
    const i = links.indexOf(event.target);
    if (i < 0 || !["ArrowDown","ArrowUp","Home","End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? links.length-1 :
      event.key === "ArrowUp" ? i-1 : Math.min(i+1,links.length-1);
    (links[next] || input).focus();
  });
  const next = button("Show more", () => {
    const firstNew = limit;
    render(limit + 36);
    area.querySelectorAll("a")[firstNew]?.focus();
  });
  next.hidden = true;
  body.append(field, status, area, next);
  area.append(rows(chapters.flatMap(({ entries }) => entries)));
  let search, limit = 36;
  function render(count = 36) {
    if (!search) {
      area.hidden = !!input.value.trim();
      return;
    }
    area.hidden = false;
    limit = count;
    const matches = search(input.value, filter.value);
    const browsing = !input.value.trim() && filter.value === "All";
    status.textContent = browsing ? "Browse a section" : matches.length + (matches.length === 1 ? " match" : " matches");
    area.replaceChildren(matches.length ? rows(matches.slice(0, count)) : element("p", "", filter.value === "All" ? "Try a shorter name or a catalog ID such as HIP 32349." : "Try another name or choose All categories."));
    next.hidden = matches.length <= count;

  }
  async function load(again = false) {
    status.textContent = "Loading catalog…";
    try {
      const module = await requestSearch(again);
      search = module.searchAtlas;
      for (const category of module.filters.slice(1)) filter.append(new Option(category));
      render();
    } catch {
      // WebKit can retain a failed dependency even with a new entry URL.
      status.textContent = again
        ? "Catalog still unavailable. Reload this page and reopen Quick jump, or clear the search to browse sections."
        : "Catalog unavailable. Retry or clear the search to browse sections.";
      const retry = button(again ? "Reload page" : "Retry catalog", () => {
        if (again) return location.reload();
        retry.remove();
        load(true);
      });
      status.after(retry);
    }
  }
  input.oninput = filter.onchange = () => render();
  input.onkeydown = (event) => {
    // Search inputs otherwise consume Escape to clear the field on some engines.
    if (event.key === "Escape" && !event.isComposing) {
      event.preventDefault();
      event.stopPropagation();
      input.closest("dialog").close();
      return;
    }
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      if (!area.hidden) area.querySelector("a")?.click();
    }
    if (event.key === "ArrowDown" && !event.isComposing) {
      event.preventDefault();
      if (!area.hidden) area.querySelector("a")?.focus();
    }
  };
  load();
}

document.addEventListener("click", (event) => {
  const trigger = event.target.closest("[data-atlas-open]");
  if (!trigger || event.defaultPrevented) return;
  event.preventDefault();
  showLookup(trigger.dataset.atlasOpen, trigger);
});
window.addEventListener("keydown", (event) => {
  if (event.key !== "/" || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey ||
    document.getElementById("atlas-startup") ||
    event.target.closest?.("input,textarea,select,[contenteditable]") || overlay?.open || document.querySelector('.atlas-experiment[open]')) return;
  event.preventDefault();
  showLookup("search", document.activeElement);
});

const directory = document.querySelector("#atlas-directory");
if (directory) {
  const heading = directory.querySelector("h1");
  const shelf = directory.querySelector("#atlas-shelf");
  const scale = directory.querySelector("#atlas-scale");
  directory.querySelector(".atlas-switch").append(install.action);
  directory.querySelector(".atlas-title").append(install.status);
  directory.append(savedPlaces(),fieldGuide());
  const switches = document.querySelectorAll(".atlas-switch a");
  function renderScale() {
    const stops = element("div", "atlas-scale-stops");
    const destinations = element("div");
    function select(index) {
      stops.querySelectorAll("button").forEach((node, i) => node.setAttribute("aria-pressed", String(i === index)));
      destinations.replaceChildren(rows(scaleStops[index][1]));
    }
    scaleStops.forEach(([label], index) => stops.append(button(label, () => select(index))));
    scale.append(stops, destinations);
    select(0);
  }
  function renderPage() {
    const gallery = location.hash === "#collections";
    heading.textContent = gallery ? "Collections" : "Contents";
    document.title = heading.textContent + " · Orbital Atlas";
    switches.forEach((item, i) => item.setAttribute("aria-current", (i === 1) === gallery ? "page" : "false"));
    shelf.className = gallery ? "atlas-shelf atlas-gallery" : "atlas-shelf";
    shelf.replaceChildren();
    scale.hidden = gallery;
    if (gallery) {
      for (const [label, source, entries] of collections) {
        const card = element("article", "atlas-cover");
        const image = element("img");
        image.src = source;
        image.alt = "";
        image.loading = "lazy";
        image.decoding = "async";
        const content = element("div");
        content.append(element("h2", "", label), rows(entries));
        card.append(image, content);
        shelf.append(card);
      }
    } else {
      const compact = matchMedia("(max-width: 580px)").matches;
      for (const { title, icon, entries, preview } of chapters) {
        const chapter = element("section", "atlas-chapter");
        const h2 = element("h2", "", title);
        h2.prepend(glyph(icon));
        const fold = element("details");
        fold.open = !compact;
        const summary = element("summary");
        h2.append(element("small", "", preview));
        summary.append(h2);
        fold.append(summary, rows(entries));
        chapter.append(fold);
        shelf.append(chapter);
      }
    }
  }
  renderScale();
  renderPage();
  window.addEventListener("hashchange", renderPage);
}
