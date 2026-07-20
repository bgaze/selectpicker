import './demo.css';
import { Selectpicker } from '../src/index';
import { EVENTS } from '../src/core/types';
import type { ChangeDetail } from '../src/core/types';

/* -- Theme switcher --------------------------------------------------------- */
// Themes are chosen by which CSS is imported; here we swap it at runtime.
// Bootstrap themes are wired in step 3 (§3.3).
const THEME_LOADERS: Record<string, () => Promise<{ default: string }>> = {
  standalone: () => import('../src/themes/standalone.scss?inline'),
};

const themeStyle = document.createElement('style');
themeStyle.id = 'sp-theme';
document.head.appendChild(themeStyle);

async function applyTheme(name: string): Promise<void> {
  const loader = THEME_LOADERS[name];
  if (!loader) return;
  themeStyle.textContent = (await loader()).default;
}

const themeSwitcher = document.getElementById('theme-switcher') as HTMLSelectElement;
themeSwitcher.addEventListener('change', () => void applyTheme(themeSwitcher.value));
void applyTheme('standalone');

/* -- Populate data-heavy selects ------------------------------------------- */
const big = document.getElementById('big') as HTMLSelectElement;
for (let i = 0; i < 1000; i += 1) {
  const opt = document.createElement('option');
  opt.value = String(i);
  opt.textContent = `Item ${i}`;
  big.appendChild(opt);
}

const master = Array.from({ length: 200 }, (_, i) => ({ value: String(i), text: `Result ${i}` }));

/* -- Instantiate ------------------------------------------------------------ */
const pickers = new Map<string, Selectpicker>();

function enhance(id: string, options = {}): void {
  const el = document.getElementById(id) as HTMLSelectElement;
  pickers.set(id, new Selectpicker(el, options));
}

enhance('single');
enhance('multi');
enhance('content');
enhance('max');
enhance('big');
enhance('sheet');
enhance('disabled');
enhance('remote', {
  liveSearch: true,
  source: {
    pageSize: 25,
    data(callback: (items: unknown[], more: boolean, total: number) => void, page: number) {
      const start = (page - 1) * 25;
      const slice = master.slice(start, start + 25);
      callback(slice, start + 25 < master.length, master.length);
    },
    search(
      callback: (items: unknown[], more: boolean, total: number) => void,
      _page: number,
      query: string,
    ) {
      const matches = master.filter((m) => m.text.toLowerCase().includes(query.toLowerCase()));
      callback(matches.slice(0, 25), false, matches.length);
    },
  },
});

/* -- Event log -------------------------------------------------------------- */
const log = document.getElementById('event-log') as HTMLOListElement;
const eventNames = Object.values(EVENTS);

function describe(event: Event): string {
  const target = event.target as HTMLElement;
  const detail = (event as CustomEvent<unknown>).detail;
  let suffix = '';
  if (event.type === EVENTS.change) {
    const d = detail as ChangeDetail;
    suffix = ` → ${JSON.stringify(d.value)}`;
  }
  return `${event.type}  ·  #${target.id}${suffix}`;
}

for (const name of eventNames) {
  document.addEventListener(name, (event) => {
    const li = document.createElement('li');
    li.textContent = describe(event);
    log.prepend(li);
    while (log.children.length > 80) log.lastChild?.remove();
  });
}

document.getElementById('clear-log')?.addEventListener('click', () => {
  log.textContent = '';
});

/* -- Controls (target: "single") ------------------------------------------- */
const output = document.getElementById('control-output') as HTMLElement;
function show(value: unknown): void {
  output.textContent = typeof value === 'string' ? value : JSON.stringify(value);
}

document.querySelectorAll<HTMLButtonElement>('.demo-controls [data-action]').forEach((button) => {
  button.addEventListener('click', () => {
    const picker = pickers.get('single');
    if (!picker) return;
    switch (button.dataset.action) {
      case 'toggle':
        picker.toggle();
        break;
      case 'val-get':
        show(picker.val());
        break;
      case 'val-set':
        picker.val('lemon');
        show('set to "lemon"');
        break;
      case 'refresh':
        picker.refresh();
        show('refreshed');
        break;
      case 'destroy':
        picker.destroy();
        pickers.delete('single');
        show('destroyed');
        break;
    }
  });
});
