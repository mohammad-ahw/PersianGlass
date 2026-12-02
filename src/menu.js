'use strict';

const menuEl = document.getElementById('menu');
const MENU_ICONS = {
  settings: [
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
    'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z',
  ],
  refresh: [
    'M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8',
    'M3 3v5h5',
    'M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16',
    'M16 16h5v5',
  ],
  quit: [
    'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4',
    'M16 17l5-5-5-5',
    'M21 12H9',
  ],
};

function mkMenuSvg(name) {
  const paths = MENU_ICONS[name];
  if (!paths) return null;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '13');
  svg.setAttribute('height', '13');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  for (const d of paths) {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
  }
  return svg;
}

window.menuApi.onInit(async ({ items, tone, accent }) => {
  if (accent?.softHex) {
    document.documentElement.style.setProperty('--accent', accent.softHex);
    document.documentElement.style.setProperty('--accent-rgb', accent.softRgb || '138,180,255');
  }
  menuEl.classList.toggle('light', tone === 'light');
  menuEl.textContent = '';
  for (const it of items) {
    if (it.type === 'separator') {
      const s = document.createElement('div');
      s.className = 'sep';
      menuEl.appendChild(s);
      continue;
    }
    const btn = document.createElement('button');
    btn.className = 'item' + (it.checked ? ' checked' : '') + (it.danger ? ' danger' : '');
    const ind = document.createElement('span');
    if (it.type === 'radio') {
      ind.className = 'ind radio';
    } else if (it.type === 'checkbox') {
      ind.className = 'ind';
      ind.textContent = it.checked ? '✓' : '';
    } else if (it.icon && MENU_ICONS[it.icon]) {
      ind.className = 'ind ico';
      ind.appendChild(mkMenuSvg(it.icon));
    } else {
      ind.className = 'ind none';
    }
    const lbl = document.createElement('span');
    lbl.className = 'lbl';
    lbl.textContent = it.label;
    btn.append(ind, lbl);
    btn.onclick = () => window.menuApi.select(it.id);
    menuEl.appendChild(btn);
  }
  try { await document.fonts.ready; } catch {}
  const h = Math.ceil(Math.max(menuEl.scrollHeight, menuEl.getBoundingClientRect().height)) + 2;
  window.menuApi.reportHeight?.(h);
});
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') window.menuApi.close();
});
