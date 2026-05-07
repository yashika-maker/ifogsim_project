/* FogWatch — Core: hooks, constants, primitives, icons, mock generator */

const { useState, useEffect, useRef, useMemo, useCallback, useLayoutEffect } = React;
const Recharts = window.Recharts;
const {
  LineChart, Line, BarChart, Bar, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend,
} = Recharts;
const FM = window.Motion || window.FramerMotion;
const { motion, AnimatePresence, useSpring, useTransform, useMotionValue, LayoutGroup } = FM;

/* ─────────────────────────  CONFIG  ───────────────────────── */
const SOCKET_URL = 'http://localhost:3001'; // retained for future socket.io path

const EASE = [0.32, 0.72, 0, 1];

const FOG_NODE_NAMES = ['Alpha','Beta','Gamma','Delta','Epsilon','Zeta','Eta','Theta','Iota','Kappa'];
const NODE_COLOR_PALETTE = ['#00DC82','#22D3EE','#EDEDEF','#FFB224','#A78BFA','#F472B6','#FB923C','#34D399','#60A5FA','#FBBF24'];

const FOG_NODES = Array.from({ length: 20 }, (_, i) => {
  const num = i + 1;
  return {
    id:   `FOG-${String(num).padStart(2, '0')}`,
    name: i < FOG_NODE_NAMES.length ? FOG_NODE_NAMES[i] : `FOG-${num}`,
    role: i === 2 ? 'gateway' : 'edge',
  };
});

const NODE_COLORS = Object.fromEntries(
  FOG_NODES.map((n, i) => [n.id, NODE_COLOR_PALETTE[i % NODE_COLOR_PALETTE.length]])
);

const DEVICE_TYPES = [
  'Temp Sensor', 'HVAC Unit', 'Camera', 'Pressure Sensor',
  'Vibration', 'Smart Meter', 'Air Quality', 'Door Sensor',
  'Pump', 'Light Array', 'Flow Meter', 'Gas Detector',
];

const DEVICES = Array.from({ length: 100 }, (_, i) => ({
  id: `DEV-${String(i + 1).padStart(3, '0')}`,
  type: DEVICE_TYPES[i % DEVICE_TYPES.length],
  fogNode: FOG_NODES[i % FOG_NODES.length].id,
}));

/* ─────────────────────────  ICONS (lucide-style stroke)  ───────────────────────── */
const Icon = ({ d, size = 16, className = '', strokeWidth = 1.5 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
       stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
       className={className}>{d}</svg>
);
const I = {
  grid:    <Icon d={<><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></>}/>,
  network: <Icon d={<><circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><path d="M12 7v3M5 17l4-5M19 17l-4-5"/></>}/>,
  cpu:     <Icon d={<><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></>}/>,
  shield:  <Icon d={<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>}/>,
  chart:   <Icon d={<><path d="M3 3v18h18"/><path d="M7 14l4-4 4 4 5-5"/></>}/>,
  pause:   <Icon d={<><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></>}/>,
  play:    <Icon d={<polygon points="5 3 19 12 5 21 5 3"/>}/>,
  reset:   <Icon d={<><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></>}/>,
  download:<Icon d={<><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/></>}/>,
  bell:    <Icon d={<><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M14 21a2 2 0 0 1-4 0"/></>}/>,
  arrowUp: <Icon d={<path d="M7 14l5-5 5 5"/>} size={11}/>,
  arrowDn: <Icon d={<path d="M7 10l5 5 5-5"/>} size={11}/>,
  chev:    <Icon d={<path d="M6 9l6 6 6-6"/>} size={12}/>,
  warn:    <Icon d={<><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/></>} size={14}/>,
  x:       <Icon d={<><path d="M18 6L6 18"/><path d="M6 6l12 12"/></>} size={14}/>,
  search:  <Icon d={<><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></>} size={14}/>,
  expand:  <Icon d={<><path d="M3 8V3h5"/><path d="M21 16v5h-5"/><path d="M3 16v5h5"/><path d="M21 8V3h-5"/></>} size={12}/>,
  zap:     <Icon d={<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>} size={14}/>,
  activity:<Icon d={<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>}/>,
  gauge:   <Icon d={<><path d="M12 14l4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></>}/>,
  terminal:<Icon d={<><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></>}/>,
  command: <Icon d={<path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/>} size={12}/>,
  enter:   <Icon d={<><path d="M9 10l-5 5 5 5"/><path d="M20 4v7a4 4 0 0 1-4 4H4"/></>} size={12}/>,
};

/* ─────────────────────────  PRIMITIVES  ───────────────────────── */
const Card = ({ children, className = '', padding = 20, accentTop = false, layoutId, onClick, ...rest }) => (
  <motion.div
    layoutId={layoutId}
    onClick={onClick}
    whileHover={{ borderColor: '#2A2A30', y: -1 }}
    transition={{ duration: 0.15, ease: EASE }}
    style={{ padding }}
    className={`relative bg-surface border border-line rounded-[12px] ${onClick ? 'cursor-pointer' : ''} ${className}`}
    {...rest}
  >
    {accentTop && (
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px rounded-t-[12px]"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(0,220,130,0) 8%, rgba(0,220,130,0.7) 50%, rgba(0,220,130,0) 92%, transparent 100%)',
        }}
      />
    )}
    {children}
  </motion.div>
);

const LiveDot = ({ size = 6, color = '#00DC82' }) => (
  <span className="relative inline-flex items-center justify-center" style={{ width: size + 6, height: size + 6 }}>
    <motion.span
      animate={{ scale: [1, 0.85, 1] }}
      transition={{ duration: 1.5, ease: EASE, repeat: Infinity }}
      className="rounded-full"
      style={{ width: size, height: size, background: color, boxShadow: `0 0 0 3px ${color}22` }}
    />
  </span>
);

const AnimatedNumber = ({ value, decimals = 0, className = '' }) => {
  const mv = useSpring(0, { stiffness: 100, damping: 20, mass: 0.6 });
  const [display, setDisplay] = useState('0');
  useEffect(() => { mv.set(Number(value) || 0); }, [value, mv]);
  useEffect(() => mv.on('change', (v) => setDisplay(v.toFixed(decimals))), [mv, decimals]);
  return <span className={`tnum ${className}`}>{display}</span>;
};

const Pill = ({ children, tone = 'neutral', dot = false, className = '' }) => {
  const tones = {
    neutral: 'bg-[#1A1A1F] text-dim border-line',
    green:   'bg-[#0E2A1F] text-accent border-[#0E2A1F]',
    yellow:  'bg-[#2A2110] text-warn border-[#2A2110]',
    red:     'bg-[#2A1418] text-crit border-[#2A1418]',
    gray:    'bg-[#1A1A1F] text-muted border-line',
  };
  const dotColor = { green:'#00DC82', yellow:'#FFB224', red:'#E5484D', gray:'#4A4A52', neutral:'#8B8B92' }[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] border tnum text-[10px] font-medium tracking-[0.08em] uppercase ${tones[tone]} ${className}`}>
      {dot && <span className="w-1.5 h-1.5 rounded-full" style={{ background: dotColor }} />}
      {children}
    </span>
  );
};

/* Cell value-flash: brief 150ms bg flash when value changes */
function FlashCell({ value, children, className = '', tone = '#00DC82' }) {
  const prev = useRef(value);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (prev.current !== value) {
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 200);
      prev.current = value;
      return () => clearTimeout(t);
    }
  }, [value]);
  return (
    <motion.span
      animate={{ backgroundColor: flash ? `${tone}26` : 'rgba(0,0,0,0)' }}
      transition={{ duration: 0.15, ease: EASE }}
      className={`inline-flex items-center px-1 -mx-1 rounded-[3px] ${className}`}
    >
      {children}
    </motion.span>
  );
}

/* HexMark — used in header + intro */
const HexMark = ({ size = 22, fill = false }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M12 2L21 7v10l-9 5-9-5V7l9-5z" stroke="#00DC82" strokeWidth="1.5" strokeLinejoin="round" fill={fill ? '#00DC82' : 'none'} fillOpacity={fill ? 0.08 : 0}/>
    <text x="12" y="14.5" textAnchor="middle" fontSize="6.5" fontFamily="Geist Mono" fontWeight="800" fill="#00DC82" letterSpacing="0.3">FW</text>
  </svg>
);

/* ─────────────────────────  MOCK GENERATOR  ───────────────────────── */
function makeMockGenerator() {
  let t = 0;
  const cpuBase = Object.fromEntries(FOG_NODES.map((n, i) => [n.id, 35 + (i * 7) % 45]));
  const bwBase  = Object.fromEntries(FOG_NODES.map((n, i) => [n.id, 35 + (i * 9) % 55]));
  const noise = (a) => (Math.random() - 0.5) * 2 * a;

  return function generateMockTick() {
    t += 1;
    const dev = DEVICES[Math.floor(Math.random() * DEVICES.length)];
    const baseLatency = 45 + Math.sin(t * 0.3) * 20 + noise(15);
    const spike = Math.random() < 0.06 ? 60 + Math.random() * 100 : 0;
    const latency = Math.max(15, baseLatency + spike);

    const nodeBase = cpuBase[dev.fogNode] ?? 50;
    const cpu = Math.max(15, Math.min(96,
      nodeBase + Math.sin((t + dev.fogNode.charCodeAt(5)) * 0.18) * 14 + noise(10)
    ));

    return {
      deviceId: dev.id,
      latency: +latency.toFixed(1),
      cpuUsage: Math.round(cpu),
      fogNode: dev.fogNode,
      timestamp: Date.now(),
      tasksPerSec: Math.round(200 + Math.sin(t * 0.15) * 80 + noise(40)),
      bandwidth: Object.fromEntries(FOG_NODES.map((n, i) => [
        n.id, Math.round(bwBase[n.id] + Math.sin((t + i) * 0.11) * 18 + noise(8)),
      ])),
      nodeCpu: Object.fromEntries(FOG_NODES.map((n, i) => [
        n.id, Math.max(15, Math.min(96, cpuBase[n.id] + Math.sin((t + i) * 0.2) * 12 + noise(8))),
      ])),
    };
  };
}
