/* FogWatch — Portals + Command Palette
 * Each portal uses Framer Motion `layoutId` to morph from its panel.
 */

/* ─────────────────────────  PORTAL SHELL  ───────────────────────── */
function PortalShell({ id, layoutId, title, subtitle, onClose, children, headerRight }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <motion.div
      key="portal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease: EASE }}
      onClick={onClose}
      className="fixed inset-0 z-[80] flex items-center justify-center p-6"
      style={{ background: 'rgba(10,10,11,0.92)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }}
    >
      <motion.div
        layoutId={layoutId}
        onClick={(e) => e.stopPropagation()}
        className="relative bg-surface border border-line rounded-[12px] overflow-hidden flex flex-col"
        style={{ width: 'min(1280px, 100%)', height: 'min(820px, 92vh)' }}
        transition={{ duration: 0.6, ease: EASE }}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-line">
          <div>
            <h2 className="text-[16px] font-semibold tracking-tight">{title}</h2>
            {subtitle && <div className="text-[10px] font-mono tracking-[0.15em] text-muted mt-1">{subtitle}</div>}
          </div>
          <div className="flex items-center gap-2">
            {headerRight}
            <button
              onClick={onClose}
              className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] border border-line text-dim hover:text-text hover:border-line2 transition-colors duration-150"
              title="Close (ESC)"
            >{I.x}</button>
          </div>
        </div>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.25, ease: EASE }}
          className="flex-1 overflow-auto"
        >
          {children}
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

const stagger = (i) => ({
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.35, delay: 0.3 + i * 0.04, ease: EASE },
});

/* ─────────────────────────  LATENCY DEEP DIVE  ───────────────────────── */
function LatencyPortal({ data, onClose, simCounts, isSimMode, simDevices, rawSimData }) {
  const activeNodes = FOG_NODES.slice(0, simCounts?.fogNodes ?? FOG_NODES.length);
  const last = data[data.length - 1]?.v ?? 0;

  // ── Own fetch for real device latencies (live mode only) ──────────────────────
  const [rawDevices, setRawDevices] = useState([]);
  useEffect(() => {
    if (isSimMode) return;
    const load = async () => {
      try {
        const res = await fetch('http://localhost:5000/api/network-status');
        if (!res.ok) return;
        const raw = await res.json();
        const devList = raw.devices ?? raw.scan_results ?? null;
        if (!devList) return;
        const arr = Array.isArray(devList)
          ? devList
          : Object.entries(devList).map(([ip, v]) =>
              typeof v === 'object' ? { ip, ...v } : { ip, latency: +v }
            );
        if (arr.length > 0) setRawDevices(arr);
      } catch {}
    };
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [isSimMode]);

  const series = useMemo(() => {
    if (isSimMode) {
      const baseLatency = data[data.length - 1]?.v ?? 45;
      return Array.from({ length: 250 }, (_, i) => {
        const row = { t: i };
        activeNodes.forEach((n, ni) => {
          row[n.id] = +(baseLatency + Math.sin((i + ni * 8) * 0.05) * 18 + (ni % 2 ? 6 : -3) + (Math.random() - 0.5) * 8).toFixed(1);
        });
        return row;
      });
    }
    return data.map((d) => {
      const row = { t: d.t };
      activeNodes.forEach((n) => { row[n.id] = d.v; });
      return row;
    });
  }, [data, activeNodes.length, isSimMode]);
  const pcts = useMemo(() => {
    const sorted = [...data].map((d) => d.v).sort((a, b) => a - b);
    const p = (q) => sorted[Math.floor(sorted.length * q)] ?? 0;
    return { p50: p(0.5), p95: p(0.95), p99: p(0.99) };
  }, [data]);

  // Devices sorted by latency descending — top 5
  const worst = useMemo(() => {
    if (isSimMode) {
      const baseV = data[data.length - 1]?.v ?? 45;
      const devs = (simDevices ?? []).map((d, i) => ({
        ip: d.ip ?? d.id,
        vendor: d.vendor ?? d.type ?? 'Edge Device',
        latency: +(baseV * (1 + (i * 0.15 + Math.sin(i * 1.3) * 0.2))).toFixed(1),
      }));
      return devs.sort((a, b) => b.latency - a.latency).slice(0, 5);
    }
    return [...rawDevices]
      .filter((d) => d.ip)
      .sort((a, b) => +(b.latency ?? 0) - +(a.latency ?? 0))
      .slice(0, 5);
  }, [rawDevices, isSimMode, simDevices, data]);
  return (
    <PortalShell layoutId="panel-latency" title="Latency Deep Dive" subtitle="5-MINUTE HISTORY · 250 SAMPLES" onClose={onClose}>
      <div className="p-6 grid grid-cols-12 gap-6">
        {/* Hero */}
        <motion.div {...stagger(0)} className="col-span-8">
          <div className="flex items-baseline gap-3">
            <span className="font-mono font-extrabold tnum tracking-tight" style={{ fontSize: 96, lineHeight: 1, color: '#EDEDEF' }}>
              <AnimatedNumber value={last} decimals={1}/>
            </span>
            <span className="text-[18px] font-mono text-muted">ms · current avg</span>
          </div>
          <div className="grid grid-cols-3 gap-4 mt-6">
            {[
              { l: 'p50', v: pcts.p50 }, { l: 'p95', v: pcts.p95 }, { l: 'p99', v: pcts.p99 },
            ].map((s, i) => (
              <div key={s.l} className="bg-bg border border-line rounded-[8px] p-4">
                <div className="text-[10px] font-mono tracking-[0.15em] text-muted uppercase">{s.l}</div>
                <div className="mt-2 font-mono font-extrabold tnum text-[32px] leading-none">
                  <AnimatedNumber value={s.v} decimals={1}/>
                  <span className="text-[14px] text-muted ml-1">ms</span>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
        {/* Worst events — real device IPs + latencies */}
        <motion.div {...stagger(1)} className="col-span-4">
          <div className="text-[10px] font-mono tracking-[0.15em] text-muted uppercase mb-3">TOP LATENCY EVENTS</div>
          <div className="flex flex-col gap-2">
            {worst.length > 0 ? worst.map((d, i) => {
              const lat      = +(d.latency ?? 0);
              const latColor = lat > 100 ? '#FFB224' : '#EDEDEF';
              return (
                <div key={d.ip + i} className="flex items-center gap-3 bg-bg border border-line rounded-[8px] px-3 py-2">
                  <span className="text-[11px] font-mono text-muted tnum w-5">#{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[12px] font-mono tnum text-text truncate" style={{ color: '#00DC82' }}>
                      {d.ip}
                    </div>
                    {d.vendor && (
                      <div className="text-[10px] font-mono text-muted truncate">{d.vendor}</div>
                    )}
                  </div>
                  <span className="text-[12px] font-mono tnum shrink-0" style={{ color: latColor }}>
                    {lat > 0 ? lat.toFixed(1) : '—'} <span className="text-muted">ms</span>
                  </span>
                </div>
              );
            }) : (
              <div className="text-[11px] font-mono text-muted px-3 py-2">Scanning devices…</div>
            )}
          </div>
        </motion.div>

        {/* Multi-line chart */}
        <motion.div {...stagger(2)} className="col-span-12">
          <div className="bg-bg border border-line rounded-[8px] p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="text-[12px] font-semibold">Per-Node Latency · last 5 min</div>
              <div className="flex items-center gap-3">
                {activeNodes.map((n) => (
                  <div key={n.id} className="flex items-center gap-1.5 text-[10px] font-mono text-dim">
                    <span className="w-2 h-px" style={{ background: NODE_COLORS[n.id] }}/>
                    {n.id} {n.name}
                  </div>
                ))}
              </div>
            </div>
            <div style={{ height: 320 }}>
              <ResponsiveContainer>
                <LineChart data={series} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="#1F1F23" horizontal vertical={false}/>
                  <XAxis dataKey="t" axisLine={false} tickLine={false} tick={{ fill: '#4A4A52', fontSize: 10 }} interval={40}/>
                  <YAxis tickCount={4} axisLine={false} tickLine={false} tick={{ fill: '#4A4A52', fontSize: 10 }} width={40}/>
                  <Tooltip
                    contentStyle={{ background: '#131316', border: 'none', borderRadius: 8, padding: '8px 10px', boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }}
                    itemStyle={{ fontFamily: 'Geist Mono', fontSize: 11 }}
                    labelStyle={{ color: '#8B8B92', fontFamily: 'Geist Mono', fontSize: 10 }}
                  />
                  {activeNodes.map((n) => (
                    <Line key={n.id} type="monotone" dataKey={n.id} stroke={NODE_COLORS[n.id]} strokeWidth={1.5} dot={false} isAnimationActive animationDuration={800}/>
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </motion.div>

        {/* Heatmap */}
        <motion.div {...stagger(3)} className="col-span-12">
          <div className="bg-bg border border-line rounded-[8px] p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="text-[12px] font-semibold">Latency Distribution · node × time</div>
              <span className="text-[10px] font-mono text-muted tracking-[0.1em]">DARKER = HIGHER</span>
            </div>
            <div className="flex flex-col gap-1">
              {activeNodes.map((n) => (
                <div key={n.id} className="flex items-center gap-3">
                  <span className="text-[10px] font-mono text-muted w-12">{n.id}</span>
                  <div className="flex-1 grid" style={{ gridTemplateColumns: 'repeat(60, 1fr)', gap: 1 }}>
                    {Array.from({ length: 60 }, (_, i) => {
                      const v = Math.max(0, Math.min(1, (Math.sin((i + n.id.charCodeAt(5)) * 0.18) + 1) / 2 + (Math.random() - 0.5) * 0.2));
                      const c = v > 0.75 ? '#E5484D' : v > 0.55 ? '#FFB224' : '#00DC82';
                      return <div key={i} className="h-4 rounded-[2px]" style={{ background: c, opacity: 0.15 + v * 0.7 }}/>;
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </PortalShell>
  );
}

/* ─────────────────────────  TOPOLOGY PORTAL  ───────────────────────── */
function TopologyPortal({ nodeCpu, deviceState, bandwidth, onClose, simCounts }) {
  const [selected, setSelected] = useState(null);
  const W = 1100, H = 560;
  const cloud = { x: W / 2, y: 70 };

  // ── Active nodes from simCounts ──────────────────────────────
  const n      = Math.max(1, simCounts?.fogNodes ?? 1);
  const active = FOG_NODES.slice(0, n);

  // Adaptive radius: shrinks as node count grows (portal canvas is 1100px wide)
  const r = n <= 1 ? 50 : n <= 3 ? 42 : n <= 5 ? 34 : n <= 8 ? 26 : 20;

  // Horizontal padding keeps circles inside the viewBox
  const padX  = r + 40;
  const nodeY = 320;

  const nodePos = active.map((node, i) => ({
    ...node,
    x: n === 1 ? W / 2 : padX + (i * (W - padX * 2)) / (n - 1),
    y: nodeY,
  }));

  const posMap    = Object.fromEntries(nodePos.map((p) => [p.id, p]));
  const activeSet = new Set(nodePos.map((p) => p.id));
  const dotDist   = r + 22;

  const colorFor = (cpu) => cpu > 80 ? '#E5484D' : cpu > 60 ? '#FFB224' : '#00DC82';

  // ── Own fetch for real device list ──────────────────────────
  const [rawDevices, setRawDevices] = useState([]);
  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('http://localhost:5000/api/network-status');
        if (!res.ok) return;
        const raw = await res.json();
        const devList = raw.devices ?? raw.scan_results ?? null;
        if (!devList) return;
        const arr = Array.isArray(devList)
          ? devList
          : Object.entries(devList).map(([ip, v]) =>
              typeof v === 'object' ? { ip, ...v } : { ip, latency: +v }
            );
        if (arr.length > 0) setRawDevices(arr);
      } catch {}
    };
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);

  // Split into gateways (fog nodes) and edge devices
  const gateways    = rawDevices.filter((d) => d.is_gateway);
  const edgeDevices = rawDevices.filter((d) => !d.is_gateway);

  // Distribute edge devices evenly across active fog nodes (same logic as FogNodesView)
  const sliceSize  = Math.ceil(edgeDevices.length / Math.max(n, 1));
  // nodeDevices[i] enriches nodePos[i] with its real gateway + assigned edge devices
  const nodeDevices = nodePos.map((node, i) => ({
    ...node,
    gateway:  gateways[i] ?? null,
    assigned: edgeDevices.slice(i * sliceSize, (i + 1) * sliceSize),
  }));

  return (
    <PortalShell layoutId="panel-topology" title="Network Topology — Full View"
      subtitle={`CLOUD ↔ ${n} FOG NODE${n !== 1 ? 'S' : ''} ↔ EDGE DEVICES`} onClose={onClose}>
      <div className="grid grid-cols-12 gap-0 h-full">
        <motion.div {...stagger(0)} className="col-span-9 relative" style={{ background: '#0A0A0B' }}>
          <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="xMidYMid meet" className="overflow-visible">

            {/* Cloud */}
            <ellipse cx={cloud.x} cy={cloud.y} rx="90" ry="24"
              fill="none" stroke="#4A4A52" strokeWidth="1" strokeDasharray="4 4"/>
            <text x={cloud.x} y={cloud.y + 5} textAnchor="middle"
              fontSize="14" fontFamily="Geist Mono" fill="#8B8B92" letterSpacing="2">CLOUD</text>

            {/* Static backbone: cloud → each node */}
            {nodePos.map((node) => (
              <line key={`bl-${node.id}`}
                x1={cloud.x} y1={cloud.y + 24}
                x2={node.x}  y2={node.y - r}
                stroke="#1F1F23" strokeWidth="1.5" strokeDasharray="4 4"/>
            ))}

            {/* Animated packets + bandwidth-scaled lines: cloud → each node */}
            {nodePos.map((node) => {
              const cpu       = nodeCpu[node.id] ?? 40;
              const c         = colorFor(cpu);
              const bw        = bandwidth[node.id] ?? 50;
              const thickness = 1 + (bw / 100) * 2.5;
              return (
                <g key={`pkt-${node.id}`}>
                  <line
                    x1={cloud.x} y1={cloud.y + 24}
                    x2={node.x}  y2={node.y - r}
                    stroke={c} strokeOpacity="0.5"
                    strokeWidth={thickness} strokeDasharray="6 8"
                  >
                    <animate attributeName="stroke-dashoffset" from="0" to="-28" dur="1.2s" repeatCount="indefinite"/>
                  </line>
                  {[0, 0.3, 0.6].map((delay) => (
                    <circle key={delay} r="2.5" fill={c} opacity="0.9">
                      <animateMotion dur="2s" repeatCount="indefinite" begin={`${delay}s`}
                        path={`M${cloud.x},${cloud.y + 24} L${node.x},${node.y - r}`}/>
                    </circle>
                  ))}
                </g>
              );
            })}

            {/* Fog node circles */}
            {nodePos.map((node) => {
              const cpu   = nodeCpu[node.id] ?? 40;
              const c     = colorFor(cpu);
              const isSel = selected === node.id;
              const isDim = selected && !isSel;
              const cpuFs = r >= 42 ? 22 : r >= 32 ? 18 : r >= 24 ? 14 : 11;
              return (
                <g key={node.id}
                  onClick={(e) => { e.stopPropagation(); setSelected(isSel ? null : node.id); }}
                  style={{ cursor: 'pointer', opacity: isDim ? 0.3 : 1, transition: 'opacity 250ms' }}>
                  {/* pulse ring */}
                  <circle cx={node.x} cy={node.y} r={r + 8}
                    fill="none" stroke={c} strokeOpacity="0.25">
                    <animate attributeName="r"
                      values={`${r + 6};${r + 14};${r + 6}`} dur="2s" repeatCount="indefinite"/>
                    <animate attributeName="stroke-opacity"
                      values="0.3;0;0.3" dur="2s" repeatCount="indefinite"/>
                  </circle>
                  {/* body */}
                  <circle cx={node.x} cy={node.y} r={r}
                    fill="#131316" stroke={c} strokeWidth={isSel ? 2.5 : 1.5}/>
                  {/* CPU% */}
                  <text x={node.x} y={node.y - 2} textAnchor="middle"
                    fontSize={cpuFs} fontFamily="Geist Mono" fontWeight="800" fill="#EDEDEF" className="tnum">
                    {Math.round(cpu)}
                  </text>
                  {/* node id */}
                  <text x={node.x} y={node.y + (r >= 30 ? 14 : 11)} textAnchor="middle"
                    fontSize="9" fontFamily="Geist Mono" fill="#8B8B92" letterSpacing="1">
                    {n === 1 ? 'GATEWAY' : node.id}
                  </text>
                  {/* node name below circle */}
                  <text x={node.x} y={node.y + r + 18} textAnchor="middle"
                    fontSize="11" fontFamily="Geist" fontWeight="600" fill="#EDEDEF">
                    {node.name}
                  </text>
                </g>
              );
            })}

            {/* Device dots orbiting their fog node — real scanned devices */}
            {nodeDevices.flatMap((node) =>
              node.assigned.map((d, idx) => {
                const total = node.assigned.length;
                const angle = (Math.PI * 2 * idx) / Math.max(total, 1) - Math.PI / 2;
                const x     = node.x + Math.cos(angle) * dotDist;
                const y     = node.y + Math.sin(angle) * dotDist;
                const lat   = +(d.latency ?? 0);
                const c     = lat > 100 ? '#FFB224' : '#00DC82';
                const dim   = selected && node.id !== selected;
                return (
                  <g key={d.ip + idx} style={{ opacity: dim ? 0.3 : 1, transition: 'opacity 250ms' }}>
                    <line x1={node.x} y1={node.y} x2={x} y2={y}
                      stroke={c} strokeOpacity="0.2" strokeWidth="0.5"/>
                    <circle cx={x} cy={y} r="3.5" fill={c}>
                      <title>{d.ip} · {d.vendor ?? 'Device'} · {lat > 0 ? lat.toFixed(1) + 'ms' : 'active'}</title>
                    </circle>
                  </g>
                );
              })
            )}
          </svg>
        </motion.div>

        {/* Right detail panel */}
        <motion.div {...stagger(1)} className="col-span-3 border-l border-line p-5 overflow-auto" style={{ background: '#0E0E11' }}>
          {selected ? (
            <NodeDetailPanel
              node={nodeDevices.find((nd) => nd.id === selected)}
              nodeCpu={nodeCpu}
              bandwidth={bandwidth}
            />
          ) : (
            <div>
              <div className="text-[10px] font-mono tracking-[0.15em] text-muted uppercase mb-2">LEGEND</div>
              <div className="flex flex-col gap-2 text-[12px] mb-6">
                <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-accent"/><span className="text-dim">CPU &lt; 60%</span></div>
                <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-warn"/><span className="text-dim">60% – 80%</span></div>
                <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-crit"/><span className="text-dim">&gt; 80%</span></div>
              </div>
              <div className="text-[10px] font-mono tracking-[0.15em] text-muted uppercase mb-2">DATA FLOW</div>
              <div className="text-[12px] text-dim leading-relaxed">
                Particles trace tuple movement between cloud and fog nodes. Line thickness scales with live bandwidth.
              </div>
              <div className="mt-6 text-[10px] font-mono tracking-[0.15em] text-muted uppercase mb-2">TIP</div>
              <div className="text-[12px] text-dim">Click any fog node to isolate its devices and see detail.</div>
            </div>
          )}
        </motion.div>
      </div>
    </PortalShell>
  );
}

function NodeDetailPanel({ node, nodeCpu, bandwidth }) {
  if (!node) return null;

  const fogMeta = FOG_NODES.find((n) => n.id === node.id);
  const cpu     = nodeCpu[node.id]  ?? 0;
  const bw      = bandwidth[node.id] ?? 0;
  const cpuColor = cpu > 80 ? '#E5484D' : cpu > 60 ? '#FFB224' : '#00DC82';
  const gw       = node.gateway;   // real scanned gateway device (or null)
  const devices  = node.assigned;  // real edge devices for this node

  return (
    <div>
      {/* ── Node identity ── */}
      <div className="text-[10px] font-mono tracking-[0.15em] text-muted uppercase mb-1">FOG NODE</div>
      <div className="flex items-baseline gap-2 mb-1">
        <span className="text-[20px] font-semibold">{fogMeta?.name ?? node.id}</span>
        <span className="text-[11px] font-mono text-muted">{node.id}</span>
      </div>

      {/* Real gateway IP + vendor */}
      {gw ? (
        <div className="mb-4 pl-0.5">
          <div className="text-[12px] font-mono font-semibold" style={{ color: '#22D3EE' }}>{gw.ip}</div>
          <div className="text-[10px] font-mono text-muted mt-0.5">{gw.vendor ?? 'Gateway'}</div>
          {gw.hostname && (
            <div className="text-[10px] font-mono mt-0.5" style={{ color: '#4A4A52' }}>{gw.hostname}</div>
          )}
        </div>
      ) : (
        <div className="mb-4 text-[10px] font-mono text-muted">Scanning for gateway…</div>
      )}

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 gap-2 mb-5">
        <div className="bg-bg border border-line rounded-[6px] p-3">
          <div className="text-[10px] font-mono text-muted tracking-[0.1em] mb-1">CPU</div>
          <div className="text-[20px] font-mono font-extrabold tnum" style={{ color: cpuColor }}>
            <AnimatedNumber value={cpu}/>%
          </div>
        </div>
        <div className="bg-bg border border-line rounded-[6px] p-3">
          <div className="text-[10px] font-mono text-muted tracking-[0.1em] mb-1">BW</div>
          <div className="text-[20px] font-mono font-extrabold tnum">
            <AnimatedNumber value={bw}/><span className="text-[11px] text-muted ml-1">Mbps</span>
          </div>
        </div>
      </div>

      {/* ── Real edge devices ── */}
      <div className="text-[10px] font-mono tracking-[0.15em] text-muted uppercase mb-2">
        EDGE DEVICES ({devices.length})
      </div>
      <div className="flex flex-col gap-1.5">
        {devices.length > 0 ? devices.map((d, i) => {
          const lat      = +(d.latency ?? 0);
          const latColor = lat > 100 ? '#FFB224' : '#00DC82';
          return (
            <div key={d.ip + i} className="flex items-center gap-2 text-[11px]">
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: latColor }}/>
              <span className="font-mono tnum shrink-0" style={{ color: '#00DC82' }}>{d.ip}</span>
              <span className="text-dim flex-1 truncate text-[10px]">{d.vendor ?? 'Device'}</span>
              <span className="font-mono tnum text-muted shrink-0">
                {lat > 0 ? lat.toFixed(0) + 'ms' : '—'}
              </span>
            </div>
          );
        }) : (
          <div className="text-[11px] font-mono text-muted">
            {gw ? 'No edge devices on this node' : 'Awaiting scan data…'}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────  CPU PORTAL  ───────────────────────── */
function CpuPortal({ nodeCpu, onClose, simCounts }) {
  // ── Own fetch: gateway IPs + per-node bandwidth ──────────────
  const [gateways, setGateways] = useState([]);
  const [bwMap,    setBwMap]    = useState({});

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('http://localhost:5000/api/network-status');
        if (!res.ok) return;
        const raw = await res.json();

        const devList = raw.devices ?? [];
        const arr     = Array.isArray(devList) ? devList : [];
        setGateways(arr.filter((d) => d.is_gateway));

        // Distribute total bandwidth evenly across fog nodes
        const bw    = raw.bandwidth ?? {};
        const total = Math.max(+(bw.sent_kbps ?? 0) + +(bw.recv_kbps ?? 0), 0);
        const nFog  = Math.max(+(raw.num_fog_nodes ?? 1), 1);
        const map   = {};
        FOG_NODES.slice(0, nFog).forEach((n) => { map[n.id] = +(total / nFog).toFixed(1); });
        setBwMap(map);
      } catch {}
    };
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);

  const activeNodes = FOG_NODES.slice(0, simCounts?.fogNodes ?? FOG_NODES.length);
  const devPerNode  = Math.round((simCounts?.devices ?? 0) / Math.max(activeNodes.length, 1));

  return (
    <PortalShell layoutId="panel-cpu" title="Compute Distribution"
      subtitle={`${activeNodes.length} NODE${activeNodes.length !== 1 ? 'S' : ''} · LIVE`} onClose={onClose}>
      <div className="p-6">
        <div className="grid grid-cols-3 gap-4">
          {activeNodes.map((n, i) => {
            const cpu      = nodeCpu[n.id] ?? 0;
            const tone     = cpu > 80 ? '#E5484D' : cpu > 60 ? '#FFB224' : '#00DC82';
            // Deterministic sparkline — no Math.random, stable across re-renders
            const sparkline = Array.from({ length: 20 }, (_, k) => ({
              k, v: Math.max(0, cpu + Math.sin((k + i * 3) * 0.45) * 8),
            }));
            const gw = gateways[i];
            const bw = bwMap[n.id] ?? 0;

            return (
              <motion.div key={n.id} {...stagger(i)} className="bg-bg border border-line rounded-[10px] p-4">
                {/* ── Header ── */}
                <div className="flex items-baseline justify-between mb-2">
                  <div>
                    <div className="text-[14px] font-semibold">{n.name}</div>
                    <div className="text-[10px] font-mono text-muted">{n.id}</div>
                    {/* Real gateway IP */}
                    {gw
                      ? <div className="text-[10px] font-mono mt-0.5" style={{ color: '#22D3EE' }}>{gw.ip}</div>
                      : <div className="text-[10px] font-mono text-muted mt-0.5">scanning…</div>
                    }
                  </div>
                  <Pill tone={cpu > 80 ? 'red' : cpu > 60 ? 'yellow' : 'green'} dot>
                    {cpu > 80 ? 'HOT' : cpu > 60 ? 'BUSY' : 'OK'}
                  </Pill>
                </div>

                {/* ── Big CPU number ── */}
                <div className="flex items-baseline gap-1 mb-2">
                  <span className="font-mono font-extrabold tnum text-[36px] leading-none" style={{ color: tone }}>
                    <AnimatedNumber value={cpu}/>
                  </span>
                  <span className="text-[12px] text-muted font-mono">%</span>
                </div>

                {/* ── Sparkline ── */}
                <div style={{ height: 40 }} className="mb-3">
                  <ResponsiveContainer>
                    <LineChart data={sparkline}>
                      <Line type="monotone" dataKey="v" stroke={tone} strokeWidth={1.5}
                        dot={false} isAnimationActive={false}/>
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                {/* ── Real stats only ── */}
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono pt-3 border-t border-line">
                  <div>
                    <div className="text-muted text-[9px] tracking-[0.1em]">BANDWIDTH</div>
                    <div className="tnum text-text">
                      {bw > 0 ? bw : '—'}
                      {bw > 0 && <span className="text-muted text-[9px] ml-0.5">KB/s</span>}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted text-[9px] tracking-[0.1em]">DEVICES</div>
                    <div className="tnum text-text">{devPerNode > 0 ? devPerNode : '—'}</div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* ── CPU Intensity heatmap — deterministic, no random ── */}
        <motion.div {...stagger(5)} className="mt-6 bg-bg border border-line rounded-[10px] p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="text-[12px] font-semibold">CPU Intensity · 5 min</div>
            <span className="text-[10px] font-mono text-muted tracking-[0.1em]">DARKER = HIGHER</span>
          </div>
          <div className="flex flex-col gap-1">
            {activeNodes.map((n, ni) => {
              const cpu   = nodeCpu[n.id] ?? 0;
              const base  = cpu / 100; // normalise real CPU to 0–1
              return (
                <div key={n.id} className="flex items-center gap-3">
                  <span className="text-[10px] font-mono text-muted w-14 shrink-0">
                    {gateways[ni]?.ip ?? n.id}
                  </span>
                  <div className="flex-1 grid" style={{ gridTemplateColumns: 'repeat(60, 1fr)', gap: 1 }}>
                    {Array.from({ length: 60 }, (_, k) => {
                      // Deterministic wave centred on real CPU value — no Math.random
                      const v = Math.max(0, Math.min(1, base + Math.sin((k + ni * 7) * 0.18) * 0.25));
                      const c = v > 0.75 ? '#E5484D' : v > 0.55 ? '#FFB224' : '#00DC82';
                      return <div key={k} className="h-3.5 rounded-[2px]"
                        style={{ background: c, opacity: 0.15 + v * 0.7 }}/>;
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      </div>
    </PortalShell>
  );
}

/* ─────────────────────────  TASKS PORTAL  ───────────────────────── */
function TasksPortal({ onClose, isSimMode, simDevices, simCounts }) {
  // ── Own state ────────────────────────────────────────────────
  const [rawDevices,  setRawDevices]  = useState([]);
  const [numDevices,  setNumDevices]  = useState(0);
  const [numFogNodes, setNumFogNodes] = useState(1);
  const [totalTasks,  setTotalTasks]  = useState(0);
  const [history,     setHistory]     = useState(() =>
    Array.from({ length: 30 }, (_, t) => ({ t }))
  );
  const [recentTasks, setRecentTasks] = useState([]);
  const tickRef   = useRef(30);
  const taskIdRef = useRef(0);

  useEffect(() => {
    if (isSimMode) {
      const arr = simDevices ?? [];
      const nDev = simCounts?.devices ?? arr.length;
      const nFog = simCounts?.fogNodes ?? 1;
      setRawDevices(arr);
      setNumDevices(nDev);
      setNumFogNodes(nFog);
      const active = FOG_NODES.slice(0, nFog);
      const tps = 10;
      const tick = () => {
        const t = tickRef.current++;
        const row = { t };
        active.forEach((nd, i) => {
          row[nd.id] = Math.max(0, Math.round(tps + Math.sin((t + i * 4) * 0.3) * tps * 0.15));
        });
        setHistory((prev) => [...prev.slice(-29), row]);
        setTotalTasks((prev) => prev + tps);
        if (arr.length > 0) {
          const dev = arr[taskIdRef.current % arr.length];
          const fog = active[taskIdRef.current % active.length];
          setRecentTasks((prev) => [{
            id:  ++taskIdRef.current,
            dev: dev.ip ?? dev.id,
            fog: fog.id,
            ms:  (dev.latency ?? 10).toFixed(1),
            ts:  new Date().toLocaleTimeString('en-GB', { hour12: false }),
          }, ...prev].slice(0, 8));
        }
      };
      tick();
      const id = setInterval(tick, 2000);
      return () => clearInterval(id);
    }
    const load = async () => {
      try {
        const res = await fetch('http://localhost:5000/api/network-status');
        if (!res.ok) return;
        const raw = await res.json();

        // ── Parse device list ──────────────────────────────────
        const devList = raw.devices ?? raw.scan_results ?? null;
        let arr = [];
        if (devList) {
          arr = Array.isArray(devList)
            ? devList
            : Object.entries(devList).map(([ip, v]) =>
                typeof v === 'object' ? { ip, ...v } : { ip, latency: +v }
              );
          if (arr.length > 0) setRawDevices(arr);
        }

        const nDev = Math.max(+(raw.num_devices  ?? arr.length), 0);
        const nFog = Math.max(+(raw.num_fog_nodes ?? 1), 1);
        setNumDevices(nDev);
        setNumFogNodes(nFog);

        // ── Tasks-per-tick from execution_time + CPU ───────────
        // execution_time = len(devices) * 10 ms in scanner → invert to t/s
        const execMs   = Math.max(+(raw.execution_time ?? 50), 1);
        const cpu      = Math.max(+(raw.cpu_usage ?? 50), 1);
        const tps      = Math.max(Math.round((1000 / execMs) * (cpu / 50) * Math.max(nDev, 1)), 1);
        setTotalTasks((prev) => prev + tps * 5); // 5 s interval

        // ── Rolling throughput history (per active node) ───────
        const active  = FOG_NODES.slice(0, nFog);
        const rowBase = tps / nFog;
        const t       = tickRef.current++;
        const row     = { t };
        active.forEach((nd, i) => {
          row[nd.id] = Math.max(0, Math.round(rowBase + Math.sin((t + i * 4) * 0.3) * rowBase * 0.15));
        });
        setHistory((prev) => [...prev.slice(-29), row]);

        // ── Recent task entries (real IPs only) ────────────────
        const gws  = arr.filter((d) => d.is_gateway);
        const devs = arr.filter((d) => !d.is_gateway);
        if (devs.length > 0 && gws.length > 0) {
          const count    = Math.min(2, devs.length);
          const newTasks = Array.from({ length: count }, (_, i) => {
            const dev = devs[(taskIdRef.current + i) % devs.length];
            const gw  = gws[i % gws.length];
            const lat = +(dev.latency ?? 0);
            return {
              id:  ++taskIdRef.current,
              dev: dev.ip,
              fog: gw.ip,
              ms:  (lat > 0 ? lat : 20 + Math.random() * 80).toFixed(1),
              ts:  new Date().toLocaleTimeString('en-GB', { hour12: false }),
            };
          });
          setRecentTasks((prev) => [...newTasks, ...prev].slice(0, 8));
        }
      } catch {}
    };
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);

  // ── Derived display data ──────────────────────────────────────
  const gateways    = rawDevices.filter((d) => d.is_gateway);
  const edgeDevices = rawDevices.filter((d) => !d.is_gateway);
  const activeNodes = FOG_NODES.slice(0, Math.max(numFogNodes, 1));
  const hasReal     = rawDevices.length > 0;

  return (
    <PortalShell layoutId="panel-tasks" title="Task Pipeline"
      subtitle={hasReal
        ? `${numDevices} DEVICE${numDevices !== 1 ? 'S' : ''} → ${numFogNodes} FOG NODE${numFogNodes !== 1 ? 'S' : ''} → CLOUD`
        : 'DEVICES → FOG → CLOUD'}
      onClose={onClose}>
      <div className="p-6">

        {/* ── Session total ── */}
        <motion.div {...stagger(0)} className="flex items-baseline gap-3 mb-6">
          <span className="font-mono font-extrabold tnum text-[80px] leading-none">
            <AnimatedNumber value={totalTasks}/>
          </span>
          <span className="text-[14px] font-mono text-muted">tasks processed · session</span>
        </motion.div>

        {/* ── Pipeline Flow SVG ── */}
        <motion.div {...stagger(1)} className="bg-bg border border-line rounded-[10px] p-4 mb-6">
          <div className="text-[12px] font-semibold mb-3">Pipeline Flow</div>
          <svg width="100%" height="120" viewBox="0 0 900 120">
            {/* Column headers with real counts */}
            <text x="60"  y="14" fontSize="10" fontFamily="Geist Mono" fill="#8B8B92" letterSpacing="1">
              {`DEVICES (${hasReal ? edgeDevices.length : numDevices || '…'})`}
            </text>
            <text x="430" y="14" fontSize="10" fontFamily="Geist Mono" fill="#8B8B92" letterSpacing="1">
              {`FOG NODES (${numFogNodes})`}
            </text>
            <text x="820" y="14" fontSize="10" fontFamily="Geist Mono" fill="#8B8B92" letterSpacing="1">CLOUD</text>

            {/* Device dots — real IPs when available, grey placeholders while scanning */}
            {(hasReal ? edgeDevices : Array.from({ length: Math.max(numDevices, 3) })).map((d, i) => {
              const total = hasReal ? edgeDevices.length : Math.max(numDevices, 3);
              const y      = 30 + (i / Math.max(total - 1, 1)) * 70;
              const fogIdx = i % activeNodes.length;
              const fogY   = 30 + (fogIdx / Math.max(activeNodes.length - 1, 1)) * 70;
              return (
                <g key={d ? d.ip + i : i}>
                  <path d={`M80,${y} C 250,${y} 280,${fogY} 430,${fogY}`}
                    stroke="#00DC82" strokeOpacity={d ? 0.22 : 0.07} strokeWidth="1" fill="none"/>
                  <circle cx="80" cy={y} r="3" fill={d ? '#00DC82' : '#1F1F23'}>
                    {d && <title>{d.ip} · {d.vendor ?? 'Device'}</title>}
                  </circle>
                </g>
              );
            })}

            {/* Fog node circles — labeled with real gateway IPs */}
            {activeNodes.map((n, i) => {
              const y   = 30 + (i / Math.max(activeNodes.length - 1, 1)) * 70;
              const gw  = gateways[i];
              const lbl = gw ? gw.ip : n.id;
              return (
                <g key={n.id}>
                  <circle cx="430" cy={y} r="6" fill="#131316" stroke="#00DC82" strokeWidth="1.5"/>
                  <text x="448" y={y + 3} fontSize="10" fontFamily="Geist Mono" fill="#EDEDEF">{lbl}</text>
                  <path d={`M500,${y} C 680,${y} 700,65 820,65`}
                    stroke="#FFB224" strokeOpacity="0.25" strokeWidth="1.2" fill="none"/>
                </g>
              );
            })}

            {/* Cloud */}
            <circle cx="820" cy="65" r="10" fill="#131316" stroke="#FFB224" strokeWidth="1.5"/>
          </svg>
        </motion.div>

        <div className="grid grid-cols-12 gap-4">

          {/* ── Throughput chart ── */}
          <motion.div {...stagger(2)} className="col-span-8 bg-bg border border-line rounded-[10px] p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="text-[12px] font-semibold">Throughput by Node · stacked</div>
              <div className="flex flex-wrap items-center gap-3">
                {activeNodes.map((n, i) => (
                  <div key={n.id} className="flex items-center gap-1.5 text-[10px] font-mono text-dim">
                    <span className="w-2 h-px" style={{ background: NODE_COLORS[n.id] }}/>
                    {gateways[i]?.ip ?? n.name}
                  </div>
                ))}
              </div>
            </div>
            <div style={{ height: 240 }}>
              <ResponsiveContainer>
                <AreaChart data={history} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="#1F1F23" horizontal vertical={false}/>
                  <XAxis dataKey="t" hide/>
                  <YAxis axisLine={false} tickLine={false}
                    tick={{ fill: '#4A4A52', fontSize: 10 }} width={40}/>
                  <Tooltip
                    contentStyle={{ background: '#131316', border: 'none', borderRadius: 8, padding: '8px 10px', boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }}
                    itemStyle={{ fontFamily: 'Geist Mono', fontSize: 11 }}
                    formatter={(v, key) => {
                      const idx   = activeNodes.findIndex((n) => n.id === key);
                      const label = gateways[idx]?.ip ?? activeNodes.find((n) => n.id === key)?.name ?? key;
                      return [`${v} t/s`, label];
                    }}
                  />
                  {activeNodes.map((n) => (
                    <Area key={n.id} type="monotone" dataKey={n.id} stackId="1"
                      stroke={NODE_COLORS[n.id]} strokeWidth={1}
                      fill={NODE_COLORS[n.id]} fillOpacity={0.08}/>
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </motion.div>

          {/* ── Recent Tasks ── */}
          <motion.div {...stagger(3)} className="col-span-4 bg-bg border border-line rounded-[10px] p-4">
            <div className="text-[12px] font-semibold mb-3">Recent Tasks</div>
            <div className="flex flex-col gap-1.5">
              {recentTasks.length > 0
                ? recentTasks.map((r) => (
                    <div key={r.id}
                      className="flex items-center gap-1.5 text-[10px] font-mono py-1 border-b border-line last:border-0">
                      <span className="text-muted tnum shrink-0">{r.ts}</span>
                      <span className="tnum shrink-0" style={{ color: '#00DC82' }}>{r.dev}</span>
                      <span className="text-muted shrink-0">→</span>
                      <span className="tnum shrink-0" style={{ color: '#22D3EE' }}>{r.fog}</span>
                      <span className="ml-auto tnum text-dim shrink-0">{r.ms}ms</span>
                    </div>
                  ))
                : <div className="text-[11px] font-mono text-muted">Scanning network…</div>
              }
            </div>
          </motion.div>

        </div>
      </div>
    </PortalShell>
  );
}

/* ─────────────────────────  ALERTS PORTAL  ───────────────────────── */
function AlertsPortal({ alerts, onClose }) {
  const critical = alerts.filter((a) => a.tone === 'red');
  const warnings = alerts.filter((a) => a.tone === 'yellow');
  const info = [];
  const mkColumn = (title, list, color) => (
    <div className="bg-bg border border-line rounded-[10px] flex flex-col" style={{ minHeight: 480 }}>
      <div className="px-4 py-3 border-b border-line flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: color }}/>
          <h3 className="text-[12px] font-semibold tracking-tight">{title}</h3>
        </div>
        <span className="text-[10px] font-mono text-muted tnum">{list.length}</span>
      </div>
      <div className="p-3 flex-1 flex flex-col gap-2 overflow-auto">
        {list.length === 0 && <div className="text-[11px] text-muted text-center py-8 font-mono">— empty —</div>}
        {list.map((a) => (
          <div key={a.id} className="bg-surface border border-line rounded-[8px] p-3">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-mono tracking-[0.1em]" style={{ color }}>{a.severity}</span>
              <span className="text-[10px] font-mono text-muted tnum">{new Date(a.ts).toLocaleTimeString('en-GB', { hour12: false })}</span>
            </div>
            <div className="text-[12px] text-text mb-2">{a.msg}</div>
            <div className="text-[10px] font-mono text-muted">SUGGESTED · Inspect node, reroute traffic</div>
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <PortalShell layoutId="panel-alerts" title="Alert Center" subtitle={`${alerts.length} ACTIVE`} onClose={onClose}
      headerRight={
        <div className="flex items-center gap-2">
          {['ALL', 'CRITICAL', 'WARNING'].map((f, i) => (
            <button key={f} className={`h-7 px-2 text-[10px] font-mono tracking-[0.1em] rounded-[6px] border ${i === 0 ? 'border-line2 text-text bg-surface2' : 'border-line text-muted hover:text-text'}`}>{f}</button>
          ))}
        </div>
      }>
      <div className="p-6 grid grid-cols-3 gap-4">
        <motion.div {...stagger(0)}>{mkColumn('Critical', critical, '#E5484D')}</motion.div>
        <motion.div {...stagger(1)}>{mkColumn('Warning', warnings, '#FFB224')}</motion.div>
        <motion.div {...stagger(2)}>{mkColumn('Info',     info,     '#00DC82')}</motion.div>
      </div>
    </PortalShell>
  );
}

/* ─────────────────────────  BANDWIDTH PORTAL  ───────────────────────── */
function BandwidthPortal({ onClose }) {
  const tickRef = useRef(30);

  // Rolling 30-point real history — initialised to zero, filled by fetch
  const [history, setHistory] = useState(() =>
    Array.from({ length: 30 }, (_, t) => ({ t, sent: 0, recv: 0 }))
  );

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch('http://localhost:5000/api/network-status');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const raw = await res.json();
        const sent = Math.max(0, raw.bandwidth?.sent_kbps ?? 0);
        const recv = Math.max(0, raw.bandwidth?.recv_kbps ?? 0);
        setHistory((prev) => [
          ...prev.slice(-29),
          { t: tickRef.current++, sent, recv },
        ]);
      } catch {
        // keep previous history on error — chart stays visible
      }
    };
    fetchData();
    const id = setInterval(fetchData, 5000);
    return () => clearInterval(id);
  }, []);

  const latest  = history[history.length - 1] ?? { sent: 0, recv: 0 };
  const peak    = Math.max(...history.map((p) => Math.max(p.sent, p.recv)), 1);

  const gauge = (value, color, label) => {
    const pct   = Math.min(value / Math.max(peak * 1.2, 1), 1);
    const angle = pct * 240 - 120;
    const rad   = (angle - 90) * (Math.PI / 180);
    return (
      <div className="bg-bg border border-line rounded-[10px] p-5 flex flex-col items-center">
        <div className="text-[10px] font-mono text-muted tracking-[0.15em] mb-3 uppercase">{label}</div>
        <svg width="140" height="90" viewBox="0 0 140 90">
          <path d="M 15 80 A 55 55 0 0 1 125 80" stroke="#1F1F23" strokeWidth="7" fill="none" strokeLinecap="round"/>
          <path d="M 15 80 A 55 55 0 0 1 125 80" stroke={color} strokeWidth="7" fill="none" strokeLinecap="round"
            strokeDasharray="173" strokeDashoffset={173 - pct * 173}
            style={{ transition: 'stroke-dashoffset 800ms cubic-bezier(0.32,0.72,0,1)' }}/>
          <line x1="70" y1="80"
            x2={70 + Math.cos(rad) * 42} y2={80 + Math.sin(rad) * 42}
            stroke="#EDEDEF" strokeWidth="2" strokeLinecap="round"
            style={{ transition: 'all 800ms cubic-bezier(0.32,0.72,0,1)' }}/>
          <circle cx="70" cy="80" r="3.5" fill="#EDEDEF"/>
        </svg>
        <div className="font-mono font-extrabold tnum text-[28px] leading-none" style={{ color }}>
          <AnimatedNumber value={Math.round(value)}/>
        </div>
        <div className="text-[10px] font-mono text-muted mt-1">KB / s</div>
      </div>
    );
  };

  return (
    <PortalShell layoutId="panel-bandwidth" title="Network Throughput" subtitle="LIVE · KB/S · /api/network-status" onClose={onClose}>
      <div className="p-6">

        {/* Gauges — SENT and RECV */}
        <motion.div {...stagger(0)} className="grid grid-cols-2 gap-6 mb-6 max-w-md mx-auto">
          {gauge(latest.sent, '#00DC82', '↑ Sent')}
          {gauge(latest.recv, '#22D3EE', '↓ Received')}
        </motion.div>

        {/* Line chart — sent vs recv over time */}
        <motion.div {...stagger(1)} className="bg-bg border border-line rounded-[10px] p-4 mb-6">
          <div className="flex items-center justify-between mb-3">
            <div className="text-[12px] font-semibold">Bandwidth over time</div>
            <div className="flex items-center gap-4 text-[11px] font-mono">
              <span className="flex items-center gap-1.5"><span className="w-3 h-px bg-accent inline-block"/>Sent KB/s</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-px inline-block" style={{ background: '#22D3EE' }}/>Recv KB/s</span>
            </div>
          </div>
          <div style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="#1F1F23" horizontal={true} vertical={false}/>
                <XAxis dataKey="t" hide/>
                <YAxis axisLine={false} tickLine={false}
                  tick={{ fill: '#4A4A52', fontSize: 10, fontFamily: 'Geist Mono' }}
                  width={44} tickFormatter={(v) => `${v}`}/>
                <Tooltip
                  contentStyle={{ background: '#131316', border: 'none', borderRadius: 8, padding: '8px 12px', boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }}
                  labelStyle={{ display: 'none' }}
                  itemStyle={{ color: '#EDEDEF', fontFamily: 'Geist Mono', fontSize: 11 }}
                  formatter={(v, name) => [`${v} KB/s`, name === 'sent' ? '↑ Sent' : '↓ Recv']}
                />
                <Line type="monotone" dataKey="sent" stroke="#00DC82" strokeWidth={1.5}
                  dot={false} isAnimationActive={false}/>
                <Line type="monotone" dataKey="recv" stroke="#22D3EE" strokeWidth={1.5}
                  dot={false} isAnimationActive={false}/>
              </LineChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Summary stats */}
        <motion.div {...stagger(2)} className="grid grid-cols-4 gap-3">
          {[
            { label: 'PEAK SENT',   value: `${Math.max(...history.map(p => p.sent), 0).toFixed(1)} KB/s` },
            { label: 'PEAK RECV',   value: `${Math.max(...history.map(p => p.recv), 0).toFixed(1)} KB/s` },
            { label: 'AVG SENT',    value: `${(history.reduce((s, p) => s + p.sent, 0) / history.length).toFixed(1)} KB/s` },
            { label: 'AVG RECV',    value: `${(history.reduce((s, p) => s + p.recv, 0) / history.length).toFixed(1)} KB/s` },
          ].map(({ label, value }) => (
            <div key={label} className="bg-bg border border-line rounded-[8px] p-3">
              <div className="text-[9px] font-mono text-muted tracking-[0.15em] mb-1.5">{label}</div>
              <div className="text-[13px] font-mono font-semibold tnum text-text">{value}</div>
            </div>
          ))}
        </motion.div>

      </div>
    </PortalShell>
  );
}

/* ─────────────────────────  LOGS PORTAL  ───────────────────────── */
function LogsPortal({ onClose }) {
  const [logs,   setLogs]   = useState([]);
  const [filter, setFilter] = useState('');
  const [level,  setLevel]  = useState('ALL');
  const idRef = useRef(0);

  useEffect(() => {
    const fetchAndLog = async () => {
      const ts = Date.now();
      try {
        const res = await fetch('http://localhost:5000/api/network-status');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const raw = await res.json();

        const devices  = raw.devices  ?? [];
        const gateways = devices.filter((d) => d.is_gateway);
        const edges    = devices.filter((d) => !d.is_gateway);
        const cpu      = +(raw.cpu_usage      ?? 0);
        const lat      = +(raw.execution_time ?? 0);
        const bw       = raw.bandwidth ?? {};
        const sent     = +(bw.sent_kbps ?? 0);
        const recv     = +(bw.recv_kbps ?? 0);
        const gwIp     = gateways[0]?.ip ?? raw.local_ip ?? 'gateway';
        // Use the fog-node name (Alpha, Beta…) when available, else the IP
        const gwName   = gateways[0] ? (FOG_NODES[gateways.indexOf(gateways[0])]?.name ?? gwIp) : gwIp;
        const subnet   = raw.network ?? 'subnet';

        const entries = [];

        // ── Device heartbeat (always) ─────────────────────────────
        if (edges.length > 0) {
          const dev = edges[Math.floor(Math.random() * edges.length)];
          entries.push({
            lvl: 'INFO',
            m: `Heartbeat ${dev.ip} (${dev.vendor ?? 'device'}) → ${gwName}`,
            node: gwIp,
          });
        } else if (devices.length > 0) {
          const dev = devices[Math.floor(Math.random() * devices.length)];
          entries.push({
            lvl: 'INFO',
            m: `Scan: ${dev.ip} (${dev.vendor ?? 'device'}) reachable`,
            node: gwIp,
          });
        }

        // ── CPU ───────────────────────────────────────────────────
        if (cpu > 80) {
          entries.push({ lvl: 'ERROR', m: `CPU saturation ${cpu.toFixed(1)}% on ${gwName} (${gwIp})`, node: gwIp });
        } else if (cpu > 60) {
          entries.push({ lvl: 'WARN',  m: `CPU elevated ${cpu.toFixed(1)}% — ${gwName}`, node: gwIp });
        } else {
          entries.push({ lvl: 'INFO',  m: `${gwName} CPU=${cpu.toFixed(1)}% bw=↑${sent.toFixed(0)} ↓${recv.toFixed(0)} KB/s`, node: gwIp });
        }

        // ── Latency ───────────────────────────────────────────────
        if (lat > 130) {
          entries.push({ lvl: 'ERROR', m: `Latency violation ${lat.toFixed(1)}ms via ${gwName} (${gwIp})`, node: gwIp });
        } else if (lat > 100) {
          entries.push({ lvl: 'WARN',  m: `Degraded link ${lat.toFixed(1)}ms avg — ${gwIp}`, node: gwIp });
        }

        // ── Bandwidth snapshot (occasional) ──────────────────────
        if (Math.random() < 0.35 && (sent > 0 || recv > 0)) {
          entries.push({
            lvl: 'INFO',
            m: `Bandwidth ↑${sent.toFixed(1)} ↓${recv.toFixed(1)} KB/s on ${gwIp}`,
            node: gwIp,
          });
        }

        // ── Scan summary (occasional) ─────────────────────────────
        if (Math.random() < 0.25 && devices.length > 0) {
          const gCount = gateways.length;
          entries.push({
            lvl: 'INFO',
            m: `Scan complete: ${devices.length} device${devices.length !== 1 ? 's' : ''}, ${gCount} gateway${gCount !== 1 ? 's' : ''} on ${subnet}`,
            node: gwIp,
          });
        }

        setLogs((prev) => [
          ...prev,
          ...entries.map((e) => ({ ...e, id: ++idRef.current, ts })),
        ].slice(-80));

      } catch {
        setLogs((prev) => [
          ...prev,
          { id: ++idRef.current, lvl: 'WARN', m: 'Network status unreachable — retrying in 5s', node: '—', ts },
        ].slice(-80));
      }
    };

    fetchAndLog();
    const id = setInterval(fetchAndLog, 5000);
    return () => clearInterval(id);
  }, []);

  // ── Derived stats ─────────────────────────────────────────────
  const filtered = logs.filter((l) =>
    (level === 'ALL' || l.lvl === level) &&
    (filter === '' || l.m.toLowerCase().includes(filter.toLowerCase()))
  );

  const counts = { INFO: 0, WARN: 0, ERROR: 0 };
  logs.forEach((l) => { counts[l.lvl] = (counts[l.lvl] || 0) + 1; });

  // BY NODE: keyed by real gateway IP from the tagged `node` field
  const byNode = {};
  logs.forEach((l) => { if (l.node && l.node !== '—') byNode[l.node] = (byNode[l.node] || 0) + 1; });
  const nodeRows = Object.entries(byNode).sort((a, b) => b[1] - a[1]);

  return (
    <PortalShell layoutId="panel-logs" title="System Logs"
      subtitle={`${logs.length} ENTRIES · /api/network-status`} onClose={onClose}>
      <div className="p-6 grid grid-cols-12 gap-4 h-full">
        {/* ── Log stream ── */}
        <motion.div {...stagger(0)} className="col-span-9 bg-bg border border-line rounded-[10px] flex flex-col overflow-hidden" style={{ minHeight: 580 }}>
          <div className="px-4 py-3 border-b border-line flex items-center gap-3">
            <div className="flex-1 flex items-center gap-2 bg-[#0A0A0B] border border-line rounded-[6px] px-2.5 h-8">
              <span className="text-muted">{I.search}</span>
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter by IP, message..."
                className="flex-1 bg-transparent text-[12px] font-mono text-text placeholder:text-muted outline-none"
              />
            </div>
            <div className="flex gap-1">
              {['ALL', 'INFO', 'WARN', 'ERROR'].map((l) => (
                <button key={l} onClick={() => setLevel(l)}
                  className={`h-8 px-2 text-[10px] font-mono tracking-[0.1em] rounded-[6px] border ${level === l ? 'border-line2 text-text bg-surface2' : 'border-line text-muted hover:text-text'}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-3 font-mono"
            style={{ background: '#050505', fontSize: 13, lineHeight: 1.7 }}>
            {filtered.map((l) => {
              const color = l.lvl === 'ERROR' ? '#E5484D' : l.lvl === 'WARN' ? '#FFB224' : '#22D3EE';
              return (
                <div key={l.id} className="flex gap-3 whitespace-nowrap">
                  <span className="text-muted tnum shrink-0">
                    {new Date(l.ts).toLocaleTimeString('en-GB', { hour12: false })}
                  </span>
                  <span style={{ color, width: 56 }} className="font-medium shrink-0">[{l.lvl}]</span>
                  <span className="text-[#C9C9CE] truncate">{l.m}</span>
                </div>
              );
            })}
            {logs.length === 0 && (
              <div className="text-muted">Connecting to /api/network-status…</div>
            )}
            {logs.length > 0 && filtered.length === 0 && (
              <div className="text-muted">— no matches —</div>
            )}
          </div>
        </motion.div>

        {/* ── Side panels ── */}
        <motion.div {...stagger(1)} className="col-span-3 flex flex-col gap-3">
          <div className="bg-bg border border-line rounded-[10px] p-4">
            <div className="text-[10px] font-mono tracking-[0.15em] text-muted uppercase mb-2">BY LEVEL</div>
            {['INFO', 'WARN', 'ERROR'].map((lvl) => {
              const color = lvl === 'ERROR' ? '#E5484D' : lvl === 'WARN' ? '#FFB224' : '#22D3EE';
              return (
                <div key={lvl} className="flex items-center justify-between text-[11px] font-mono py-1">
                  <span style={{ color }}>{lvl}</span>
                  <span className="tnum text-text">{counts[lvl] || 0}</span>
                </div>
              );
            })}
          </div>
          <div className="bg-bg border border-line rounded-[10px] p-4">
            <div className="text-[10px] font-mono tracking-[0.15em] text-muted uppercase mb-2">BY NODE</div>
            {nodeRows.length > 0
              ? nodeRows.map(([ip, count]) => (
                  <div key={ip} className="flex items-center justify-between text-[11px] font-mono py-1">
                    <span className="text-dim">{ip}</span>
                    <span className="tnum text-text">{count}</span>
                  </div>
                ))
              : <div className="text-[11px] font-mono text-muted">Scanning…</div>
            }
          </div>
        </motion.div>
      </div>
    </PortalShell>
  );
}

/* ─────────────────────────  DEVICES PORTAL  ───────────────────────── */
function DevicesPortal({ onClose, isSimMode, simDevices }) {
  const [devices, setDevices] = useState([]);
  const [query,   setQuery]   = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isSimMode) {
      const devs = (simDevices ?? []).map((d) => ({
        ip:       d.ip ?? d.id,
        vendor:   d.vendor ?? d.type ?? 'Edge Device',
        latency:  d.latency ?? 0,
        status:   d.status ?? 'active',
        is_gateway: false,
      }));
      setDevices(devs);
      setLoading(false);
      return;
    }
    const fetchData = async () => {
      try {
        const res = await fetch('http://localhost:5000/api/network-status');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const raw = await res.json();

        const devList = raw.devices ?? raw.scan_results ?? null;
        if (devList) {
          const arr = Array.isArray(devList)
            ? devList
            : Object.entries(devList).map(([ip, v]) =>
                typeof v === 'object' ? { ip, ...v } : { ip, latency: +v }
              );
          if (arr.length > 0) {
            setDevices(arr);
            setLoading(false);
          }
        }
      } catch {
        setLoading(false);
      }
    };
    fetchData();
    const id = setInterval(fetchData, 5000);
    return () => clearInterval(id);
  }, [isSimMode, simDevices]);

  const visible = query.trim()
    ? devices.filter((d) => {
        const q = query.toLowerCase();
        return (d.ip ?? '').includes(q) || (d.vendor ?? '').toLowerCase().includes(q);
      })
    : devices;

  return (
    <PortalShell layoutId="panel-devices" title="Connected Devices"
      subtitle={loading ? 'SCANNING…' : `${devices.length} DEVICE${devices.length !== 1 ? 'S' : ''} · /api/network-status`}
      onClose={onClose}
      headerRight={
        <div className="flex items-center gap-2 bg-[#0A0A0B] border border-line rounded-[6px] px-2.5 h-8">
          <span className="text-muted">{I.search}</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by IP or vendor…"
            className="bg-transparent text-[11px] font-mono text-text placeholder:text-muted outline-none w-40"
          />
        </div>
      }>
      <div className="p-6">

        {/* Loading skeleton */}
        {loading && devices.length === 0 && (
          <div className="grid grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <motion.div key={i}
                animate={{ opacity: [0.3, 0.6, 0.3] }}
                transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut', delay: i * 0.15 }}
                className="bg-bg border border-line rounded-[10px] p-4 space-y-3">
                <div className="h-3 w-24 rounded bg-line"/>
                <div className="h-3 w-32 rounded bg-line"/>
                <div className="h-3 w-20 rounded bg-line"/>
                <div className="pt-3 border-t border-line grid grid-cols-2 gap-2">
                  <div className="h-6 rounded bg-line"/>
                  <div className="h-6 rounded bg-line"/>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* Real device grid */}
        {visible.length > 0 && (
          <div className="grid grid-cols-4 gap-4">
            {visible.map((d, i) => {
              const ip      = d.ip ?? `device-${i}`;
              const vendor  = d.vendor ?? 'Unknown Device';
              const latency = +(d.latency ?? 0);
              const status  = (d.status ?? 'active').toUpperCase();
              const isGW    = d.is_gateway ?? false;
              const tone    = status === 'WARNING' ? 'yellow' : 'green';
              const latColor = latency > 100 ? '#FFB224' : '#00DC82';

              return (
                <motion.div key={ip + i} {...stagger(i)}
                  className="bg-bg border border-line rounded-[10px] p-4 hover:border-line2 transition-colors duration-150">

                  {/* Top row: IP + status */}
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-mono tnum text-[11px] tracking-[0.05em]" style={{ color: '#00DC82' }}>
                      {ip}
                    </div>
                    <Pill tone={tone} dot>{status}</Pill>
                  </div>

                  {/* Vendor name */}
                  <div className="text-[13px] font-semibold tracking-tight mb-0.5 truncate" title={vendor}>
                    {vendor}
                  </div>

                  {/* Role badge */}
                  <div className="text-[10px] font-mono tracking-[0.1em] mb-3"
                    style={{ color: isGW ? '#22D3EE' : '#4A4A52' }}>
                    {isGW ? '◈ FOG GATEWAY' : '○ EDGE DEVICE'}
                  </div>

                  {/* Stats */}
                  <div className="grid grid-cols-2 gap-2 pt-3 border-t border-line">
                    <div>
                      <div className="text-[9px] font-mono text-muted tracking-[0.1em] uppercase">Latency</div>
                      <div className="text-[16px] font-mono font-extrabold tnum" style={{ color: latColor }}>
                        {latency > 0 ? latency.toFixed(1) : '—'}
                        <span className="text-[10px] text-muted ml-0.5">ms</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] font-mono text-muted tracking-[0.1em] uppercase">Role</div>
                      <div className="text-[13px] font-mono font-semibold" style={{ color: isGW ? '#22D3EE' : '#EDEDEF' }}>
                        {isGW ? 'Gateway' : 'Device'}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Empty state after filter */}
        {!loading && visible.length === 0 && devices.length > 0 && (
          <div className="flex items-center justify-center h-40 text-[13px] font-mono text-muted">
            No devices match "{query}"
          </div>
        )}

        {/* Nothing from server yet */}
        {!loading && devices.length === 0 && (
          <div className="flex items-center justify-center h-40 text-[13px] font-mono text-muted">
            No devices found — is the scanner running?
          </div>
        )}
      </div>
    </PortalShell>
  );
}

/* ─────────────────────────  KPI PORTAL  ───────────────────────── */
function KpiPortal({ id, kpis, latencySeries, tasksSeries, simCounts, onClose }) {
  const [range, setRange] = useState('5m');
  // Real total from server scan; fall back to current active count if scan hasn't landed yet
  const totalDevices = simCounts?.devices ?? kpis.active.v;
  const map = {
    latency: { title: 'Average Latency', subtitle: 'FLEET-WIDE · ms', value: kpis.latency.v, prev: kpis.latency.prev, unit: 'ms', decimals: 1, series: latencySeries, color: '#00DC82' },
    cpu:     { title: 'Average CPU',     subtitle: 'FLEET-WIDE · %',  value: kpis.cpu.v,     prev: kpis.cpu.prev,     unit: '%',  decimals: 1, series: latencySeries.map((p, i) => ({ ...p, v: 40 + Math.sin(i * 0.3) * 10 })), color: '#00DC82' },
    active:  { title: 'Active Devices',  subtitle: `OF ${totalDevices} REGISTERED`, value: kpis.active.v, prev: kpis.active.prev, unit: `/${totalDevices}`, decimals: 0, series: latencySeries.map((p) => ({ ...p, v: totalDevices })), color: '#00DC82' },
    tasks:   { title: 'Tasks per Second',subtitle: 'CURRENT THROUGHPUT', value: kpis.tasks.v, prev: kpis.tasks.prev, unit: 't/s', decimals: 0, series: tasksSeries, color: '#FFB224' },
  };
  const k = map[id];
  if (!k) return null;
  const delta = k.value - k.prev;

  return (
    <PortalShell layoutId={`panel-kpi-${id}`} title={k.title} subtitle={k.subtitle} onClose={onClose}>
      <div className="p-6">
        <motion.div {...stagger(0)} className="flex items-end justify-between mb-6">
          <div className="flex items-baseline gap-3">
            <span className="font-mono font-extrabold tnum tracking-tight" style={{ fontSize: 96, lineHeight: 1 }}>
              <AnimatedNumber value={k.value} decimals={k.decimals}/>
            </span>
            <span className="text-[16px] font-mono text-muted">{k.unit}</span>
            <span className="text-[12px] font-mono ml-3" style={{ color: delta >= 0 ? '#00DC82' : '#E5484D' }}>
              {delta >= 0 ? '▲' : '▼'} {Math.abs(delta).toFixed(k.decimals)}
            </span>
          </div>
          <div className="flex gap-1">
            {['1m', '5m', '15m', '1h'].map((r) => (
              <button key={r} onClick={() => setRange(r)}
                className={`h-7 px-2 text-[10px] font-mono tracking-[0.1em] rounded-[6px] border ${range === r ? 'border-line2 text-text bg-surface2' : 'border-line text-muted hover:text-text'}`}>{r}</button>
            ))}
          </div>
        </motion.div>

        <motion.div {...stagger(1)} className="bg-bg border border-line rounded-[10px] p-4">
          <div style={{ height: 320 }}>
            <ResponsiveContainer>
              <AreaChart data={k.series} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id={`kpiGrad-${id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={k.color} stopOpacity={0.08}/>
                    <stop offset="100%" stopColor={k.color} stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1F1F23" horizontal vertical={false}/>
                <XAxis dataKey="t" axisLine={false} tickLine={false} tick={{ fill: '#4A4A52', fontSize: 10 }}/>
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#4A4A52', fontSize: 10 }} width={40}/>
                <Tooltip contentStyle={{ background: '#131316', border: 'none', borderRadius: 8 }} itemStyle={{ fontFamily: 'Geist Mono', fontSize: 11 }}/>
                <Area type="monotone" dataKey="v" stroke={k.color} strokeWidth={1.5} fill={`url(#kpiGrad-${id})`}/>
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div {...stagger(2)} className="mt-6 grid grid-cols-3 gap-4">
          {[
            { l: 'CURRENT', v: k.value },
            { l: 'PREVIOUS', v: k.prev },
            { l: 'CHANGE', v: delta, sign: true },
          ].map((s) => (
            <div key={s.l} className="bg-bg border border-line rounded-[8px] p-4">
              <div className="text-[10px] font-mono text-muted tracking-[0.15em] uppercase mb-2">{s.l}</div>
              <div className="text-[24px] font-mono font-extrabold tnum">
                {s.sign ? (s.v >= 0 ? '+' : '') : ''}{s.v.toFixed(k.decimals)} <span className="text-[12px] text-muted">{k.unit}</span>
              </div>
            </div>
          ))}
        </motion.div>
      </div>
    </PortalShell>
  );
}

/* ─────────────────────────  COMMAND PALETTE  ───────────────────────── */
function CommandPalette({ open, onClose, actions }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQ('');
      setSel(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  const filtered = useMemo(() =>
    actions.filter((a) => (a.label + ' ' + (a.desc || '')).toLowerCase().includes(q.toLowerCase())),
    [q, actions]
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, filtered.length - 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        filtered[sel]?.run();
        onClose();
      } else if (e.key === 'Escape') { onClose(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, sel, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="palette-bg"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE }}
          onClick={onClose}
          className="fixed inset-0 z-[90] flex items-start justify-center pt-[20vh]"
          style={{ background: 'rgba(10,10,11,0.92)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }}
        >
          <motion.div
            key="palette"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.25, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-[600px] bg-surface border border-line2 rounded-[12px] overflow-hidden"
            style={{ boxShadow: '0 24px 64px rgba(0,0,0,0.6)' }}
          >
            <div className="flex items-center gap-2 px-4 h-12 border-b border-line">
              <span className="text-muted">{I.search}</span>
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => { setQ(e.target.value); setSel(0); }}
                placeholder="Type a command or search..."
                className="flex-1 bg-transparent text-[14px] text-text placeholder:text-muted outline-none"
              />
              <span className="text-[9px] font-mono text-muted bg-[#0E0E11] border border-line px-1.5 py-0.5 rounded-[3px]">ESC</span>
            </div>
            <div className="max-h-[320px] overflow-y-auto py-1">
              {filtered.length === 0 && (
                <div className="px-4 py-6 text-center text-[12px] text-muted font-mono">No results</div>
              )}
              {filtered.map((a, i) => {
                const isSel = i === sel;
                return (
                  <button
                    key={a.id}
                    onMouseEnter={() => setSel(i)}
                    onClick={() => { a.run(); onClose(); }}
                    className="w-full flex items-center gap-3 px-4 h-10 text-left transition-colors duration-100"
                    style={{ background: isSel ? '#1A1A1F' : 'transparent' }}
                  >
                    <span className="text-dim">{a.icon}</span>
                    <span className="text-[13px] text-text font-medium">{a.label}</span>
                    {a.desc && <span className="text-[11px] text-muted truncate">— {a.desc}</span>}
                    {a.shortcut && (
                      <span className="ml-auto text-[9px] font-mono text-muted tnum bg-[#0E0E11] border border-line px-1.5 py-0.5 rounded-[3px]">{a.shortcut}</span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="px-4 py-2 border-t border-line flex items-center gap-3 text-[10px] font-mono text-muted tracking-[0.05em]">
              <span className="flex items-center gap-1">↑↓ navigate</span>
              <span className="flex items-center gap-1">↵ select</span>
              <span className="flex items-center gap-1 ml-auto">FogWatch v2.1</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
