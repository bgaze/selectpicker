import { VERSION } from '../src/index';

// The rich playground (example selects, theme switcher, event log) is built out
// once the component and standalone theme land (phases 2–3). For now, confirm
// the entry loads and the dev server serves the demo.
const root = document.getElementById('demo-root');
if (root) {
  const badge = document.createElement('p');
  badge.className = 'demo-version';
  badge.textContent = `entry loaded — v${VERSION}`;
  root.prepend(badge);
}
