import { icon } from "./icons.js";

const email = "abhranilpaul00@gmail.com";
const repo = "https://github.com/abhranilp1998/orbital-atlas";

// Only catalog labels and fixed source filenames leave the page, never the
// location, search parameters, or any text the visitor typed into the atlas.
export function feedbackLinks({ topic, file }) {
  return {
    email:
      "mailto:" +
      email +
      "?subject=" +
      encodeURIComponent("Orbital Atlas feedback · " + topic),
    issue:
      repo +
      "/issues/new?body=" +
      encodeURIComponent("**View** " + topic + "\n\n"),
    edit: repo + "/edit/main/dist/" + encodeURIComponent(file),
    guide: repo + "/blob/main/CONTRIBUTING.md",
  };
}

function action(key, glyph, title, description) {
  return `<a class="fb-action" data-feedback="${key}" target="_blank" rel="noopener noreferrer">
    ${icon(glyph)}<span>${title}<small>${description}</small></span>${icon("external")}
  </a>`;
}

function createPanel() {
  const panel = document.createElement("dialog");
  panel.id = "developer-feedback";
  panel.setAttribute("aria-label", "Developer feedback");
  panel.innerHTML = `
    <div class="fb-contact">
      <button class="fb-close" type="button" aria-label="Close feedback" autofocus>${icon("close")}</button>
      <span class="fb-label">Developer</span>
      <h2>Abhranil Paul</h2>
      <div class="fb-email">
        <a data-feedback="email" title="Email Abhranil Paul">${icon("mail")}<span>${email}</span></a>
        <button class="fb-copy" type="button" aria-label="Copy email address" title="Copy email address">${icon("copy")}</button>
        <span class="fb-status" role="status"></span>
      </div>
    </div>
    <div class="fb-links">
      <span class="fb-label">On GitHub</span>
      ${action("issue", "feedback", "Suggest a change", "Open a public issue")}
      ${action("edit", "edit", "Edit this entry", "")}
      ${action("guide", "branch", "Contribute", "Read the contribution guide")}
    </div>`;
  const copy = panel.querySelector(".fb-copy");
  const status = panel.querySelector(".fb-status");
  let timer;
  function resetCopy() {
    clearTimeout(timer);
    status.textContent = "";
    copy.innerHTML = icon("copy");
  }
  copy.onclick = async () => {
    resetCopy();
    try {
      await navigator.clipboard.writeText(email);
      copy.innerHTML = icon("check");
      status.textContent = "Copied";
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(panel.querySelector(".fb-email a span"));
      status.textContent = "Select Copy to copy the address";
    }
    timer = setTimeout(resetCopy, 2300);
  };

  function dismiss() {
    if (!panel.open || panel.classList.contains("fb-exit")) return;
    panel.classList.add("fb-exit");
    const animation = panel
      .getAnimations()
      .find((a) => a.animationName === "fb-out");
    if (animation)
      animation.finished.then(
        () => panel.close(),
        () => panel.close(),
      );
    else panel.close();
  }
  panel.querySelector(".fb-close").onclick = dismiss;
  panel.oncancel = (event) => {
    event.preventDefault();
    dismiss();
  };
  panel.onclick = (event) => {
    if (event.target !== panel) return;
    const box = panel.getBoundingClientRect();
    if (
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom
    )
      dismiss();
  };
  panel.onclose = () => {
    panel.classList.remove("fb-exit");
    resetCopy();
  };
  window.addEventListener("hashchange", dismiss);
  document.body.append(panel);
  return panel;
}

export function setupFeedback(getContext) {
  let panel;
  const trigger = document.querySelector("#feedback");
  trigger.onclick = () => {
    panel ??= createPanel();
    const context = getContext();
    const links = feedbackLinks(context);
    for (const link of panel.querySelectorAll("[data-feedback]")) {
      link.href = links[link.dataset.feedback];
    }
    panel.querySelector('[data-feedback="issue"] small').textContent =
      "Public issue · " + context.topic;
    panel.querySelector('[data-feedback="edit"] small').textContent =
      "Propose an edit in " + context.file;
    panel.showModal();
    panel.scrollTop = 0;
  };
  trigger.disabled = false;
}
