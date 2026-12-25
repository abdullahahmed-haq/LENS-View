import aperture from '../../docs/assets/brand/aperture-app.svg';
import chevron from 'lucide-static/icons/chevron-right.svg';
import forward from 'lucide-static/icons/fast-forward.svg';
import more from 'lucide-static/icons/ellipsis.svg';
import maximize from 'lucide-static/icons/maximize-2.svg';
import minimize from 'lucide-static/icons/minimize-2.svg';
import pause from 'lucide-static/icons/pause.svg';
import pip from 'lucide-static/icons/picture-in-picture-2.svg';
import play from 'lucide-static/icons/play.svg';
import refresh from 'lucide-static/icons/refresh-cw.svg';
import rewind from 'lucide-static/icons/rewind.svg';
import settings from 'lucide-static/icons/settings.svg';
import video from 'lucide-static/icons/video.svg';
import volume from 'lucide-static/icons/volume-2.svg';
import muted from 'lucide-static/icons/volume-x.svg';
import close from 'lucide-static/icons/x.svg';

const icons = { aperture, chevron, forward, more, maximize, minimize, pause, pip, play, refresh, rewind, settings, video, volume, muted, close };
export type IconName = keyof typeof icons;
const templates = new Map<IconName, Element>();

export function node<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text?: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

export function icon(name: IconName) {
  let template = templates.get(name);
  if (!template) {
    template = new DOMParser().parseFromString(icons[name], 'image/svg+xml').documentElement;
    template.setAttribute('aria-hidden', 'true');
    template.setAttribute('focusable', 'false');
    templates.set(name, template);
  }
  return document.importNode(template, true);
}

export function iconButton(label: string, name: IconName, options = '') {
  const button = node('button', `icon-button ${options}`.trim());
  button.type = 'button';
  labelIcon(button, label, name);
  return button;
}

export function labelIcon(button: HTMLButtonElement, label: string, name: IconName) {
  if (button.dataset.icon !== name) {
    const glyph = icon(name);
    if (button.classList.contains('transport-icon')) {
      const edge = document.createElementNS(glyph.namespaceURI, 'g');
      edge.classList.add('glyph-edge');
      edge.append(...Array.from(glyph.children, child => child.cloneNode(true)));
      glyph.prepend(edge);
    }
    button.replaceChildren(glyph, node('span', 'tip'));
    button.dataset.icon = name;
  }
  if (button.getAttribute('aria-label') === label) return;
  button.setAttribute('aria-label', label);
  const tip = button.querySelector('.tip');
  if (tip) {
    tip.setAttribute('aria-hidden', 'true');
    tip.textContent = label;
  }
}

export function button(label: string, variant = '', symbol?: IconName) {
  const element = node('button', `button ${variant}`.trim());
  element.type = 'button';
  if (symbol) element.append(icon(symbol));
  element.append(node('span', '', label));
  return element;
}

export function brand() {
  const lockup = node('div', 'brand');
  const name = node('span', '', 'LENS');
  lockup.dir = 'ltr';
  lockup.lang = 'en';
  lockup.append(icon('aperture'), name);
  return lockup;
}

export function selectField(label: string, description: string, choices: readonly (readonly [string, string])[], value: string) {
  const field = node('label', 'field-row');
  const copy = node('span', 'field-copy');
  const select = node('select', 'field');
  const caption = node('span', 'label', label);
  select.setAttribute('aria-label', label);
  copy.append(caption);
  if (description) {
    const help = node('span', 'field-help', description);
    help.id = `lens-help-${++fieldSequence}`;
    select.setAttribute('aria-describedby', help.id);
    copy.append(help);
  }
  for (const [key, title] of choices) {
    const option = node('option', '', title);
    option.value = key;
    select.append(option);
  }
  select.value = value;
  field.append(copy, select);
  return { field, select, caption };
}

let fieldSequence = 0;

export function toggleField(label: string, description: string, checked: boolean) {
  const field = node('label', 'field-row toggle-row');
  const copy = node('span', 'field-copy');
  const input = node('input', 'toggle');
  input.type = 'checkbox';
  input.checked = checked;
  input.setAttribute('aria-label', label);
  copy.append(node('span', 'label', label));
  if (description) {
    const help = node('span', 'field-help', description);
    help.id = `lens-help-${++fieldSequence}`;
    input.setAttribute('aria-describedby', help.id);
    copy.append(help);
  }
  field.append(copy, input);
  return { field, input };
}

export function range(label: string, maximum: number, step: number) {
  const input = node('input', 'range');
  input.type = 'range';
  input.dir = 'ltr';
  input.min = '0';
  input.max = String(maximum);
  input.step = String(step);
  input.setAttribute('aria-label', label);
  return input;
}

export function paintRange(input: HTMLInputElement, value: number, max: number, valueText: string) {
  if (input.max !== String(max)) input.max = String(max);
  const visible = String(Math.min(max, Math.max(0, value)));
  if (input.value !== visible) input.value = visible;
  const fill = `${max > 0 ? Number(input.value) / max * 100 : 0}%`;
  if (input.style.getPropertyValue('--progress') !== fill) input.style.setProperty('--progress', fill);
  const spoken = valueText || input.value;
  if (input.getAttribute('aria-valuetext') !== spoken) input.setAttribute('aria-valuetext', spoken);
}
