// System Profiler - what this machine and browser offer to nova64
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Nova64App } from '../types';
import { novaContext } from '../os/context';
import { useAppStore, useWindowStore } from '../os/stores';
import '../theme/profiler.css';

type Row = [label: string, value: string];
interface Section {
  title: string;
  rows: Row[];
}

const yesNo = (value: boolean) => (value ? 'Yes' : 'No');
const gigabytes = (bytes: number) => `${(bytes / 1e9).toFixed(bytes < 1e10 ? 2 : 0)} GB`;

function browserName(agent: string): string {
  // Order matters: Edge and Opera also say Chrome, and Chrome also says Safari.
  const known: [string, RegExp][] = [
    ['Edge', /Edg\/(\d+)/],
    ['Opera', /OPR\/(\d+)/],
    ['Firefox', /Firefox\/(\d+)/],
    ['Chrome', /Chrome\/(\d+)/],
    ['Safari', /Version\/(\d+).*Safari/],
  ];
  for (const [name, pattern] of known) {
    const match = agent.match(pattern);
    if (match) return `${name} ${match[1]}`;
  }
  return 'Unknown';
}

function readGraphics(): Row[] {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return [['WebGL 2', 'Not available: 3D games need it']];
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const rows: Row[] = [
    ['Graphics chip', String(gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER))],
    ['WebGL 2', 'Available'],
    ['Largest texture', `${gl.getParameter(gl.MAX_TEXTURE_SIZE)} px`],
  ];
  // Browsers allow few live contexts, and the games need them.
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return rows;
}

function Profiler() {
  const appCount = useAppStore((s) => s.apps.size);
  const windowCount = useWindowStore((s) => s.windows.length);
  const [graphics] = useState(readGraphics);
  const [storage, setStorage] = useState('Checking…');
  const [display, setDisplay] = useState('');
  const [online, setOnline] = useState(navigator.onLine);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const measure = () => {
      setDisplay(`${window.innerWidth} × ${window.innerHeight} at ${Math.round(window.devicePixelRatio * 100) / 100}x`);
      setOnline(navigator.onLine);
    };
    measure();
    const events = ['resize', 'online', 'offline'] as const;
    events.forEach((name) => window.addEventListener(name, measure));
    const estimate = navigator.storage?.estimate?.() ?? Promise.reject();
    estimate.then(
      ({ usage = 0, quota = 0 }) => setStorage(`${gigabytes(usage)} of ${gigabytes(quota)}`),
      () => setStorage('Not reported by this browser')
    );
    return () => events.forEach((name) => window.removeEventListener(name, measure));
  }, []);

  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const sections: Section[] = [
    {
      title: 'System',
      rows: [
        ['Operating system', 'nova64 OS'],
        ['Version', novaContext.version],
        ['Applications', String(appCount)],
        ['Open windows', String(windowCount)],
      ],
    },
    {
      title: 'Hardware',
      rows: [
        ['Processor', navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency} cores` : 'Not reported by this browser'],
        // Browsers round this down on purpose, so that it can't identify anyone.
        ['Memory', memory ? `${memory} GB or more` : 'Not reported by this browser'],
        ['Window', display],
      ],
    },
    { title: 'Graphics', rows: [...graphics, ['WebGPU', 'gpu' in navigator ? 'Available' : 'Not available']] },
    {
      title: 'Browser',
      rows: [
        ['Name', browserName(navigator.userAgent)],
        ['Language', navigator.language],
        ['Online', yesNo(online)],
        ['Cookies', yesNo(navigator.cookieEnabled)],
        ['Storage used', storage],
      ],
    },
  ];

  const copyReport = async () => {
    const report = sections.map((s) => `${s.title}\n${s.rows.map(([k, v]) => `  ${k}: ${v}`).join('\n')}`).join('\n\n');
    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      novaContext.toast('This browser blocked copying');
    }
  };

  return (
    <div className="profiler">
      <header className="profiler-head">
        <h2>This computer</h2>
        <button type="button" onClick={copyReport}>
          {copied ? 'Copied' : 'Copy report'}
        </button>
      </header>
      {sections.map((section) => (
        <section key={section.title}>
          <h3>{section.title}</h3>
          <dl>
            {section.rows.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

const profilerApp: Nova64App = {
  id: 'com.nova64.profiler',
  name: 'System Profiler',
  icon: '💻',

  mount(el) {
    const root = createRoot(el);
    root.render(<Profiler />);
    return () => root.unmount();
  },

  unmount() {
    // Handled by the clean-up that mount returns
  },

  getInfo() {
    return {
      name: 'System Profiler',
      version: '1.1',
      description: 'View system information and hardware details',
      author: 'nova64 OS',
      icon: '💻',
    };
  },
};

novaContext.registerApp(profilerApp);

export default profilerApp;
