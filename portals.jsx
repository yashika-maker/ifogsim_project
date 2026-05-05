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
function LatencyPortal({ data, onClose, deviceState }) {
  const last = data[data.length - 1]?.v ?? 0;
  const series = useMemo(() => {
    return Array.from({ length: 250 }, (_, i) => {
      const row = { t: i };
      FOG_NODES.forEach((n, ni) => {
        row[n.id] = +(40 + Math.sin((i + ni * 8) * 0.05) * 18 + (ni % 2 ? 6 : -3) + (Math.random() - 0.5) * 8).toFixed(1);
      });
      return row;
    });
  }, []);
  const pcts = useMemo(() => {
    const sorted = [...data].map((d) => d.v).sort((a, b) => a - b);
    const p = (q) => sorted[Math.floor(sorted.length * q)] ?? 0;
    return { p50: p(0.5), p95: p(0.95), p99: p(0.99) };
  }, [data]);
  const worst = useMemo(() => {
    return Object.entries(deviceState)
      .map(([id, s]) => ({ id, ...s }))
      .sort((a, b) => b.latency - a.latency)
      .slice(0, 5);
  }, [deviceState]);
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
        {/* Worst events */}
        <motion.div {...stagger(1)} className="col-span-4">
          <div className="text-[10px] font-mono tracking-[0.15em] text-muted uppercase mb-3">TOP LATENCY EVENTS</div>
          <div className="flex flex-col gap-2">
            {worst.map((w, i) => (
              <div key={w.id} className="flex items-center gap-3 bg-bg border border-line rounded-[8px] px-3 py-2">
                <span className="text-[11px] font-mono text-muted tnum w-5">#{i+1}</span>
                <span className="text-[12px] font-mono tnum text-text flex-1">{w.id}</span>
                <span className="text-[12px] font-mono tnum" style={{ color: w.latency > 100 ? '#FFB224' : '#EDEDEF' }}>
                  {w.latency.toFixed(1)} <span className="text-muted">ms</span>
                </span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Multi-line chart */}
        <motion.div {...stagger(2)} className="col-span-12">
          <div className="bg-bg border border-line rounded-[8px] p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="text-[12px] font-semibold">Per-Node Latency · last 5 min</div>
              <div className="flex items-center gap-3">
                {FOG_NODES.map((n) => (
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
                  {FOG_NODES.map((n) => (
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
              {FOG_NODES.map((n) => (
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
function TopologyPortal({ nodeCpu, deviceState, bandwidth, onClose }) {
  const [selected, setSelected] = useState(null);
  const W = 1100, H = 560;
  const cloud = { x: W / 2, y: 70 };
  const gateway = { x: W / 2, y: 280 };
  const edgePos = {
    'FOG-01': { x: 220, y: 460 },
    'FOG-02': { x: 440, y: 490 },
    'FOG-04': { x: 660, y: 490 },
    'FOG-05': { x: 880, y: 460 },
  };
  const allPos = { 'FOG-03': gateway, ...edgePos };
  const colorFor = (cpu) => cpu > 80 ? '#E5484D' : cpu > 60 ? '#FFB224' : '#00DC82';

  return (
    <PortalShell layoutId="panel-topology" title="Network Topology — Full View" subtitle="CLOUD ↔ GATEWAY ↔ EDGE FOG ↔ DEVICES" onClose={onClose}>
      <div className="grid grid-cols-12 gap-0 h-full">
        <motion.div {...stagger(0)} className="col-span-9 relative" style={{ background: '#0A0A0B' }}>
          <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className="overflow-visible">
            {/* Cloud */}
            <ellipse cx={cloud.x} cy={cloud.y} rx="90" ry="24" fill="none" stroke="#4A4A52" strokeWidth="1" strokeDasharray="4 4"/>
            <text x={cloud.x} y={cloud.y + 5} textAnchor="middle" fontSize="14" fontFamily="Geist Mono" fill="#8B8B92" letterSpacing="2">CLOUD</text>

            {/* Cloud → Gateway */}
            <line x1={cloud.x} y1={cloud.y + 24} x2={gateway.x} y2={gateway.y - 50} stroke="#1F1F23" strokeWidth="1.5" strokeDasharray="4 4"/>

            {/* Gateway → edge */}
            {Object.entries(edgePos).map(([id, p]) => {
              const cpu = nodeCpu[id] ?? 40;
              const c = colorFor(cpu);
              const bw = bandwidth[id] ?? 50;
              const thickness = 1 + (bw / 100) * 2.5;
              return (
                <g key={`l-${id}`}>
                  <line x1={gateway.x} y1={gateway.y + 50} x2={p.x} y2={p.y - 36} stroke={c} strokeOpacity="0.5" strokeWidth={thickness} strokeDasharray="6 8">
                    <animate attributeName="stroke-dashoffset" from="0" to="-28" dur="1.2s" repeatCount="indefinite"/>
                  </line>
                  {[0, 0.3, 0.6].map((delay) => (
                    <circle key={delay} r="2.5" fill={c} opacity="0.9">
                      <animateMotion dur="2s" repeatCount="indefinite" begin={`${delay}s`}
                                     path={`M${gateway.x},${gateway.y + 50} L${p.x},${p.y - 36}`}/>
                    </circle>
                  ))}
                </g>
              );
            })}

            {/* Nodes */}
            {[['FOG-03', gateway], ...Object.entries(edgePos)].map(([id, p]) => {
              const cpu = nodeCpu[id] ?? 40;
              const c = colorFor(cpu);
              const isGateway = id === 'FOG-03';
              const r = isGateway ? 50 : 36;
              const isSel = selected === id;
              const isDim = selected && !isSel;
              const node = FOG_NODES.find((n) => n.id === id);
              return (
                <g key={id} onClick={(e) => { e.stopPropagation(); setSelected(isSel ? null : id); }} style={{ cursor: 'pointer', opacity: isDim ? 0.3 : 1, transition: 'opacity 250ms' }}>
                  <circle cx={p.x} cy={p.y} r={r + 8} fill="none" stroke={c} strokeOpacity="0.25">
                    <animate attributeName="r" values={`${r + 6};${r + 14};${r + 6}`} dur="2s" repeatCount="indefinite"/>
                    <animate attributeName="stroke-opacity" values="0.3;0;0.3" dur="2s" repeatCount="indefinite"/>
                  </circle>
                  <circle cx={p.x} cy={p.y} r={r} fill="#131316" stroke={c} strokeWidth={isSel ? 2.5 : 1.5}/>
                  <text x={p.x} y={p.y - 2} textAnchor="middle" fontSize={isGateway ? 22 : 18} fontFamily="Geist Mono" fontWeight="800" fill="#EDEDEF" className="tnum">{Math.round(cpu)}</text>
                  <text x={p.x} y={p.y + 14} textAnchor="middle" fontSize="9" fontFamily="Geist Mono" fill="#8B8B92" letterSpacing="1">{isGateway ? 'GATEWAY' : id}</text>
                  <text x={p.x} y={p.y + r + 18} textAnchor="middle" fontSize="11" fontFamily="Geist" fontWeight="600" fill="#EDEDEF">{node?.name}</text>
                </g>
              );
            })}

            {/* Devices */}
            {DEVICES.map((d) => {
              const parent = allPos[d.fogNode];
              if (!parent) return null;
              const peers = DEVICES.filter((x) => x.fogNode === d.fogNode);
              const idx = peers.indexOf(d);
              const angle = (Math.PI * 2 * idx) / peers.length - Math.PI / 2;
              const dist = d.fogNode === 'FOG-03' ? 78 : 58;
              const x = parent.x + Math.cos(angle) * dist;
              const y = parent.y + Math.sin(angle) * dist;
              const s = deviceState[d.id];
              const c = s.status === 'WARNING' ? '#FFB224' : s.status === 'OFFLINE' ? '#4A4A52' : '#00DC82';
              const dim = selected && d.fogNode !== selected;
              return (
                <g key={d.id} style={{ opacity: dim ? 0.3 : 1, transition: 'opacity 250ms' }}>
                  <line x1={parent.x} y1={parent.y} x2={x} y2={y} stroke={c} strokeOpacity="0.2" strokeWidth="0.5"/>
                  <circle cx={x} cy={y} r="3.5" fill={c}><title>{d.id} — {d.type}</title></circle>
                </g>
              );
            })}
          </svg>
        </motion.div>

        <motion.div {...stagger(1)} className="col-span-3 border-l border-line p-5 overflow-auto" style={{ background: '#0E0E11' }}>
          {selected ? (
            <NodeDetailPanel nodeId={selected} nodeCpu={nodeCpu} bandwidth={bandwidth} deviceState={deviceState}/>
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
                Particles trace tuple movement between gateway and edge nodes. Line thickness scales with live bandwidth.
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

function NodeDetailPanel({ nodeId, nodeCpu, bandwidth, deviceState }) {
  const node = FOG_NODES.find((n) => n.id === nodeId);
  const cpu = nodeCpu[nodeId] ?? 0;
  const bw = bandwidth[nodeId] ?? 0;
  const devices = DEVICES.filter((d) => d.fogNode === nodeId);
  return (
    <div>
      <div className="text-[10px] font-mono tracking-[0.15em] text-muted uppercase mb-1">NODE</div>
      <div className="flex items-baseline gap-2 mb-4">
        <span className="text-[20px] font-semibold">{node.name}</span>
        <span className="text-[11px] font-mono text-muted">{node.id}</span>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-5">
        <div className="bg-bg border border-line rounded-[6px] p-3">
          <div className="text-[10px] font-mono text-muted tracking-[0.1em] mb-1">CPU</div>
          <div className="text-[20px] font-mono font-extrabold tnum"><AnimatedNumber value={cpu}/>%</div>
        </div>
        <div className="bg-bg border border-line rounded-[6px] p-3">
          <div className="text-[10px] font-mono text-muted tracking-[0.1em] mb-1">BW</div>
          <div className="text-[20px] font-mono font-extrabold tnum"><AnimatedNumber value={bw}/><span className="text-[11px] text-muted ml-1">Mbps</span></div>
        </div>
      </div>

      <div className="text-[10px] font-mono tracking-[0.15em] text-muted uppercase mb-2">DEVICES ({devices.length})</div>
      <div className="flex flex-col gap-1.5">
        {devices.map((d) => {
          const s = deviceState[d.id];
          return (
            <div key={d.id} className="flex items-center gap-2 text-[11px]">
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: s.status === 'WARNING' ? '#FFB224' : '#00DC82' }}/>
              <span className="font-mono tnum text-text">{d.id}</span>
              <span className="text-dim flex-1 truncate">{d.type}</span>
              <span className="font-mono tnum text-muted">{s.latency.toFixed(0)}ms</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────────────────  CPU PORTAL  ───────────────────────── */
function CpuPortal({ nodeCpu, deviceState, onClose }) {
  return (
    <PortalShell layoutId="panel-cpu" title="Compute Distribution" subtitle="5 NODES · LIVE" onClose={onClose}>
      <div className="p-6">
        <div className="grid grid-cols-3 gap-4">
          {FOG_NODES.map((n, i) => {
            const cpu = nodeCpu[n.id] ?? 0;
            const tone = cpu > 80 ? '#E5484D' : cpu > 60 ? '#FFB224' : '#00DC82';
            const sparkline = Array.from({ length: 20 }, (_, k) => ({ k, v: cpu + Math.sin((k + i) * 0.5) * 8 + (Math.random() - 0.5) * 4 }));
            const taskCount = Math.round(cpu / 6);
            const memory = Math.round(40 + cpu * 0.4 + (Math.random() - 0.5) * 8);
            const temp = Math.round(45 + cpu * 0.3);
            const procs = ['Image processing', 'Sensor aggregation', 'Task scheduling', 'Tuple routing', 'Heartbeat dispatch'];
            return (
              <motion.div key={n.id} {...stagger(i)} className="bg-bg border border-line rounded-[10px] p-4">
                <div className="flex items-baseline justify-between mb-3">
                  <div>
                    <div className="text-[14px] font-semibold">{n.name}</div>
                    <div className="text-[10px] font-mono text-muted">{n.id}</div>
                  </div>
                  <Pill tone={cpu > 80 ? 'red' : cpu > 60 ? 'yellow' : 'green'} dot>{cpu > 80 ? 'HOT' : cpu > 60 ? 'BUSY' : 'OK'}</Pill>
                </div>
                <div className="flex items-baseline gap-1 mb-2">
                  <span className="font-mono font-extrabold tnum text-[36px] leading-none" style={{ color: tone }}>
                    <AnimatedNumber value={cpu}/>
                  </span>
                  <span className="text-[12px] text-muted font-mono">%</span>
                </div>
                <div style={{ height: 40 }} className="mb-3">
                  <ResponsiveContainer>
                    <LineChart data={sparkline}>
                      <Line type="monotone" dataKey="v" stroke={tone} strokeWidth={1.5} dot={false} isAnimationActive={false}/>
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono mb-3">
                  <div><div className="text-muted text-[9px] tracking-[0.1em]">MEM</div><div className="tnum text-text">{memory}%</div></div>
                  <div><div className="text-muted text-[9px] tracking-[0.1em]">TASKS</div><div className="tnum text-text">{taskCount}</div></div>
                  <div><div className="text-muted text-[9px] tracking-[0.1em]">TEMP</div><div className="tnum text-text">{temp}°C</div></div>
                </div>
                <div className="border-t border-line pt-2">
                  <div className="text-[9px] font-mono text-muted tracking-[0.15em] mb-1.5">TOP PROCESS</div>
                  <div className="text-[11px] text-dim">{procs[i % procs.length]}</div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Heatmap */}
        <motion.div {...stagger(5)} className="mt-6 bg-bg border border-line rounded-[10px] p-4">
          <div className="text-[12px] font-semibold mb-3">CPU Intensity · 5 min</div>
          <div className="flex flex-col gap-1">
            {FOG_NODES.map((n) => (
              <div key={n.id} className="flex items-center gap-3">
                <span className="text-[10px] font-mono text-muted w-12">{n.id}</span>
                <div className="flex-1 grid" style={{ gridTemplateColumns: 'repeat(60, 1fr)', gap: 1 }}>
                  {Array.from({ length: 60 }, (_, i) => {
                    const v = Math.max(0, Math.min(1, (Math.sin((i + n.id.charCodeAt(5)) * 0.2) + 1) / 2 + (Math.random() - 0.5) * 0.15));
                    const c = v > 0.75 ? '#E5484D' : v > 0.55 ? '#FFB224' : '#00DC82';
                    return <div key={i} className="h-3.5 rounded-[2px]" style={{ background: c, opacity: 0.18 + v * 0.65 }}/>;
                  })}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </PortalShell>
  );
}

/* ─────────────────────────  TASKS PORTAL  ───────────────────────── */
function TasksPortal({ data, onClose }) {
  const total = useMemo(() => Math.round(data.reduce((a, b) => a + (b.v || 0), 0) * 12), [data]);
  const stacked = useMemo(() => {
    return data.map((d, i) => {
      const row = { t: d.t };
      const total = d.v;
      FOG_NODES.forEach((n, ni) => {
        row[n.id] = Math.round((total / 5) + Math.sin((i + ni * 4) * 0.4) * 12);
      });
      return row;
    });
  }, [data]);
  const recent = useMemo(() => Array.from({ length: 8 }, (_, i) => {
    const dev = DEVICES[Math.floor(Math.random() * DEVICES.length)];
    return { id: i, dev: dev.id, fog: dev.fogNode, ms: (20 + Math.random() * 100).toFixed(1), ts: new Date(Date.now() - i * 1100).toLocaleTimeString('en-GB', { hour12: false }) };
  }), []);

  return (
    <PortalShell layoutId="panel-tasks" title="Task Pipeline" subtitle="DEVICES → FOG → CLOUD" onClose={onClose}>
      <div className="p-6">
        <motion.div {...stagger(0)} className="flex items-baseline gap-3 mb-6">
          <span className="font-mono font-extrabold tnum text-[80px] leading-none">
            <AnimatedNumber value={total}/>
          </span>
          <span className="text-[14px] font-mono text-muted">tasks processed · session</span>
        </motion.div>

        {/* Sankey-style flow */}
        <motion.div {...stagger(1)} className="bg-bg border border-line rounded-[10px] p-4 mb-6">
          <div className="text-[12px] font-semibold mb-3">Pipeline Flow</div>
          <svg width="100%" height="120" viewBox="0 0 900 120">
            <text x="60" y="14" fontSize="10" fontFamily="Geist Mono" fill="#8B8B92" letterSpacing="1">DEVICES (12)</text>
            <text x="450" y="14" fontSize="10" fontFamily="Geist Mono" fill="#8B8B92" letterSpacing="1">FOG NODES (5)</text>
            <text x="820" y="14" fontSize="10" fontFamily="Geist Mono" fill="#8B8B92" letterSpacing="1">CLOUD</text>
            {DEVICES.map((d, i) => {
              const y = 30 + (i / (DEVICES.length - 1)) * 70;
              const fogIdx = FOG_NODES.findIndex((n) => n.id === d.fogNode);
              const fogY = 30 + (fogIdx / (FOG_NODES.length - 1)) * 70;
              return (
                <g key={d.id}>
                  <path d={`M80,${y} C 250,${y} 280,${fogY} 450,${fogY}`} stroke="#00DC82" strokeOpacity="0.18" strokeWidth="1" fill="none"/>
                  <circle cx="80" cy={y} r="3" fill="#00DC82"/>
                </g>
              );
            })}
            {FOG_NODES.map((n, i) => {
              const y = 30 + (i / (FOG_NODES.length - 1)) * 70;
              return (
                <g key={n.id}>
                  <circle cx="450" cy={y} r="6" fill="#131316" stroke="#00DC82" strokeWidth="1.5"/>
                  <text x="468" y={y + 3} fontSize="10" fontFamily="Geist Mono" fill="#EDEDEF">{n.id}</text>
                  <path d={`M520,${y} C 700,${y} 700,65 820,65`} stroke="#FFB224" strokeOpacity="0.25" strokeWidth="1.2" fill="none"/>
                </g>
              );
            })}
            <circle cx="820" cy="65" r="10" fill="#131316" stroke="#FFB224" strokeWidth="1.5"/>
          </svg>
        </motion.div>

        <div className="grid grid-cols-12 gap-4">
          <motion.div {...stagger(2)} className="col-span-8 bg-bg border border-line rounded-[10px] p-4">
            <div className="text-[12px] font-semibold mb-3">Throughput by Node · stacked</div>
            <div style={{ height: 240 }}>
              <ResponsiveContainer>
                <AreaChart data={stacked} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="#1F1F23" horizontal vertical={false}/>
                  <XAxis dataKey="t" axisLine={false} tickLine={false} tick={{ fill: '#4A4A52', fontSize: 10 }}/>
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#4A4A52', fontSize: 10 }} width={40}/>
                  <Tooltip contentStyle={{ background: '#131316', border: 'none', borderRadius: 8, padding: '8px 10px', boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }} itemStyle={{ fontFamily: 'Geist Mono', fontSize: 11 }}/>
                  {FOG_NODES.map((n, i) => (
                    <Area key={n.id} type="monotone" dataKey={n.id} stackId="1" stroke={NODE_COLORS[n.id]} strokeWidth={1} fill={NODE_COLORS[n.id]} fillOpacity={0.08}/>
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </motion.div>
          <motion.div {...stagger(3)} className="col-span-4 bg-bg border border-line rounded-[10px] p-4">
            <div className="text-[12px] font-semibold mb-3">Recent Tasks</div>
            <div className="flex flex-col gap-1.5">
              {recent.map((r) => (
                <div key={r.id} className="flex items-center gap-2 text-[11px] font-mono py-1 border-b border-line last:border-0">
                  <span className="text-muted tnum">{r.ts}</span>
                  <span className="tnum text-text">{r.dev}</span>
                  <span className="text-muted">→</span>
                  <span className="tnum text-accent">{r.fog}</span>
                  <span className="ml-auto tnum text-dim">{r.ms}ms</span>
                </div>
              ))}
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
function BandwidthPortal({ bandwidth, onClose }) {
  const stacked = useMemo(() => Array.from({ length: 30 }, (_, i) => {
    const row = { t: i };
    FOG_NODES.forEach((n, ni) => {
      const base = (bandwidth[n.id] ?? 50);
      row[n.id] = Math.round(base + Math.sin((i + ni * 3) * 0.3) * 10);
    });
    return row;
  }), [bandwidth]);

  return (
    <PortalShell layoutId="panel-bandwidth" title="Network Throughput" subtitle="LIVE · MBPS PER NODE" onClose={onClose}>
      <div className="p-6">
        <motion.div {...stagger(0)} className="grid grid-cols-5 gap-4 mb-6">
          {FOG_NODES.map((n, i) => {
            const v = bandwidth[n.id] ?? 0;
            const max = 100;
            const angle = (Math.min(v, max) / max) * 240 - 120;
            return (
              <div key={n.id} className="bg-bg border border-line rounded-[10px] p-4 flex flex-col items-center">
                <div className="text-[10px] font-mono text-muted tracking-[0.15em] mb-2">{n.id} · {n.name}</div>
                <svg width="120" height="80" viewBox="0 0 120 80">
                  <path d="M 10 70 A 50 50 0 0 1 110 70" stroke="#1F1F23" strokeWidth="6" fill="none" strokeLinecap="round"/>
                  <path d="M 10 70 A 50 50 0 0 1 110 70" stroke="#00DC82" strokeWidth="6" fill="none" strokeLinecap="round"
                        strokeDasharray="157" strokeDashoffset={157 - (Math.min(v, max) / max) * 157}
                        style={{ transition: 'stroke-dashoffset 800ms cubic-bezier(0.32,0.72,0,1)' }}/>
                  <line x1="60" y1="70" x2={60 + Math.cos((angle - 90) * Math.PI / 180) * 38} y2={70 + Math.sin((angle - 90) * Math.PI / 180) * 38} stroke="#EDEDEF" strokeWidth="1.5" strokeLinecap="round"
                        style={{ transition: 'all 800ms cubic-bezier(0.32,0.72,0,1)' }}/>
                  <circle cx="60" cy="70" r="3" fill="#EDEDEF"/>
                </svg>
                <div className="font-mono font-extrabold tnum text-[24px] leading-none mt-1"><AnimatedNumber value={v}/></div>
                <div className="text-[10px] font-mono text-muted">Mbps</div>
              </div>
            );
          })}
        </motion.div>

        <motion.div {...stagger(1)} className="bg-bg border border-line rounded-[10px] p-4 mb-6">
          <div className="text-[12px] font-semibold mb-3">Total Bandwidth · stacked</div>
          <div style={{ height: 240 }}>
            <ResponsiveContainer>
              <AreaChart data={stacked} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="#1F1F23" horizontal vertical={false}/>
                <XAxis dataKey="t" axisLine={false} tickLine={false} tick={{ fill: '#4A4A52', fontSize: 10 }}/>
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#4A4A52', fontSize: 10 }} width={40}/>
                <Tooltip contentStyle={{ background: '#131316', border: 'none', borderRadius: 8 }} itemStyle={{ fontFamily: 'Geist Mono', fontSize: 11 }}/>
                {FOG_NODES.map((n) => (
                  <Area key={n.id} type="monotone" dataKey={n.id} stackId="1" stroke={NODE_COLORS[n.id]} strokeWidth={1} fill={NODE_COLORS[n.id]} fillOpacity={0.08}/>
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div {...stagger(2)} className="grid grid-cols-5 gap-3">
          {FOG_NODES.map((n) => {
            const v = bandwidth[n.id] ?? 0;
            return (
              <div key={n.id} className="bg-bg border border-line rounded-[8px] p-3">
                <div className="text-[10px] font-mono text-muted tracking-[0.15em] mb-2">{n.id}</div>
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                  <div><div className="text-muted text-[9px]">THROUGHPUT</div><div className="tnum">{Math.round(v)} Mbps</div></div>
                  <div><div className="text-muted text-[9px]">PACKETS/s</div><div className="tnum">{Math.round(v * 120)}</div></div>
                  <div><div className="text-muted text-[9px]">DROPPED</div><div className="tnum">{Math.round(v * 0.001 * 100) / 100}%</div></div>
                  <div><div className="text-muted text-[9px]">AVG SIZE</div><div className="tnum">{Math.round(800 + (v % 50) * 4)} B</div></div>
                </div>
              </div>
            );
          })}
        </motion.div>
      </div>
    </PortalShell>
  );
}

/* ─────────────────────────  LOGS PORTAL  ───────────────────────── */
function LogsPortal({ logs, onClose }) {
  const [filter, setFilter] = useState('');
  const [level, setLevel] = useState('ALL');
  const filtered = logs.filter((l) =>
    (level === 'ALL' || l.lvl === level) &&
    (filter === '' || l.m.toLowerCase().includes(filter.toLowerCase()))
  );
  const counts = { INFO: 0, WARN: 0, ERROR: 0 };
  logs.forEach((l) => { counts[l.lvl] = (counts[l.lvl] || 0) + 1; });
  const byNode = {};
  logs.forEach((l) => {
    const m = l.m.match(/FOG-0\d/);
    if (m) byNode[m[0]] = (byNode[m[0]] || 0) + 1;
  });

  return (
    <PortalShell layoutId="panel-logs" title="System Logs" subtitle={`${logs.length} ENTRIES`} onClose={onClose}>
      <div className="p-6 grid grid-cols-12 gap-4 h-full">
        <motion.div {...stagger(0)} className="col-span-9 bg-bg border border-line rounded-[10px] flex flex-col overflow-hidden" style={{ minHeight: 580 }}>
          <div className="px-4 py-3 border-b border-line flex items-center gap-3">
            <div className="flex-1 flex items-center gap-2 bg-[#0A0A0B] border border-line rounded-[6px] px-2.5 h-8">
              <span className="text-muted">{I.search}</span>
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter logs..."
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
          <div className="flex-1 overflow-y-auto px-5 py-3 font-mono" style={{ background: '#050505', fontSize: 13, lineHeight: 1.7 }}>
            {filtered.map((l) => {
              const color = l.lvl === 'ERROR' ? '#E5484D' : l.lvl === 'WARN' ? '#FFB224' : '#22D3EE';
              return (
                <div key={l.id} className="flex gap-3 whitespace-nowrap">
                  <span className="text-muted tnum shrink-0">{new Date(l.ts).toLocaleTimeString('en-GB', { hour12: false })}</span>
                  <span style={{ color, width: 56 }} className="font-medium shrink-0">[{l.lvl}]</span>
                  <span className="text-[#C9C9CE] truncate">{l.m}</span>
                </div>
              );
            })}
            {filtered.length === 0 && <div className="text-muted">— no matches —</div>}
          </div>
        </motion.div>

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
            {FOG_NODES.map((n) => (
              <div key={n.id} className="flex items-center justify-between text-[11px] font-mono py-1">
                <span className="text-dim">{n.id}</span>
                <span className="tnum text-text">{byNode[n.id] || 0}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </PortalShell>
  );
}

/* ─────────────────────────  DEVICES PORTAL  ───────────────────────── */
function DevicesPortal({ deviceState, onClose }) {
  return (
    <PortalShell layoutId="panel-devices" title="Connected Devices" subtitle={`${DEVICES.length} REGISTERED`} onClose={onClose}
      headerRight={
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 bg-[#0A0A0B] border border-line rounded-[6px] px-2.5 h-8">
            <span className="text-muted">{I.search}</span>
            <input placeholder="Search devices..." className="bg-transparent text-[11px] font-mono text-text placeholder:text-muted outline-none w-32"/>
          </div>
        </div>
      }>
      <div className="p-6 grid grid-cols-4 gap-4">
        {DEVICES.map((d, i) => {
          const s = deviceState[d.id];
          const tone = s.status === 'WARNING' ? 'yellow' : 'green';
          const color = s.latency > 100 ? '#FFB224' : '#00DC82';
          return (
            <motion.div key={d.id} {...stagger(i * 0.5)} className="bg-bg border border-line rounded-[10px] p-4 hover:border-line2 transition-colors duration-150">
              <div className="flex items-center justify-between mb-3">
                <div className="font-mono tnum text-[12px] text-text">{d.id}</div>
                <Pill tone={tone} dot>{s.status}</Pill>
              </div>
              <div className="text-[14px] font-medium mb-1">{d.type}</div>
              <div className="text-[10px] font-mono text-muted tracking-[0.1em] mb-4">{d.fogNode}</div>
              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-line">
                <div>
                  <div className="text-[9px] font-mono text-muted tracking-[0.1em]">LATENCY</div>
                  <div className="text-[16px] font-mono font-extrabold tnum" style={{ color }}>
                    {s.latency.toFixed(1)}<span className="text-[10px] text-muted ml-0.5">ms</span>
                  </div>
                </div>
                <div>
                  <div className="text-[9px] font-mono text-muted tracking-[0.1em]">CPU</div>
                  <div className="text-[16px] font-mono font-extrabold tnum text-text">
                    {Math.round(s.cpuUsage)}<span className="text-[10px] text-muted ml-0.5">%</span>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </PortalShell>
  );
}

/* ─────────────────────────  KPI PORTAL  ───────────────────────── */
function KpiPortal({ id, kpis, latencySeries, tasksSeries, onClose }) {
  const [range, setRange] = useState('5m');
  const map = {
    latency: { title: 'Average Latency', subtitle: 'FLEET-WIDE · ms', value: kpis.latency.v, prev: kpis.latency.prev, unit: 'ms', decimals: 1, series: latencySeries, color: '#00DC82' },
    cpu:     { title: 'Average CPU',     subtitle: 'FLEET-WIDE · %',  value: kpis.cpu.v,     prev: kpis.cpu.prev,     unit: '%',  decimals: 1, series: latencySeries.map((p, i) => ({ ...p, v: 40 + Math.sin(i * 0.3) * 10 })), color: '#00DC82' },
    active:  { title: 'Active Devices',  subtitle: 'OF 12 REGISTERED', value: kpis.active.v, prev: kpis.active.prev, unit: '/12', decimals: 0, series: latencySeries.map((p, i) => ({ ...p, v: 12 })), color: '#00DC82' },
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
