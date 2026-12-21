const paths = {
  night:
    '<path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/><path d="M17 2v6m-3-3h6m.5 3v4m-2-2h4"/>',
  feedback:
    '<path d="M6 4h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-8l-5 3v-3.2A3 3 0 0 1 3 15V7a3 3 0 0 1 3-3Z"/><path d="M8 9h8m-8 4h5"/>',
  mail: '<rect x="2.5" y="4.5" width="19" height="15" rx="3"/><path d="m3.5 6 8.5 7 8.5-7"/>',
  edit: '<path d="m15 5 4 4M4 20l5-1L21 7a1.4 1.4 0 0 0 0-2l-2-2a1.4 1.4 0 0 0-2 0L5 15Z"/>',
  branch:
    '<circle cx="6" cy="5" r="2.5"/><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M6 8v8m0 0c0-5 12-1 12-7"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5a2 2 0 0 0-2-2H6a3 3 0 0 0-3 3v7a2 2 0 0 0 2 2"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.4" stroke-width="2"/>',
  forward: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  external: '<path d="M5 19 19 5M7 5h12v12"/>',
  compare: '<circle cx="8" cy="12" r="6"/><circle cx="16" cy="12" r="6"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/>',
  play: '<path d="M7 4.8v14.4L19 12Z" fill="currentColor"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
  next: '<path d="M5 5v14l10-7Z" fill="currentColor"/><path d="M19 5v14"/>',
  prev: '<path d="M19 5v14L9 12Z" fill="currentColor"/><path d="M5 5v14"/>',
  photo:
    '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><circle cx="8" cy="9" r="1.5"/><path d="m3.5 16 5-4 3.5 3 4.7-5 4.3 5"/>',
  deep: '<ellipse cx="12" cy="12" rx="11.5" ry="5.6" transform="rotate(-34 12 12)"/><ellipse cx="12" cy="12" rx="7.6" ry="3.3" transform="rotate(-34 12 12)"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
  radar:
    '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.3"/><path d="m12 12 7-7"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  systems:
    '<path d="m5 16 6-10 8 11M6 17l11 1"/><circle cx="5" cy="17" r="2.4"/><circle cx="11.5" cy="5" r="2"/><circle cx="19" cy="18" r="2.2"/>',
  comet:
    '<path d="m5 13 9-9m-5 13 11-11m-8 13 7-7"/><path d="M9 12a4.2 4.2 0 1 0 3.1 3.1"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  collapse: '<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>',
  scope:
    '<circle cx="12" cy="12" r="7"/><path d="M12 1.5v5m0 11v5M1.5 12h5m11 0h5"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>',
  book: '<path d="M3 5c3-1 6-1 9 1.5C15 4 18 4 21 5v14c-3-1-6-1-9 1-3-2-6-2-9-1zM12 6.5v13"/>',
  install: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  orbit:
    '<ellipse cx="12" cy="12" rx="10.4" ry="4.9" transform="rotate(-32 12 12)"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/>',
  tag: '<path d="m3 12 9-9h7l2 2v7l-9 9z"/><circle cx="16.5" cy="7.5" r="1"/>',
  drag: '<path d="M8 12V6.5c0-2 3-2 3 0V11 5c0-2 3-2 3 0v6-4c0-2 3-2 3 0v5-2c0-2 3-2 3 0v5c0 5-3 7-6 7h-1c-2 0-3-1-4.5-3L4 13c-1-2 1-3 2-2z"/>',
  mouse: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 5v4"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  back: '<path d="m14 5-7 7 7 7"/>',
  layers: '<path d="m3 9 9-5 9 5-9 5zM3 13l9 5 9-5"/>',
  spark:
    '<path d="m12 2 2.3 7.5L22 12l-7.7 2.4L12 22l-2.4-7.6L2 12l7.6-2.5z"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
};
export const icon = (name) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  (paths[name] || "") +
  "</svg>";
export function applyIcons(root = document) {
  root
    .querySelectorAll("i[data-icon]")
    .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
}
