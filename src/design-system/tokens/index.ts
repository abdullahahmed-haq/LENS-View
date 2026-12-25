import { components } from './components';
import { primitives } from './primitives';
import { dark, forced, light } from './themes';

function declarations(values: Record<string, string>) {
  return Object.entries(values).map(([name, value]) => `--${name}:${value};`).join('');
}

export const tokenCss = `
.lens-ui {${declarations({ ...primitives, ...components, ...light })} color-scheme: light; }
.lens-ui[data-theme="dark"] {${declarations(dark)} color-scheme: dark; }
@media (prefers-color-scheme: dark) {
  .lens-ui[data-theme="system"] {${declarations(dark)} color-scheme: dark; }
}
@media (forced-colors: active) {
  .lens-ui.lens-ui {${declarations(forced)}}
}
@media (prefers-reduced-motion: reduce) {
  .lens-ui { --motion-quick:0ms; --motion-standard:0ms; --motion-retreat:0ms; --motion-settle:0ms; }
}
`;
