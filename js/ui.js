// ui.js — small DOM helpers: element builder, toast, confirm modal, sheet.

export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v != null && v !== false) node.setAttribute(k, v);
  }
  (Array.isArray(children) ? children : [children]).forEach((c) => {
    if (c == null) return;
    node.append(c.nodeType ? c : document.createTextNode(c));
  });
  return node;
}

export function toast(message, kind = 'ok') {
  const host = document.getElementById('toast-host');
  const t = el('div', { class: `toast toast-${kind}`, text: message });
  host.append(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 250);
  }, 2600);
}

// Confirmation modal. Returns a Promise<boolean>.
export function confirmDialog({ title, message, confirmText = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    const overlay = el('div', { class: 'overlay' });
    const close = (val) => {
      overlay.classList.remove('show');
      setTimeout(() => overlay.remove(), 200);
      resolve(val);
    };
    const box = el('div', { class: 'dialog' }, [
      el('h3', { text: title }),
      el('p', { class: 'dialog-msg', text: message }),
      el('div', { class: 'dialog-actions' }, [
        el('button', { class: 'btn btn-ghost', onClick: () => close(false), text: 'Cancel' }),
        el('button', {
          class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`,
          onClick: () => close(true),
          text: confirmText,
        }),
      ]),
    ]);
    overlay.append(box);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(false); });
    document.body.append(overlay);
    requestAnimationFrame(() => overlay.classList.add('show'));
  });
}

// Bottom sheet with arbitrary content node. Returns { close }.
export function sheet(contentNode, { title } = {}) {
  const overlay = el('div', { class: 'overlay' });
  const close = () => {
    overlay.classList.remove('show');
    setTimeout(() => overlay.remove(), 250);
  };
  const box = el('div', { class: 'sheet' }, [
    el('div', { class: 'sheet-grab' }),
    title ? el('h3', { class: 'sheet-title', text: title }) : null,
    contentNode,
  ]);
  overlay.append(box);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  document.body.append(overlay);
  requestAnimationFrame(() => overlay.classList.add('show'));
  return { close, overlay };
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}
