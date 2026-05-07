/* FogWatch — Panels (dashboard cards) + Header + Sidebar */

/* ─────────────────────────  HEADER  ───────────────────────── */
function Header({ now, paused, onPause, onReset, onCommandPalette, mode, onModeChange }) {
  const time   = now.toLocaleTimeString('en-GB', { hour12: false });
  const isLive = mode !== 'ifogsim';
  return (
    <header className="sticky top-0 z-40 h-14 bg-bg/90 backdrop-blur border-b border-line flex items-center px-5">
      {/* ── Logo ── */}
      <div className="flex items-center gap-2.5 w-[220px]">
        <HexMark fill/>
        <div className="flex items-baseline gap-2">
          <span className="text-[15px] font-semibold tracking-tight">FogWatch</span>
          <span className="text-[10px] font-mono text-muted tracking-[0.15em]">v2.1</span>
        </div>
      </div>

      {/* ── Centre: LIVE / iFogSim toggle ── */}
      <div className="flex-1 flex items-center justify-center">
        <div className="inline-flex items-center bg-[#0A0A0B] border border-line rounded-[8px] p-0.5 gap-0.5">
          <button
            onClick={() => onModeChange('live')}
            className="h-6 px-3 text-[10px] font-mono tracking-[0.12em] rounded-[6px] transition-all duration-150"
            style={isLive
              ? { background: '#131316', color: '#00DC82', border: '1px solid #2A2A2E' }
              : { color: '#4A4A52', border: '1px solid transparent' }}
          >
            <span className="mr-1.5" style={{ color: isLive ? '#00DC82' : '#2A2A2E' }}>●</span>
            LIVE
          </button>
          <button
            onClick={() => onModeChange('ifogsim')}
            className="h-6 px-3 text-[10px] font-mono tracking-[0.12em] rounded-[6px] transition-all duration-150"
            style={!isLive
              ? { background: '#131316', color: '#FFB224', border: '1px solid #2A2A2E' }
              : { color: '#4A4A52', border: '1px solid transparent' }}
          >
            <span className="mr-1.5" style={{ color: !isLive ? '#FFB224' : '#2A2A2E' }}>◈</span>
            iFogSim
          </button>
        </div>

        {/* Context badge */}
        {isLive && (
          <div className="ml-3 inline-flex items-center gap-1.5 h-6 px-2 rounded-[6px] border border-line bg-surface">
            <LiveDot size={5} color={paused ? '#FFB224' : '#00DC82'} />
            <span className="text-[10px] font-mono tracking-[0.1em] text-dim">
              {paused ? 'PAUSED' : 'MONITORING'}
            </span>
          </div>
        )}
        {!isLive && (
          <div className="ml-3 inline-flex items-center gap-1.5 h-6 px-2 rounded-[6px] border border-line bg-surface">
            <span className="text-[10px] font-mono" style={{ color: '#FFB224' }}>◈</span>
            <span className="text-[10px] font-mono tracking-[0.1em] text-dim">SIMULATION RESULTS</span>
          </div>
        )}
      </div>

      {/* ── Right: actions (search + clock + pause/reset in live mode only) ── */}
      <div className="flex items-center gap-2">
        {isLive && (
          <button
            onClick={onCommandPalette}
            className="h-8 px-2.5 inline-flex items-center gap-2 text-[11px] font-medium rounded-[6px] border border-line bg-surface text-dim hover:text-text hover:border-line2 transition-colors duration-150"
            style={{ transitionTimingFunction: 'cubic-bezier(0.32,0.72,0,1)' }}
            title="Command palette"
          >
            {I.search}
            <span className="text-muted">Search</span>
            <span className="ml-2 px-1 py-px text-[9px] font-mono tnum text-muted bg-[#0E0E11] border border-line rounded-[3px]">⌘K</span>
          </button>
        )}
        <div className="text-[12px] font-mono tnum text-dim px-3 py-1.5 border border-line rounded-[6px] bg-surface">
          {time}
        </div>
        {isLive && (
          <>
            <button
              onClick={onPause}
              className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] border border-line bg-surface text-dim hover:text-text hover:border-line2 transition-colors duration-150"
              title={paused ? 'Resume (Space)' : 'Pause (Space)'}
            >
              {paused ? I.play : I.pause}
            </button>
            <button
              onClick={onReset}
              className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] border border-line bg-surface text-dim hover:text-text hover:border-line2 transition-colors duration-150"
              title="Reset (R)"
            >
              {I.reset}
            </button>
          </>
        )}
      </div>
    </header>
  );
}

/* ─────────────────────────  SIDEBAR  ───────────────────────── */
function Sidebar({ activeView, onView, nodeCpu, alertCount, onOpenNode, simCounts, rawDevices }) {
  const navItems = [
    { id: 'overview',  label: 'Overview',  icon: I.grid },
    { id: 'fognodes',  label: 'Fog Nodes', icon: I.network },
    { id: 'devices',   label: 'Devices',   icon: I.cpu, badge: alertCount > 0 ? alertCount : null },
    { id: 'security',  label: 'Security',  icon: I.shield },
    { id: 'analytics', label: 'Analytics', icon: I.chart },
  ];

  return (
    <aside className="w-[240px] shrink-0 border-r border-line bg-bg flex flex-col" style={{ minHeight: 'calc(100vh - 56px)' }}>
      <div className="px-4 pt-5 pb-2">
        <div className="text-[10px] font-mono tracking-[0.15em] text-muted mb-2 px-2">NAVIGATION</div>
        <LayoutGroup id="sidebar-nav">
          <nav className="flex flex-col gap-0.5">
            {navItems.map((n) => {
              const active = activeView === n.id;
              return (
                <button
                  key={n.id}
                  onClick={() => onView(n.id)}
                  className="relative h-9 px-2 rounded-[6px] flex items-center gap-2.5 text-left text-[13px] transition-colors duration-150"
                  style={{
                    color: active ? '#00DC82' : '#8B8B92',
                    background: active ? 'rgba(0,220,130,0.08)' : 'transparent',
                    transitionTimingFunction: 'cubic-bezier(0.32,0.72,0,1)',
                  }}
                  onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = '#1A1A1F'; }}
                  onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = 'transparent'; }}
                >
                  {active && (
                    <motion.div
                      layoutId="activeNavBar"
                      className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-sm"
                      style={{ background: '#00DC82' }}
                      transition={{ duration: 0.4, ease: EASE }}
                    />
                  )}
                  <span className="ml-1">{n.icon}</span>
                  <span className="font-medium">{n.label}</span>
                  {n.badge && (
                    <span className="ml-auto text-[9px] tnum font-mono px-1.5 h-4 rounded-[4px] bg-[#2A1418] text-crit inline-flex items-center font-medium">
                      {n.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </LayoutGroup>
      </div>

      <div className="px-4 pt-6 pb-4">
        <div className="text-[10px] font-mono tracking-[0.15em] text-muted mb-2 px-2">FOG NODES</div>
        <div className="flex flex-col">
          {(() => {
            const gateways = rawDevices ? rawDevices.filter((d) => d.is_gateway) : [];
            return FOG_NODES.slice(0, simCounts.fogNodes).map((n, i) => {
              const cpu     = nodeCpu[n.id] ?? 0;
              const tone    = cpu > 80 ? '#E5484D' : cpu > 60 ? '#FFB224' : '#00DC82';
              const gwIp    = gateways[i]?.ip ?? null;
              return (
                <SidebarNodeRow key={n.id} node={n} cpu={cpu} tone={tone} ipLabel={gwIp} onClick={() => onOpenNode(n.id)}/>
              );
            });
          })()}
        </div>
      </div>

      <div className="mt-auto px-4 py-4 border-t border-line">
        <div className="text-[10px] font-mono text-muted tracking-[0.1em]">SESSION · iFogSim v2</div>
        <div className="text-[10px] font-mono tracking-[0.1em] mt-1 flex items-center gap-1.5">
          <AnimatedNumber value={simCounts.fogNodes} className="text-dim"/>
          <span className="text-muted">NODES ·</span>
          <AnimatedNumber value={simCounts.devices} className="text-dim"/>
          <span className="text-muted">DEVICES</span>
        </div>
      </div>
    </aside>
  );
}

function SidebarNodeRow({ node, cpu, tone, onClick, ipLabel }) {
  const [hover, setHover] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="relative h-9 px-2 flex items-center gap-2.5 rounded-[6px] hover:bg-surface2 transition-colors duration-150 text-left"
    >
      <motion.span
        className="absolute left-0 top-1.5 bottom-1.5 rounded-r-sm"
        animate={{ width: hover ? 2 : 0, opacity: hover ? 1 : 0 }}
        transition={{ duration: 0.2, ease: EASE }}
        style={{ background: '#00DC82' }}
      />
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: tone, boxShadow: `0 0 0 3px ${tone}22` }}/>
      <span className="text-[12px] text-text font-medium truncate">{node.name}</span>
      {/* Show real gateway IP when available, otherwise fall back to node ID */}
      <span className="text-[10px] font-mono text-muted truncate"
        style={{ color: ipLabel ? '#00DC82' : undefined, opacity: ipLabel ? 0.7 : 1 }}>
        {ipLabel ?? node.id}
      </span>
      <span className="ml-auto text-[12px] font-mono tnum text-dim shrink-0">
        <AnimatedNumber value={cpu} decimals={0}/><span className="text-muted">%</span>
      </span>
    </button>
  );
}

/* ─────────────────────────  KPI CARD  ───────────────────────── */
function KpiCard({ col, id, label, value, prev, unit, decimals = 0, betterDirection = 'up', onOpen }) {
  const delta = value - prev;
  const isUp = delta > 0;
  const deltaPct = prev ? (delta / prev) * 100 : 0;
  const good = (betterDirection === 'up' && isUp) || (betterDirection === 'down' && !isUp);
  const tone = Math.abs(delta) < 0.01 ? 'neutral' : good ? 'green' : 'red';
  const arrowColor = tone === 'green' ? '#00DC82' : tone === 'red' ? '#E5484D' : '#8B8B92';

  return (
    <div className={`col-span-${col}`}>
      <Card padding={20} accentTop layoutId={`panel-kpi-${id}`} onClick={() => onOpen(`kpi-${id}`)}>
        <div className="flex items-center justify-between">
          <div className="text-[10px] font-mono text-muted tracking-[0.15em] uppercase">{label}</div>
          <div className="text-muted opacity-60">{I.expand}</div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-[28px] font-mono font-extrabold tracking-tight tnum text-text leading-none">
            <AnimatedNumber value={value} decimals={decimals}/>
          </span>
          <span className="text-[12px] font-mono text-muted tnum">{unit}</span>
        </div>
        <div className="mt-3 flex items-center gap-1.5 text-[10px] font-mono tnum tracking-[0.05em]" style={{ color: arrowColor }}>
          <span>{isUp ? '▲' : delta < 0 ? '▼' : '·'}</span>
          <span>{Math.abs(delta).toFixed(decimals)} {unit}</span>
          <span className="text-muted">·</span>
          <span className="text-muted">{deltaPct >= 0 ? '+' : ''}{deltaPct.toFixed(1)}%</span>
        </div>
      </Card>
    </div>
  );
}

/* ─────────────────────────  LATENCY CARD  ───────────────────────── */
function LatencyCard({ data, onOpen }) {
  const last = data[data.length - 1]?.v ?? 0;
  return (
    <Card padding={20} layoutId="panel-latency" onClick={() => onOpen('latency')}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <LiveDot/>
          <h3 className="text-[13px] font-semibold tracking-tight">Real-Time Latency</h3>
          <Pill tone="green" className="!py-0">LIVE</Pill>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={(e)=>e.stopPropagation()} className="h-6 px-2 inline-flex items-center gap-1 text-[10px] font-mono text-dim tracking-[0.1em] border border-line rounded-[6px] hover:text-text hover:border-line2 transition-colors duration-150">
            LAST 30s {I.chev}
          </button>
          <span className="text-muted opacity-60">{I.expand}</span>
        </div>
      </div>
      <div className="flex items-baseline gap-2 mb-2">
        <span className="text-[24px] font-mono font-extrabold tnum tracking-tight">
          <AnimatedNumber value={last} decimals={1}/>
        </span>
        <span className="text-[11px] font-mono text-muted">ms · current</span>
      </div>
      <div style={{ height: 200 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="latGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00DC82" stopOpacity={0.08}/>
                <stop offset="100%" stopColor="#00DC82" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#1F1F23" horizontal={true} vertical={false} strokeDasharray="0"/>
            <XAxis dataKey="t" axisLine={false} tickLine={false} tick={{ fill: '#4A4A52', fontSize: 10 }} interval={6}/>
            <YAxis tickCount={4} axisLine={false} tickLine={false} tick={{ fill: '#4A4A52', fontSize: 10 }} width={40} domain={[0, (m) => Math.max(120, m * 1.15)]}/>
            <Tooltip
              cursor={{ stroke: '#2A2A30', strokeDasharray: '3 3' }}
              contentStyle={{ background: '#131316', border: 'none', borderRadius: 8, padding: '8px 10px', boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }}
              labelStyle={{ display: 'none' }}
              itemStyle={{ color: '#EDEDEF', fontFamily: 'Geist Mono', fontSize: 11 }}
              formatter={(v) => [`${(+v).toFixed(1)} ms`, 'latency']}
            />
            <Area type="monotone" dataKey="v" stroke="none" fill="url(#latGrad)" isAnimationActive={false}/>
            <Line type="monotone" dataKey="v" stroke="#00DC82" strokeWidth={1.5} dot={false}
                  activeDot={{ r: 3, fill: '#00DC82', stroke: '#0A0A0B', strokeWidth: 2 }}
                  isAnimationActive={true} animationDuration={800} animationEasing="ease-out"/>
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

/* ─────────────────────────  TOPOLOGY  ───────────────────────── */
function TopologyCard({ nodeCpu, deviceState, onOpen, simCounts }) {
  const W = 320, H = 230;
  const cloud = { x: W / 2, y: 22 };

  // ── Active nodes from simCounts ──────────────────────────────────
  const n      = Math.max(1, simCounts?.fogNodes ?? 1);
  const active = FOG_NODES.slice(0, n);

  // Adaptive radius: shrinks as node count grows
  const r = n <= 1 ? 22 : n <= 3 ? 19 : n <= 5 ? 15 : n <= 8 ? 11 : 9;

  // Horizontal padding keeps circles inside the viewBox
  const padX  = r + 10;
  const nodeY = n <= 3 ? 128 : 120;

  const nodePos = active.map((node, i) => ({
    ...node,
    x: n === 1 ? W / 2 : padX + (i * (W - padX * 2)) / (n - 1),
    y: nodeY,
  }));

  // Quick id→position lookup
  const posMap   = Object.fromEntries(nodePos.map((p) => [p.id, p]));
  const activeSet = new Set(nodePos.map((p) => p.id));

  // Device dots: only when circles are large enough not to be cluttered
  const showDots  = n <= 6;
  const dotDist   = r + 12;
  const dotDevices = showDots
    ? DEVICES.filter((d) => activeSet.has(d.fogNode))
    : [];

  const colorFor = (cpu) => cpu > 80 ? '#E5484D' : cpu > 60 ? '#FFB224' : '#00DC82';

  return (
    <Card padding={20} className="h-full" layoutId="panel-topology" onClick={() => onOpen('topology')}>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[13px] font-semibold tracking-tight">Node Topology</h3>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-muted tracking-[0.1em]">
            CLOUD ↔ {n} FOG ↔ EDGE
          </span>
          <span className="text-muted opacity-60">{I.expand}</span>
        </div>
      </div>

      <svg width="100%" viewBox={`0 0 ${W} ${H}`} className="overflow-visible">
        {/* Cloud */}
        <ellipse cx={cloud.x} cy={cloud.y} rx="36" ry="11"
          fill="none" stroke="#4A4A52" strokeWidth="1" strokeDasharray="3 3"/>
        <text x={cloud.x} y={cloud.y + 3} textAnchor="middle"
          fontSize="9" fontFamily="Geist Mono" fill="#8B8B92" letterSpacing="1">CLOUD</text>

        {/* Static backbone lines cloud → each node */}
        {nodePos.map((node) => (
          <line key={`bl-${node.id}`}
            x1={cloud.x} y1={cloud.y + 11}
            x2={node.x}  y2={node.y - r}
            stroke="#1F1F23" strokeWidth="1"/>
        ))}

        {/* Animated packets cloud → each node */}
        {nodePos.map((node) => {
          const cpu = nodeCpu[node.id] ?? 40;
          const c   = colorFor(cpu);
          const dur = `${1.8 + (node.id.charCodeAt(5) % 4) * 0.35}s`;
          return (
            <g key={`pkt-${node.id}`}>
              <line
                x1={cloud.x} y1={cloud.y + 11}
                x2={node.x}  y2={node.y - r}
                stroke={c} strokeOpacity="0.4" strokeWidth="1" strokeDasharray="3 5"
              >
                <animate attributeName="stroke-dashoffset" from="0" to="-16" dur="1s" repeatCount="indefinite"/>
              </line>
              <circle r="1.5" fill={c}>
                <animateMotion dur={dur} repeatCount="indefinite"
                  path={`M${cloud.x},${cloud.y + 11} L${node.x},${node.y - r}`}/>
              </circle>
            </g>
          );
        })}

        {/* Fog node circles */}
        {nodePos.map((node) => {
          const cpu  = nodeCpu[node.id] ?? 40;
          const c    = colorFor(cpu);
          const fs   = r >= 19 ? 11 : r >= 14 ? 9 : 7;
          const lbl  = n === 1
            ? 'GATEWAY'
            : (node.name.length <= 4 ? node.name : node.name.slice(0, 3)).toUpperCase();
          return (
            <g key={node.id}>
              {/* pulse ring */}
              <circle cx={node.x} cy={node.y} r={r + 4}
                fill="none" stroke={c} strokeOpacity="0.25">
                <animate attributeName="r"
                  values={`${r + 2};${r + 7};${r + 2}`} dur="2s" repeatCount="indefinite"/>
                <animate attributeName="stroke-opacity"
                  values="0.3;0;0.3" dur="2s" repeatCount="indefinite"/>
              </circle>
              {/* body */}
              <circle cx={node.x} cy={node.y} r={r}
                fill="#131316" stroke={c} strokeWidth="1.5"/>
              {/* CPU % */}
              <text x={node.x} y={node.y + (r >= 15 ? 1 : 2)}
                textAnchor="middle" fontSize={fs} fontFamily="Geist Mono"
                fontWeight="700" fill="#EDEDEF">
                {Math.round(cpu)}
              </text>
              {/* label below circle — only when circles are big enough */}
              {r >= 11 && (
                <text x={node.x} y={node.y + r + 9}
                  textAnchor="middle" fontSize="7" fontFamily="Geist Mono"
                  fill="#8B8B92" letterSpacing="0.5">
                  {lbl}
                </text>
              )}
            </g>
          );
        })}

        {/* Device dots orbiting their fog node */}
        {dotDevices.map((d) => {
          const parent = posMap[d.fogNode];
          if (!parent) return null;
          const peers = dotDevices.filter((x) => x.fogNode === d.fogNode);
          const idx   = peers.indexOf(d);
          const angle = (Math.PI * 2 * idx) / peers.length - Math.PI / 2;
          const x = parent.x + Math.cos(angle) * dotDist;
          const y = parent.y + Math.sin(angle) * dotDist;
          const s = deviceState[d.id];
          const c = s?.status === 'WARNING' ? '#FFB224'
                  : s?.status === 'OFFLINE'  ? '#4A4A52' : '#00DC82';
          return (
            <circle key={d.id} cx={x} cy={y} r="1.8" fill={c}>
              <title>{d.id}</title>
            </circle>
          );
        })}
      </svg>

      <div className="mt-2 grid grid-cols-3 gap-2 text-[10px] font-mono">
        <span className="flex items-center gap-1.5 text-dim"><span className="w-1.5 h-1.5 rounded-full bg-accent"/>&lt;60%</span>
        <span className="flex items-center gap-1.5 text-dim"><span className="w-1.5 h-1.5 rounded-full bg-warn"/>60–80%</span>
        <span className="flex items-center gap-1.5 text-dim"><span className="w-1.5 h-1.5 rounded-full bg-crit"/>&gt;80%</span>
      </div>
    </Card>
  );
}

/* ─────────────────────────  CPU PER NODE  ───────────────────────── */
function CpuPerNodeCard({ nodeCpu, onOpen, simCounts }) {
  const nodes = FOG_NODES.slice(0, simCounts?.fogNodes ?? FOG_NODES.length);
  const data = nodes.map((n) => ({ name: n.name, id: n.id, cpu: Math.round(nodeCpu[n.id] ?? 0) }));
  return (
    <Card padding={20} layoutId="panel-cpu" onClick={() => onOpen('cpu')}>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[13px] font-semibold tracking-tight">CPU per Node</h3>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-muted tracking-[0.1em]">{nodes.length} NODES</span>
          <span className="text-muted opacity-60">{I.expand}</span>
        </div>
      </div>
      <div style={{ height: 200 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barCategoryGap={28}>
            <CartesianGrid stroke="#1F1F23" horizontal={true} vertical={false}/>
            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#8B8B92', fontSize: 10, fontFamily: 'Geist Mono' }}/>
            <YAxis domain={[0, 100]} tickCount={4} axisLine={false} tickLine={false} tick={{ fill: '#4A4A52', fontSize: 10 }} width={40} unit="%"/>
            <Tooltip
              cursor={{ fill: 'rgba(255,255,255,0.03)' }}
              contentStyle={{ background: '#131316', border: 'none', borderRadius: 8, padding: '8px 10px', boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }}
              labelStyle={{ color: '#8B8B92', fontFamily: 'Geist Mono', fontSize: 10, marginBottom: 2 }}
              itemStyle={{ color: '#EDEDEF', fontFamily: 'Geist Mono', fontSize: 11 }}
              formatter={(v) => [`${v}%`, 'cpu']}
            />
            <Bar dataKey="cpu" radius={[5, 5, 0, 0]} animationDuration={600} animationEasing="ease-out">
              {data.map((d, i) => (
                <Cell key={i} fill={d.cpu > 80 ? '#E5484D' : d.cpu > 60 ? '#FFB224' : '#00DC82'} fillOpacity={d.cpu > 60 ? 0.95 : 0.85}/>
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

/* ─────────────────────────  TASKS RATE  ───────────────────────── */
function TasksRateCard({ data, onOpen }) {
  const last = data[data.length - 1]?.v ?? 0;
  return (
    <Card padding={20} layoutId="panel-tasks" onClick={() => onOpen('tasks')}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <h3 className="text-[13px] font-semibold tracking-tight">Task Execution Rate</h3>
          <Pill tone="yellow" className="!py-0">AMBER</Pill>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-muted tracking-[0.1em]">TASKS / SEC</span>
          <span className="text-muted opacity-60">{I.expand}</span>
        </div>
      </div>
      <div className="flex items-baseline gap-2 mb-2">
        <span className="text-[24px] font-mono font-extrabold tnum tracking-tight">
          <AnimatedNumber value={last}/>
        </span>
        <span className="text-[11px] font-mono text-muted">t/s · current</span>
      </div>
      <div style={{ height: 170 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="tasksGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFB224" stopOpacity={0.08}/>
                <stop offset="100%" stopColor="#FFB224" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#1F1F23" horizontal={true} vertical={false}/>
            <XAxis dataKey="t" axisLine={false} tickLine={false} tick={{ fill: '#4A4A52', fontSize: 10 }} interval={6}/>
            <YAxis tickCount={4} axisLine={false} tickLine={false} tick={{ fill: '#4A4A52', fontSize: 10 }} width={40}/>
            <Tooltip
              cursor={{ stroke: '#2A2A30', strokeDasharray: '3 3' }}
              contentStyle={{ background: '#131316', border: 'none', borderRadius: 8, padding: '8px 10px', boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }}
              labelStyle={{ display: 'none' }}
              itemStyle={{ color: '#EDEDEF', fontFamily: 'Geist Mono', fontSize: 11 }}
              formatter={(v) => [`${v} t/s`, 'rate']}
            />
            <Area type="monotone" dataKey="v" stroke="#FFB224" strokeWidth={1.5} fill="url(#tasksGrad)"
                  isAnimationActive={true} animationDuration={800}/>
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

/* ─────────────────────────  ALERTS  ───────────────────────── */
function AlertsCard({ alerts, onOpen }) {
  return (
    <Card padding={20} className="h-[290px] flex flex-col" layoutId="panel-alerts" onClick={() => onOpen('alerts')}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <h3 className="text-[13px] font-semibold tracking-tight">Alerts</h3>
          <Pill tone={alerts.length ? 'yellow' : 'gray'}>{alerts.length} ACTIVE</Pill>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-muted tracking-[0.1em]">LATENCY &gt; 100ms</span>
          <span className="text-muted opacity-60">{I.expand}</span>
        </div>
      </div>
      <div className="flex-1 overflow-hidden flex flex-col gap-1.5">
        <AnimatePresence initial={false}>
          {alerts.length === 0 && (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="flex-1 flex flex-col items-center justify-center text-center"
            >
              <div className="text-muted mb-2">{I.bell}</div>
              <div className="text-[11px] font-mono text-muted tracking-[0.1em]">NO ACTIVE ALERTS</div>
              <div className="text-[10px] font-mono text-muted mt-1">All thresholds nominal</div>
            </motion.div>
          )}
          {alerts.map((a) => <AlertRow key={a.id} alert={a}/>)}
        </AnimatePresence>
      </div>
    </Card>
  );
}

function AlertRow({ alert }) {
  const color = alert.tone === 'red' ? '#E5484D' : '#FFB224';
  const [shimmer, setShimmer] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setShimmer(false), 250);
    return () => clearTimeout(t);
  }, []);
  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -12 }}
      transition={{ duration: 0.3, ease: EASE }}
      layout
      className="relative flex items-start gap-2.5 pl-2.5 py-1.5 overflow-hidden"
      style={{ borderLeft: `2px solid ${color}` }}
    >
      {shimmer && (
        <motion.div
          className="absolute inset-y-0 pointer-events-none"
          initial={{ x: -40, width: 40, opacity: 0.6 }}
          animate={{ x: 400, opacity: 0 }}
          transition={{ duration: 0.7, ease: EASE }}
          style={{ background: `linear-gradient(90deg, transparent, ${color}33, transparent)` }}
        />
      )}
      <span className="mt-px shrink-0" style={{ color }}>{I.warn}</span>
      <div className="flex-1 min-w-0">
        <div className="text-[11px] font-mono tracking-[0.06em] font-medium" style={{ color }}>
          {alert.severity}
        </div>
        <div className="text-[12px] text-text leading-snug truncate">{alert.msg}</div>
      </div>
      <div className="text-[10px] font-mono text-muted tnum shrink-0">
        {new Date(alert.ts).toLocaleTimeString('en-GB', { hour12: false })}
      </div>
    </motion.div>
  );
}

/* ─────────────────────────  BANDWIDTH  ───────────────────────── */
function BandwidthCard({ bandwidth, onOpen, simCounts }) {
  const nodes = FOG_NODES.slice(0, simCounts?.fogNodes ?? FOG_NODES.length);
  const max = Math.max(...nodes.map((n) => bandwidth[n.id] ?? 0), 100);
  return (
    <Card padding={20} className="h-[290px]" layoutId="panel-bandwidth" onClick={() => onOpen('bandwidth')}>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[13px] font-semibold tracking-tight">Bandwidth Usage</h3>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-muted tracking-[0.1em]">Mbps · PER NODE</span>
          <span className="text-muted opacity-60">{I.expand}</span>
        </div>
      </div>
      <div className="flex flex-col gap-3.5">
        {nodes.map((n) => {
          const v = bandwidth[n.id] ?? 0;
          const pct = (v / max) * 100;
          return <BandwidthBar key={n.id} node={n} v={v} pct={pct}/>;
        })}
      </div>
    </Card>
  );
}

function BandwidthBar({ node, v, pct }) {
  const prev = useRef(v);
  const [pulse, setPulse] = useState(false);
  useEffect(() => {
    if (v > prev.current) {
      setPulse(true);
      const t = setTimeout(() => setPulse(false), 600);
      prev.current = v;
      return () => clearTimeout(t);
    }
    prev.current = v;
  }, [v]);
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] font-mono mb-1.5">
        <span className="text-text">
          <span className="text-muted">{node.id}</span> <span className="ml-1">{node.name}</span>
        </span>
        <span className="text-dim tnum">
          <AnimatedNumber value={v} /> <span className="text-muted">Mbps</span>
        </span>
      </div>
      <div className="relative h-1.5 bg-[#0E0E11] border border-line rounded-full overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ background: '#00DC82' }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: EASE }}
        />
        {pulse && (
          <motion.span
            initial={{ opacity: 1, scale: 1 }}
            animate={{ opacity: 0, scale: 1.6 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="absolute top-1/2 rounded-full"
            style={{
              left: `calc(${pct}% - 4px)`, width: 4, height: 4,
              transform: 'translateY(-50%)', background: '#00DC82',
              boxShadow: '0 0 0 2px rgba(0,220,130,0.4)',
            }}
          />
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────  TERMINAL (char-by-char typing)  ───────────────────────── */
function TerminalCard({ logs, onOpen }) {
  return (
    <Card padding={0} className="h-[290px] overflow-hidden flex flex-col" layoutId="panel-logs" onClick={() => onOpen('logs')}>
      <div className="flex items-center justify-between px-5 py-3 border-b border-line">
        <div className="flex items-center gap-2.5">
          <div className="flex gap-1">
            <span className="w-2 h-2 rounded-full bg-[#2A2A30]"/>
            <span className="w-2 h-2 rounded-full bg-[#2A2A30]"/>
            <span className="w-2 h-2 rounded-full bg-[#2A2A30]"/>
          </div>
          <h3 className="text-[13px] font-semibold tracking-tight">System Log</h3>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-muted tracking-[0.1em]">/var/log/fogwatch.log</span>
          <span className="text-muted opacity-60">{I.expand}</span>
        </div>
      </div>
      <TerminalBody logs={logs} fontSize={11}/>
    </Card>
  );
}

function TerminalBody({ logs, fontSize = 11, lineHeight = 1.7 }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [logs]);
  const colorOf = (lvl) => lvl === 'ERROR' ? '#E5484D' : lvl === 'WARN' ? '#FFB224' : '#22D3EE';
  return (
    <div
      ref={ref}
      className="flex-1 overflow-y-auto px-5 py-2.5 font-mono"
      style={{ background: '#050505', fontSize, lineHeight, minHeight: 0 }}
    >
      {logs.length === 0 && (
        <div className="text-muted">[INFO] Waiting for log stream...</div>
      )}
      {logs.map((l, i) => {
        const isLast = i === logs.length - 1;
        return (
          <div key={l.id} className="flex gap-2 whitespace-nowrap">
            <span className="text-muted tnum shrink-0">
              {new Date(l.ts).toLocaleTimeString('en-GB', { hour12: false })}
            </span>
            <span style={{ color: colorOf(l.lvl), width: 48 }} className="font-medium shrink-0">[{l.lvl}]</span>
            {isLast
              ? <TypingLine text={l.m}/>
              : <span className="text-[#C9C9CE] truncate">{l.m}</span>}
          </div>
        );
      })}
    </div>
  );
}

function TypingLine({ text }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setN(i);
      if (i >= text.length) clearInterval(id);
    }, 15);
    return () => clearInterval(id);
  }, [text]);
  return (
    <span className="text-[#C9C9CE] truncate">
      {text.slice(0, n)}
      {n < text.length && <span className="text-accent">▌</span>}
    </span>
  );
}

/* ─────────────────────────  DEVICES TABLE  ───────────────────────── */
function DevicesTable({ rawDevices, deviceState, onOpen, simCounts }) {
  const hasReal = rawDevices && rawDevices.length > 0;
  const count   = simCounts?.devices ?? (hasReal ? rawDevices.length : DEVICES.length);

  /* ── Build rows from real scan data or fall back to mock ── */
  const rows = hasReal
    ? rawDevices.slice(0, count).map((dev) => ({
        key:      dev.ip ?? dev.id ?? String(Math.random()),
        id:       dev.ip ?? dev.id ?? '—',
        vendor:   dev.vendor ?? dev.type ?? 'Unknown Device',
        fogNode:  dev.fog_node ?? dev.fogNode ?? dev.node ?? '—',
        latency:  +(dev.latency ?? dev.execution_time ?? 0),
        status:   (dev.status ?? 'active').toUpperCase(),
        lastSeen: 'just now',
        isMock:   false,
      }))
    : DEVICES.slice(0, count).map((d) => {
        const s   = deviceState[d.id] ?? {};
        const ago = Math.max(0, Math.round((Date.now() - (s.lastSeen ?? Date.now())) / 1000));
        return {
          key:      d.id,
          id:       d.id,
          vendor:   d.type,
          fogNode:  d.fogNode,
          latency:  s.latency ?? 0,
          status:   s.status ?? 'ACTIVE',
          lastSeen: ago === 0 ? 'just now' : `${ago}s ago`,
          isMock:   true,
        };
      });

  const onlineCount = rows.filter((r) => r.status !== 'OFFLINE').length;
  const cols = ['Device ID', 'Vendor', 'Fog Node', 'Latency', 'Status', 'Last Seen'];

  return (
    <Card padding={0} layoutId="panel-devices" onClick={() => onOpen('devices')}>
      <div className="flex items-center justify-between px-5 py-4 border-b border-line">
        <div className="flex items-center gap-2.5">
          <h3 className="text-[13px] font-semibold tracking-tight">Connected Devices</h3>
          <Pill tone="gray">{onlineCount} / {rows.length} ONLINE</Pill>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-muted tracking-[0.1em]">
            {hasReal ? 'LIVE SCAN · IP' : 'SORTED · DEVICE ID'}
          </span>
          <span className="text-muted opacity-60">{I.expand}</span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-[12px]">
          <thead>
            <tr className="text-left">
              {cols.map((c) => (
                <th key={c} className="px-5 py-2.5 text-[10px] font-mono text-muted tracking-[0.12em] uppercase font-medium border-b border-line">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const latColor = r.latency > 100 ? '#FFB224' : '#00DC82';
              const tone     = r.status === 'ACTIVE' ? 'green' : r.status === 'WARNING' ? 'yellow' : 'gray';
              return (
                <tr key={r.key}
                    className="hover:bg-surface2 transition-colors duration-150"
                    style={{ borderBottom: i === rows.length - 1 ? 'none' : '1px solid #1A1A1F' }}>
                  <td className="px-5 py-2.5 font-mono tnum" style={{ color: hasReal ? '#00DC82' : '#EDEDEF' }}>{r.id}</td>
                  <td className="px-5 py-2.5 text-dim">{r.vendor}</td>
                  <td className="px-5 py-2.5"><Pill tone="neutral">{r.fogNode}</Pill></td>
                  <td className="px-5 py-2.5 font-mono tnum" style={{ color: latColor }}>
                    <FlashCell value={r.latency.toFixed(1)} tone={latColor}>
                      {r.latency.toFixed(1)} <span className="text-muted">ms</span>
                    </FlashCell>
                  </td>
                  <td className="px-5 py-2.5"><Pill tone={tone} dot>{r.status}</Pill></td>
                  <td className="px-5 py-2.5 font-mono tnum text-muted">{r.lastSeen}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/* ─────────────────────────  LIVE MONITOR BANNER  ───────────────────────── */
function LiveMonitorBanner({ onRefresh, isLive }) {
  const specs = [
    { label: 'ENDPOINT', value: 'localhost:5000' },
    { label: 'INTERVAL', value: '5 s'           },
    { label: 'PROTOCOL', value: 'HTTP / REST'   },
  ];

  return (
    <Card padding={16} accentTop>
      <div className="flex items-center gap-5">

        {/* Status cluster */}
        <div className="flex items-center gap-3 shrink-0">
          <LiveDot size={7} color={isLive ? '#00DC82' : '#FFB224'} />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold tracking-tight">Live Network Monitor</span>
              <AnimatePresence mode="wait">
                <motion.div
                  key={isLive ? 'live' : 'conn'}
                  initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -4 }}
                  transition={{ duration: 0.15, ease: EASE }}
                >
                  <Pill tone={isLive ? 'green' : 'yellow'}>{isLive ? 'ACTIVE' : 'CONNECTING'}</Pill>
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="text-[10px] font-mono text-muted tracking-[0.08em] mt-0.5">
              Auto-scanning fog network · iFogSim v2 · Polling every 5 s
            </div>
          </div>
        </div>

        {/* Spec pills — hidden on narrow layouts */}
        <div className="hidden lg:flex items-center gap-1 flex-1">
          {specs.map(({ label, value }) => (
            <div key={label}
              className="flex items-center gap-2 px-3 h-7 rounded-[6px] border border-line bg-bg"
            >
              <span className="text-[9px] font-mono text-muted tracking-[0.15em] uppercase">{label}</span>
              <span className="text-[10px] font-mono text-dim">{value}</span>
            </div>
          ))}
        </div>

        {/* Action button — pushed to the right */}
        <button
          onClick={onRefresh}
          className="ml-auto shrink-0 h-8 px-4 inline-flex items-center gap-2 text-[12px] font-semibold rounded-[6px] bg-accent text-[#0A1A12] hover:brightness-110 transition-all duration-150"
          style={{ transitionTimingFunction: 'cubic-bezier(0.32,0.72,0,1)' }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center' }}>{I.activity}</span>
          Start Live Monitor
        </button>

      </div>
    </Card>
  );
}
