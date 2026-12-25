import base from './base.css';
import { tokenCss } from './tokens';

export const designCss = `${tokenCss}\n${base}`;

export function installStyles(scope: Document | ShadowRoot, ...styles: string[]) {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync([designCss, ...styles].join('\n'));
  scope.adoptedStyleSheets = [...scope.adoptedStyleSheets, sheet];
}
