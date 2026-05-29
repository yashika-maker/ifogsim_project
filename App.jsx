/* FogWatch — App orchestrator
 * Wires data pipeline, state, command palette, portal routing.
 * --------------------------------------------------------------------------
 * MOCK_MODE = true   →  generateMockTick() drives handleData() every 1200ms
 * MOCK_MODE = false  →  io(SOCKET_URL).on('fog-data', handleData)
 * Both paths emit the same shape: {deviceId, latency, cpuUsage, fogNode, timestamp}
 * --------------------------------------------------------------------------*/

function App() {
  /* ─── UI state ─── */
  const [mode, setMode] = useState('live'); // 'live' | 'ifogsim'
  const [showIntro, setShowIntro] = useState(true);
  const [paused, setPaused] = useState(false);
  const [now, setNow] = useState(new Date());
  const [activeView, setActiveView] = useState('overview');
  const [openPortal, setOpenPortal] = useState(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [fetchKey, setFetchKey] = useState(0); // increment to trigger an immediate re-fetch
  const [isLive,   setIsLive]   = useState(false);
  const [simCounts, setSimCounts] = useState({ devices: 12, fogNodes: 5 });
  const [rawDevices, setRawDevices] = useState([]); // real devices from server scan

  /* ─── Live state ─── */
  const [deviceState, setDeviceState] = useState(() =>
    Object.fromEntries(DEVICES.map((d) => [d.id, {
      latency: 40 + Math.random() * 20,
      cpuUsage: 30 + Math.random() * 30,
      lastSeen: Date.now(),
      status: 'ACTIVE',
    }]))
  );
  const [nodeCpu, setNodeCpu] = useState(() =>
    Object.fromEntries(FOG_NODES.map((n) => [n.id, 40 + Math.random() * 30]))
  );
  const [bandwidth, setBandwidth] = useState(() =>
    Object.fromEntries(FOG_NODES.map((n) => [n.id, 30 + Math.random() * 50]))
  );
  const [latencySeries, setLatencySeries] = useState(() =>
    Array.from({ length: 30 }, (_, i) => ({ t: i, v: 40 + Math.sin(i * 0.4) * 12 }))
  );
  const [tasksSeries, setTasksSeries] = useState(() =>
    Array.from({ length: 30 }, (_, i) => ({ t: i, v: 200 + Math.sin(i * 0.2) * 50 }))
  );
  const [kpis, setKpis] = useState({
    latency: { v: 47, prev: 47 },
    cpu:     { v: 51, prev: 51 },
    active:  { v: 12, prev: 12 },
    tasks:   { v: 220, prev: 220 },
  });
  const [alerts, setAlerts] = useState([]);
  const [logs, setLogs] = useState([]);

  /* ─── Refs ─── */
  const tickRef = useRef(0);
  const logIdRef = useRef(0);
  const alertIdRef = useRef(0);
  const pausedRef = useRef(paused);
  useEffect(() => { pausedRef.current = paused; }, [paused]);

  /* ─── Clock ─── */
  useEffect(() => {
    const i = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(i);
  }, []);

  /* ─── Data pipeline (mock OR socket) ─── */
  const handleData = useCallback((d) => {
    if (pausedRef.current) return;
    tickRef.current += 1;

    setDeviceState((prev) => ({
      ...prev,
      [d.deviceId]: {
        latency: d.latency,
        cpuUsage: d.cpuUsage,
        lastSeen: d.timestamp,
        status: d.latency > 130 ? 'WARNING' : d.cpuUsage > 90 ? 'WARNING' : 'ACTIVE',
      },
    }));

    if (d.nodeCpu) {
      setNodeCpu((prev) => ({ ...prev, ...d.nodeCpu }));
    } else {
      setNodeCpu((prev) => ({ ...prev, [d.fogNode]: prev[d.fogNode] * 0.7 + d.cpuUsage * 0.3 }));
    }

    if (d.bandwidth) setBandwidth((prev) => ({ ...prev, ...d.bandwidth }));

    setLatencySeries((prev) => prev.slice(1).concat({ t: tickRef.current, v: d.latency }));
    const tps = d.tasksPerSec ?? Math.round(200 + Math.random() * 100);
    setTasksSeries((prev) => prev.slice(1).concat({ t: tickRef.current, v: tps }));

    setKpis((prev) => ({ ...prev, tasks: { v: tps, prev: prev.tasks.v } }));

    if (d.latency > 100) {
      const critical = d.latency > 130;
      setAlerts((prev) => [{
        id: ++alertIdRef.current,
        tone: critical ? 'red' : 'yellow',
        severity: critical ? 'CRITICAL' : 'WARNING',
        msg: critical
          ? `Latency spike on ${d.deviceId} via ${d.fogNode} — ${d.latency.toFixed(0)}ms`
          : `Elevated latency from ${d.deviceId} — ${d.latency.toFixed(0)}ms`,
        ts: d.timestamp,
      }, ...prev].slice(0, 6));
    }

    const tpls = [
      { lvl: 'INFO', m: `Task dispatched to ${d.fogNode} from ${d.deviceId}` },
      { lvl: 'INFO', m: `Heartbeat received from ${d.deviceId}` },
      { lvl: 'INFO', m: `${d.fogNode} reported CPU=${d.cpuUsage}% latency=${d.latency.toFixed(1)}ms` },
      { lvl: 'INFO', m: `Tuple <${d.deviceId}::sensor> handled by ${d.fogNode}` },
    ];
    if (d.latency > 130) tpls.push({ lvl: 'ERROR', m: `Latency violation on ${d.deviceId} via ${d.fogNode}` });
    else if (d.latency > 100) tpls.push({ lvl: 'WARN', m: `Degraded link to ${d.deviceId}` });
    if (d.cpuUsage > 90) tpls.push({ lvl: 'WARN', m: `${d.fogNode} CPU saturation (${d.cpuUsage}%)` });

    const pick = tpls[Math.floor(Math.random() * tpls.length)];
    setLogs((prev) => [...prev.slice(-80), { id: ++logIdRef.current, ...pick, ts: d.timestamp }]);
  }, []);

  useEffect(() => {
    const fetchSimData = async () => {
      try {
        const res = await fetch('http://localhost:5000/api/network-status');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const raw = await res.json();

        // Map cpu_delays keys (FOG-01 or node name like "Alpha") → node IDs
        const nodeCpuMap = {};
        if (raw.cpu_delays && typeof raw.cpu_delays === 'object') {
          Object.entries(raw.cpu_delays).forEach(([key, val]) => {
            const node = FOG_NODES.find((n) => n.id === key || n.name === key);
            if (node) nodeCpuMap[node.id] = +val;
          });
        }

        // Map network_usage → per-node bandwidth
        // Scalar: apply to all nodes. Object: map by node id or name.
        const bandwidthMap = {};
        if (typeof raw.network_usage === 'number') {
          FOG_NODES.forEach((n) => { bandwidthMap[n.id] = raw.network_usage; });
        } else if (raw.network_usage && typeof raw.network_usage === 'object') {
          Object.entries(raw.network_usage).forEach(([key, val]) => {
            const node = FOG_NODES.find((n) => n.id === key || n.name === key);
            if (node) bandwidthMap[node.id] = +val;
          });
        }

        // Pick a random real device for log generation
        const realDevs = raw.devices ?? [];
        const gateway  = realDevs.find((d) => d.is_gateway);
        const edges    = realDevs.filter((d) => !d.is_gateway);
        const randReal = edges.length > 0 ? edges[Math.floor(Math.random() * edges.length)] : realDevs[0];
        const devId    = randReal ? randReal.ip : 'unknown';
        const fogName  = gateway ? (gateway.vendor || gateway.ip) : 'Alpha';

        // loop_delay is ms-per-loop → invert to tasks/sec
        const tasksPerSec = raw.loop_delay > 0
          ? Math.round(1000 / raw.loop_delay)
          : 200;

        // Use avg device latency for live graph animation
        const avgLatency = raw.devices && raw.devices.length > 0
          ? raw.devices.reduce((s, d) => s + (d.latency ?? 0), 0) / raw.devices.length
          : raw.loop_delay > 0 ? raw.loop_delay : 45;

        handleData({
          deviceId:    devId,
          latency:     +avgLatency.toFixed(1),
          cpuUsage:    nodeCpuMap[fogName] ?? raw.cpu_usage ?? 50,
          fogNode:     fogName,
          timestamp:   Date.now(),
          tasksPerSec,
          bandwidth:   Object.keys(bandwidthMap).length > 0 ? bandwidthMap : undefined,
          nodeCpu:     Object.keys(nodeCpuMap).length > 0 ? nodeCpuMap : undefined,
        });

        if (raw.num_devices != null || raw.num_fog_nodes != null) {
          setSimCounts((prev) => ({
            devices:  raw.num_devices  != null ? raw.num_devices  : prev.devices,
            fogNodes: raw.num_fog_nodes != null ? raw.num_fog_nodes : prev.fogNodes,
          }));
        }

        // Directly update KPIs from raw scan data
        const liveAvgLat = +avgLatency.toFixed(1);
        const liveCpu    = +(raw.cpu_usage ?? 50);
        setKpis((prev) => ({
          ...prev,
          latency: { v: liveAvgLat, prev: prev.latency.v },
          cpu:     { v: liveCpu,    prev: prev.cpu.v },
          tasks:   { v: tasksPerSec, prev: prev.tasks.v },
        }));

        // Real device list from server scan
        // Accepts: raw.devices, raw.scan_results (array or object keyed by IP)
        const devList = raw.devices ?? raw.scan_results ?? null;
        if (devList) {
          const arr = Array.isArray(devList)
            ? devList
            : Object.entries(devList).map(([ip, v]) =>
                typeof v === 'object' ? { ip, ...v } : { ip, latency: +v }
              );
          if (arr.length > 0) setRawDevices(arr);
        }

        setIsLive(true);
      } catch (err) {
        console.error('[FogWatch] fetch failed:', err.message);
        setIsLive(false);
      }
    };

    fetchSimData(); // immediate first tick
    const id = setInterval(fetchSimData, 5000);
    return () => clearInterval(id);
  }, [handleData, fetchKey]); // fetchKey bump restarts the interval with an immediate call

  /* ─── Derived KPIs ─── */
  useEffect(() => {
    const lat = Object.values(deviceState).map((d) => d.latency);
    const avgLat = lat.reduce((a, b) => a + b, 0) / lat.length;
    const cpus = Object.values(nodeCpu);
    const avgCpu = cpus.reduce((a, b) => a + b, 0) / cpus.length;
    // Prefer server-reported device count; fall back to local status derivation
    const active = simCounts.devices ?? Object.values(deviceState).filter((d) => d.status !== 'OFFLINE').length;
    setKpis((prev) => ({
      ...prev,
      latency: prev.latency.v !== +avgLat.toFixed(1) ? { v: +avgLat.toFixed(1), prev: prev.latency.v } : prev.latency,
      cpu:     prev.cpu.v     !== +avgCpu.toFixed(1) ? { v: +avgCpu.toFixed(1),  prev: prev.cpu.v     } : prev.cpu,
      active:  prev.active.v  !== active             ? { v: active,              prev: prev.active.v  } : prev.active,
    }));
  }, [deviceState, nodeCpu, simCounts]);

  /* ─── Actions ─── */
  const handleReset = useCallback(() => {
    setAlerts([]); setLogs([]); tickRef.current = 0;
    setLatencySeries(Array.from({ length: 30 }, (_, i) => ({ t: i, v: 45 })));
    setTasksSeries(Array.from({ length: 30 }, (_, i) => ({ t: i, v: 220 })));
  }, []);

  const handleExport = useCallback(() => {
    const ts = new Date().toISOString();

    // Prefer real scanned devices; warn and bail if none available yet
    if (rawDevices.length === 0) {
      alert('No live network data yet — wait for the scan to complete and try again.');
      return;
    }

    // Quote a CSV cell: wrap in double-quotes, escape inner quotes
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    const header = ['IP Address', 'Hostname', 'Vendor / Device', 'MAC Address', 'Role', 'Latency (ms)', 'Status', 'Scanned At'];

    const dataRows = rawDevices.map((d) => [
      q(d.ip        ?? ''),
      q(d.hostname  ?? ''),
      q(d.vendor    ?? 'Unknown Device'),
      q(d.mac       ?? ''),
      q(d.is_gateway ? 'FOG GATEWAY' : 'EDGE DEVICE'),
      q(d.latency != null ? (+d.latency).toFixed(1) : '0.0'),
      q((d.status  ?? 'active').toUpperCase()),
      q(ts),
    ]);

    const csv = [header.map(q), ...dataRows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = `fogwatch-scan-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [rawDevices]);

  /* ─── Keyboard shortcuts ─── */
  useEffect(() => {
    const onKey = (e) => {
      const inField = ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      if (inField || paletteOpen || openPortal) return;
      if (e.code === 'Space') { e.preventDefault(); setPaused((p) => !p); }
      else if (e.key.toLowerCase() === 'r') { handleReset(); }
      else if (e.key.toLowerCase() === 'e') { handleExport(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paletteOpen, openPortal, handleReset, handleExport]);

  /* ─── Command palette actions ─── */
  const paletteActions = useMemo(() => [
    { id: 'open-latency',   label: 'Open Latency Deep Dive',   icon: I.activity, run: () => setOpenPortal('latency') },
    { id: 'open-topology',  label: 'Open Network Topology',    icon: I.network,  run: () => setOpenPortal('topology') },
    { id: 'open-cpu',       label: 'Open Compute Distribution',icon: I.cpu,      run: () => setOpenPortal('cpu') },
    { id: 'open-tasks',     label: 'Open Task Pipeline',       icon: I.zap,      run: () => setOpenPortal('tasks') },
    { id: 'open-alerts',    label: 'Open Alert Center',        icon: I.bell,     run: () => setOpenPortal('alerts') },
    { id: 'open-bandwidth', label: 'Open Network Throughput',  icon: I.gauge,    run: () => setOpenPortal('bandwidth') },
    { id: 'open-logs',      label: 'Open System Logs',         icon: I.terminal, run: () => setOpenPortal('logs') },
    { id: 'open-devices',   label: 'Open Connected Devices',   icon: I.cpu,      run: () => setOpenPortal('devices') },
    { id: 'pause',          label: paused ? 'Resume simulation' : 'Pause simulation', icon: paused ? I.play : I.pause, shortcut: 'SPC', run: () => setPaused((p) => !p) },
    { id: 'reset',          label: 'Reset simulation',         icon: I.reset,    shortcut: 'R',  run: handleReset },
    { id: 'export',         label: 'Export devices CSV',       icon: I.download, shortcut: 'E',  run: handleExport },
    { id: 'view-overview',  label: 'View — Overview',          icon: I.grid,     run: () => setActiveView('overview') },
    { id: 'view-fognodes',  label: 'View — Fog Nodes',         icon: I.network,  run: () => setActiveView('fognodes') },
    { id: 'view-devices',   label: 'View — Devices',           icon: I.cpu,      run: () => setActiveView('devices') },
    { id: 'view-security',  label: 'View — Security',          icon: I.shield,   run: () => setActiveView('security') },
    { id: 'view-analytics', label: 'View — Analytics',         icon: I.chart,    run: () => setActiveView('analytics') },
  ], [paused, handleReset, handleExport]);

  /* ─── Render ─── */
  return (
    <>
      <AnimatePresence>
        {showIntro && <IntroSequence key="intro" onComplete={() => setShowIntro(false)} />}
      </AnimatePresence>

      <div className="min-h-screen w-full bg-bg text-text font-sans">
        <Header
          now={now} paused={paused}
          onPause={() => setPaused((p) => !p)}
          onReset={handleReset}
          onCommandPalette={() => setPaletteOpen(true)}
          mode={mode} onModeChange={setMode}
        />
        <div className="flex" style={{ minHeight: 'calc(100vh - 56px)' }}>
          {mode === 'live' ? (
            <>
              <Sidebar
                activeView={activeView}
                onView={setActiveView}
                nodeCpu={nodeCpu}
                alertCount={alerts.length}
                onOpenNode={() => setOpenPortal('topology')}
                simCounts={simCounts}
                rawDevices={rawDevices}
              />
              <Main
                activeView={activeView}
                kpis={kpis} deviceState={deviceState} nodeCpu={nodeCpu}
                bandwidth={bandwidth} latencySeries={latencySeries} tasksSeries={tasksSeries}
                alerts={alerts} logs={logs}
                onOpenPortal={setOpenPortal}
                onExport={handleExport} onReset={handleReset}
                onRefresh={() => setFetchKey((k) => k + 1)}
                isLive={isLive}
                simCounts={simCounts}
                rawDevices={rawDevices}
              />
            </>
          ) : (
            /* ── iFogSim results dashboard — self-contained, no live data ── */
            <SimResultsDashboard />
          )}
        </div>

        {paused && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="fixed bottom-6 left-1/2 z-30 -translate-x-1/2 inline-flex items-center gap-2 h-9 px-4 rounded-full border border-line2 bg-surface"
            style={{ boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }}
          >
            <span className="w-2 h-2 rounded-full bg-warn"/>
            <span className="text-[11px] font-mono tracking-[0.15em] text-text font-medium">MONITORING PAUSED</span>
            <span className="text-[10px] font-mono text-muted">Press SPACE to resume</span>
          </motion.div>
        )}
      </div>

      {/* ── Portals ── */}
      <AnimatePresence>
        {openPortal === 'latency' &&
          <LatencyPortal key="latency" data={latencySeries} deviceState={deviceState} simCounts={simCounts} onClose={() => setOpenPortal(null)}/>}
        {openPortal === 'topology' &&
          <TopologyPortal key="topology" nodeCpu={nodeCpu} deviceState={deviceState} bandwidth={bandwidth} simCounts={simCounts} onClose={() => setOpenPortal(null)}/>}
        {openPortal === 'cpu' &&
          <CpuPortal key="cpu" nodeCpu={nodeCpu} deviceState={deviceState} simCounts={simCounts} onClose={() => setOpenPortal(null)}/>}
        {openPortal === 'tasks' &&
          <TasksPortal key="tasks" data={tasksSeries} simCounts={simCounts} onClose={() => setOpenPortal(null)}/>}
        {openPortal === 'alerts' &&
          <AlertsPortal key="alerts" alerts={alerts} onClose={() => setOpenPortal(null)}/>}
        {openPortal === 'bandwidth' &&
          <BandwidthPortal key="bandwidth" onClose={() => setOpenPortal(null)}/>}
        {openPortal === 'logs' &&
          <LogsPortal key="logs" onClose={() => setOpenPortal(null)}/>}
        {openPortal === 'devices' &&
          <DevicesPortal key="devices" onClose={() => setOpenPortal(null)}/>}
        {openPortal && openPortal.startsWith('kpi-') &&
          <KpiPortal key={openPortal} id={openPortal.slice(4)} kpis={kpis} latencySeries={latencySeries} tasksSeries={tasksSeries} onClose={() => setOpenPortal(null)}/>}
      </AnimatePresence>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} actions={paletteActions}/>
    </>
  );
}

/* ─────────────────────────  MAIN (dashboard body)  ───────────────────────── */
function Main({
  activeView, kpis, deviceState, nodeCpu, bandwidth,
  latencySeries, tasksSeries, alerts, logs,
  onOpenPortal, onExport, onReset, onRefresh, isLive, simCounts, rawDevices,
}) {
  const stagger = (i) => ({
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.4, delay: 0.03 * i, ease: EASE },
  });

  const titles = {
    overview: 'System Overview',
    fognodes: 'Fog Nodes',
    devices: 'Devices',
    security: 'Security',
    analytics: 'Analytics',
  };

  return (
    <main className="flex-1 min-w-0 px-6 py-6 max-w-[1280px]">
      {/* Page header */}
      <motion.div {...stagger(0)} className="flex items-end justify-between mb-5">
        <div>
          <h1 className="text-[22px] font-extrabold tracking-tight leading-none">{titles[activeView]}</h1>
          <div className="text-[10px] font-mono text-muted tracking-[0.15em] mt-2 flex items-center gap-2">
            <span>SESSION</span><span className="text-line">·</span>
            <span>iFogSim v2</span><span className="text-line">·</span>
            <span className="text-accent">LIVE</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onExport}
            className="h-8 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium rounded-[6px] border border-line bg-surface text-dim hover:text-text hover:border-line2 transition-colors duration-150"
            style={{ transitionTimingFunction: 'cubic-bezier(0.32,0.72,0,1)' }}
          >
            <span className="opacity-80">{I.download}</span>
            Export CSV
          </button>
          <button
            onClick={onReset}
            className="h-8 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium rounded-[6px] bg-accent text-[#0A1A12] hover:brightness-110 transition-all duration-150"
          >
            Reset
          </button>
        </div>
      </motion.div>

      {activeView === 'overview' && (
        <OverviewView
          kpis={kpis} deviceState={deviceState} nodeCpu={nodeCpu} bandwidth={bandwidth}
          latencySeries={latencySeries} tasksSeries={tasksSeries}
          alerts={alerts} logs={logs}
          onOpenPortal={onOpenPortal} stagger={stagger}
          onRefresh={onRefresh} isLive={isLive} simCounts={simCounts} rawDevices={rawDevices}
        />
      )}
      {activeView === 'fognodes'  && <FogNodesView nodeCpu={nodeCpu} bandwidth={bandwidth} deviceState={deviceState} onOpenPortal={onOpenPortal} stagger={stagger} simCounts={simCounts} rawDevices={rawDevices}/>}
      {activeView === 'devices'   && <DevicesView rawDevices={rawDevices} simCounts={simCounts} deviceState={deviceState} onOpenPortal={onOpenPortal} stagger={stagger}/>}
      {activeView === 'security'  && <PlaceholderView title="Security" subtitle="Threat detection · access logs · attack surface" stagger={stagger}/>}
      {activeView === 'analytics' && <PlaceholderView title="Analytics" subtitle="Historical trends · forecasting · anomaly detection" stagger={stagger}/>}

      <div className="h-6"/>
    </main>
  );
}

/* ─────────────────────────  OVERVIEW (default)  ───────────────────────── */
function OverviewView({ kpis, deviceState, nodeCpu, bandwidth, latencySeries, tasksSeries, alerts, logs, onOpenPortal, stagger, onRefresh, isLive, simCounts, rawDevices }) {
  return (
    <>
      <motion.div {...stagger(0)} className="mb-6">
        <LiveMonitorBanner onRefresh={onRefresh} isLive={isLive}/>
      </motion.div>

      <motion.div {...stagger(1)} className="grid grid-cols-12 gap-6 mb-6">
        <KpiCard col={3} id="latency" label="AVG LATENCY"    value={kpis.latency.v} prev={kpis.latency.prev} unit="ms"  decimals={1} betterDirection="down" onOpen={onOpenPortal}/>
        <KpiCard col={3} id="cpu"     label="AVG CPU"        value={kpis.cpu.v}     prev={kpis.cpu.prev}     unit="%"   decimals={1} betterDirection="down" onOpen={onOpenPortal}/>
        <KpiCard col={3} id="active"  label="ACTIVE DEVICES" value={kpis.active.v}  prev={kpis.active.prev}  unit={`/ ${simCounts.devices}`} decimals={0} betterDirection="up"   onOpen={onOpenPortal}/>
        <KpiCard col={3} id="tasks"   label="TASKS / SEC"    value={kpis.tasks.v}   prev={kpis.tasks.prev}   unit="t/s" decimals={0} betterDirection="up"   onOpen={onOpenPortal}/>
      </motion.div>

      <div className="grid grid-cols-12 gap-6 mb-6">
        <motion.div {...stagger(2)} className="col-span-8"><LatencyCard data={latencySeries} onOpen={onOpenPortal}/></motion.div>
        <motion.div {...stagger(3)} className="col-span-4"><TopologyCard nodeCpu={nodeCpu} deviceState={deviceState} onOpen={onOpenPortal} simCounts={simCounts}/></motion.div>
      </div>

      <div className="grid grid-cols-12 gap-6 mb-6">
        <motion.div {...stagger(4)} className="col-span-6"><CpuPerNodeCard nodeCpu={nodeCpu} onOpen={onOpenPortal} simCounts={simCounts}/></motion.div>
        <motion.div {...stagger(5)} className="col-span-6"><TasksRateCard data={tasksSeries} onOpen={onOpenPortal}/></motion.div>
      </div>

      <div className="grid grid-cols-12 gap-6 mb-6">
        <motion.div {...stagger(6)} className="col-span-4"><AlertsCard alerts={alerts} onOpen={onOpenPortal}/></motion.div>
        <motion.div {...stagger(7)} className="col-span-4"><BandwidthCard bandwidth={bandwidth} onOpen={onOpenPortal} simCounts={simCounts}/></motion.div>
        <motion.div {...stagger(8)} className="col-span-4"><TerminalCard logs={logs} onOpen={onOpenPortal}/></motion.div>
      </div>

      <motion.div {...stagger(9)}>
        <DevicesTable rawDevices={rawDevices} deviceState={deviceState} onOpen={onOpenPortal} simCounts={simCounts}/>
      </motion.div>
    </>
  );
}

/* ─────────────────────────  FOG NODES VIEW  ───────────────────────── */
function FogNodesView({ nodeCpu, bandwidth, deviceState, onOpenPortal, stagger, simCounts, rawDevices }) {
  const activeNodes  = FOG_NODES.slice(0, simCounts?.fogNodes ?? 1);
  const hasReal      = rawDevices && rawDevices.length > 0;

  // Gateways: is_gateway devices, matched positionally to activeNodes
  const gateways     = hasReal ? rawDevices.filter((d) => d.is_gateway)  : [];
  // Edge devices: non-gateway real devices, distributed across fog nodes
  const edgeDevices  = hasReal ? rawDevices.filter((d) => !d.is_gateway) : [];
  const nodeCount    = Math.max(activeNodes.length, 1);

  return (
    <>
      <motion.div {...stagger(1)} className="mb-6">
        <TopologyCard nodeCpu={nodeCpu} deviceState={deviceState} onOpen={onOpenPortal} simCounts={simCounts}/>
      </motion.div>
      <motion.div {...stagger(2)} className="grid grid-cols-1 gap-4">
        {activeNodes.map((n, i) => {
          const cpu  = nodeCpu[n.id] ?? 0;
          const bw   = bandwidth[n.id] ?? 0;
          const tone = cpu > 80 ? '#E5484D' : cpu > 60 ? '#FFB224' : '#00DC82';

          // Real gateway device for this slot (positional match)
          const gw = gateways[i];

          // Device chips: real IPs distributed evenly, or fallback to static DEVICES
          const sliceSize  = Math.ceil(edgeDevices.length / nodeCount);
          const realChips  = hasReal
            ? edgeDevices.slice(i * sliceSize, (i + 1) * sliceSize)
            : DEVICES.filter((d) => d.fogNode === n.id);
          const chipCount  = hasReal ? realChips.length : realChips.length;

          return (
            <Card key={n.id} padding={20}>
              <div className="grid grid-cols-12 gap-6 items-center">
                {/* Identity */}
                <div className="col-span-3">
                  <div className="flex items-center gap-2.5 mb-1">
                    <span className="w-2 h-2 rounded-full" style={{ background: tone, boxShadow: `0 0 0 3px ${tone}22` }}/>
                    <h3 className="text-[15px] font-semibold">{n.name}</h3>
                    <Pill tone="neutral">{n.role.toUpperCase()}</Pill>
                  </div>
                  {/* Show real gateway IP when available, otherwise node ID */}
                  <div className="text-[10px] font-mono text-muted tracking-[0.15em]">
                    {gw ? gw.ip : n.id}
                  </div>
                  {gw?.vendor && (
                    <div className="text-[10px] font-mono tracking-[0.1em] mt-0.5" style={{ color: '#4A4A52' }}>
                      {gw.vendor}
                    </div>
                  )}
                </div>
                {/* CPU */}
                <div className="col-span-2">
                  <div className="text-[9px] font-mono text-muted tracking-[0.15em]">CPU</div>
                  <div className="text-[20px] font-mono font-extrabold tnum" style={{ color: tone }}>
                    <AnimatedNumber value={cpu}/><span className="text-[11px] text-muted">%</span>
                  </div>
                </div>
                {/* Bandwidth */}
                <div className="col-span-2">
                  <div className="text-[9px] font-mono text-muted tracking-[0.15em]">BANDWIDTH</div>
                  <div className="text-[20px] font-mono font-extrabold tnum text-text">
                    <AnimatedNumber value={bw}/><span className="text-[11px] text-muted ml-1">Mbps</span>
                  </div>
                </div>
                {/* Device count */}
                <div className="col-span-2">
                  <div className="text-[9px] font-mono text-muted tracking-[0.15em]">DEVICES</div>
                  <div className="text-[20px] font-mono font-extrabold tnum text-text">{chipCount}</div>
                </div>
                {/* Device chips — real IPs or fallback IDs */}
                <div className="col-span-3 flex justify-end">
                  <div className="flex flex-wrap gap-1 justify-end">
                    {hasReal
                      ? realChips.map((d) => (
                          <span key={d.ip} className="text-[10px] font-mono tnum text-dim border border-line bg-bg px-1.5 py-0.5 rounded-[4px]">
                            {d.ip}
                          </span>
                        ))
                      : realChips.map((d) => (
                          <span key={d.id} className="text-[10px] font-mono tnum text-dim border border-line bg-bg px-1.5 py-0.5 rounded-[4px]">
                            {d.id}
                          </span>
                        ))
                    }
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </motion.div>
    </>
  );
}

/* ─────────────────────────  DEVICES VIEW  ───────────────────────── */
function DevicesView({ rawDevices, simCounts, deviceState, onOpenPortal, stagger }) {
  const count   = simCounts?.devices ?? 4;
  const hasReal = rawDevices.length > 0;
  const visible = hasReal
    ? rawDevices.slice(0, count)
    : Array.from({ length: count }); // placeholders

  return (
    <>
      {/* Header strip */}
      <motion.div {...stagger(0)} className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <LiveDot size={6} color={hasReal ? '#00DC82' : '#FFB224'} />
          <span className="text-[11px] font-mono text-dim tracking-[0.15em] uppercase">
            {hasReal ? `${visible.length} devices · Live scan` : 'Scanning network…'}
          </span>
        </div>
        <span className="text-[10px] font-mono text-muted tracking-[0.1em]">
          localhost:5000 · REST
        </span>
      </motion.div>

      {/* Device cards */}
      <motion.div {...stagger(1)} className="grid grid-cols-4 gap-4 mb-6">
        {visible.map((dev, i) => {
          if (!dev) {
            /* Skeleton placeholder */
            return (
              <Card key={i} padding={16}>
                <motion.div
                  animate={{ opacity: [0.3, 0.6, 0.3] }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut', delay: i * 0.15 }}
                  className="space-y-3"
                >
                  <div className="h-3 w-24 rounded bg-line"/>
                  <div className="h-3 w-32 rounded bg-line"/>
                  <div className="h-3 w-20 rounded bg-line"/>
                  <div className="pt-3 border-t border-line grid grid-cols-2 gap-2">
                    <div className="h-6 rounded bg-line"/>
                    <div className="h-6 rounded bg-line"/>
                  </div>
                </motion.div>
              </Card>
            );
          }

          /* Normalise field names from server scan */
          const ip      = dev.ip ?? dev.id ?? dev.address ?? `Device ${i + 1}`;
          const latency = +(dev.latency ?? dev.execution_time ?? dev.rtt ?? 0);
          const type    = dev.vendor ?? dev.type ?? dev.device_type ?? 'Unknown Device';
          const fogNode = dev.fog_node ?? dev.fogNode ?? dev.node ?? FOG_NODES[i % FOG_NODES.length]?.name ?? '—';
          const status  = (dev.status ?? 'active').toUpperCase();
          const tone    = status === 'ACTIVE' ? 'green' : status === 'WARNING' ? 'yellow' : 'gray';
          const color   = latency > 100 ? '#FFB224' : '#00DC82';

          return (
            <Card key={ip + i} padding={16}>
              <div className="flex items-center justify-between mb-3">
                <div className="font-mono text-[11px] text-accent tracking-[0.05em]">{ip}</div>
                <Pill tone={tone} dot>{status}</Pill>
              </div>
              <div className="text-[13px] font-semibold tracking-tight mb-0.5">{type}</div>
              <div className="text-[10px] font-mono text-muted tracking-[0.08em] mb-3">{fogNode}</div>
              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-line">
                <div>
                  <div className="text-[9px] font-mono text-muted tracking-[0.1em] mb-1">LATENCY</div>
                  <div className="text-[18px] font-mono font-extrabold tnum leading-none" style={{ color }}>
                    {latency.toFixed(1)}
                    <span className="text-[10px] font-normal text-muted ml-0.5">ms</span>
                  </div>
                </div>
                <div>
                  <div className="text-[9px] font-mono text-muted tracking-[0.1em] mb-1">LAST SEEN</div>
                  <div className="text-[13px] font-mono text-dim leading-none">just now</div>
                </div>
              </div>
            </Card>
          );
        })}
      </motion.div>
    </>
  );
}

/* ─────────────────────────  PLACEHOLDER VIEW  ───────────────────────── */
function PlaceholderView({ title, subtitle, stagger }) {
  return (
    <motion.div {...stagger(1)}>
      <Card padding={48} className="flex flex-col items-center justify-center text-center" >
        <div className="w-12 h-12 rounded-full border border-line flex items-center justify-center text-muted mb-4">{I.shield}</div>
        <h2 className="text-[18px] font-semibold tracking-tight mb-2">{title}</h2>
        <div className="text-[12px] text-dim mb-1">{subtitle}</div>
        <div className="text-[10px] font-mono text-muted tracking-[0.15em] mt-4">COMING SOON · v2.2</div>
      </Card>
    </motion.div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   iFogSim RESULTS DASHBOARD
   Self-contained. Fetches /api/simulation-results once on mount.
   Uses ONLY simulation data — no live WiFi scan, no real device IPs.
   ═══════════════════════════════════════════════════════════════════════════ */

/* ── Sidebar: navigation + energy-keyed FOG NODES list ── */
function SimSidebar({ entries, nodeData, simCounts, activeView, onView }) {
  const navItems = [
    { id: 'overview',  label: 'Overview',  icon: I.grid    },
    { id: 'fognodes',  label: 'Fog Nodes', icon: I.network },
    { id: 'devices',   label: 'Devices',   icon: I.cpu     },
    { id: 'security',  label: 'Security',  icon: I.shield  },
    { id: 'analytics', label: 'Analytics', icon: I.chart   },
  ];
  const peakE = entries[0] ? +entries[0][1] : 1;

  return (
    <aside className="w-[240px] shrink-0 border-r border-line bg-bg flex flex-col"
      style={{ minHeight: 'calc(100vh - 56px)' }}>

      {/* Navigation */}
      <div className="px-4 pt-5 pb-2">
        <div className="text-[10px] font-mono tracking-[0.15em] text-muted mb-2 px-2">NAVIGATION</div>
        <LayoutGroup id="sim-sidebar-nav">
          <nav className="flex flex-col gap-0.5">
            {navItems.map((n) => {
              const active = activeView === n.id;
              return (
                <button key={n.id} onClick={() => onView(n.id)}
                  className="relative h-9 px-2 rounded-[6px] flex items-center gap-2.5 text-left text-[13px] transition-colors duration-150"
                  style={{ color: active ? '#00DC82' : '#8B8B92', background: active ? 'rgba(0,220,130,0.08)' : 'transparent',
                    transitionTimingFunction: 'cubic-bezier(0.32,0.72,0,1)' }}
                  onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = '#1A1A1F'; }}
                  onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = active ? 'rgba(0,220,130,0.08)' : 'transparent'; }}
                >
                  {active && (
                    <motion.div layoutId="simSideNavBar"
                      className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-sm"
                      style={{ background: '#00DC82' }}
                      transition={{ duration: 0.4, ease: EASE }}/>
                  )}
                  <span className="ml-1">{n.icon}</span>
                  <span className="font-medium">{n.label}</span>
                </button>
              );
            })}
          </nav>
        </LayoutGroup>
      </div>

      {/* FOG NODES derived from energy object keys */}
      {entries.length > 0 && (
        <div className="px-4 pt-6 pb-4">
          <div className="text-[10px] font-mono tracking-[0.15em] text-muted mb-2 px-2">FOG NODES</div>
          <div className="flex flex-col">
            {entries.map(([name, val], idx) => {
              const cpu  = nodeData?.[idx]?.cpu ?? Math.round((+val / peakE) * 100);
              const tone = cpu > 80 ? '#E5484D' : cpu > 60 ? '#FFB224' : '#00DC82';
              const fogName = FOG_NODES[idx]?.name ?? name;
              const fogId   = FOG_NODES[idx]?.id   ?? name;
              const label   = fogName;
              return (
                <div key={name} className="h-9 px-2 flex items-center gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ background: tone, boxShadow: `0 0 0 3px ${tone}22` }}/>
                  <span className="text-[12px] text-text font-medium truncate flex-1">{label}</span>
                  <span className="text-[12px] font-mono tnum text-dim shrink-0">
                    {cpu}<span className="text-muted">%</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Session footer */}
      <div className="mt-auto px-4 py-4 border-t border-line">
        <div className="text-[10px] font-mono text-muted tracking-[0.1em]">SESSION · iFogSim v2</div>
        <div className="text-[10px] font-mono tracking-[0.1em] mt-1 flex items-center gap-1.5">
          <span className="text-dim">{simCounts.fogNodes}</span>
          <span className="text-muted">NODES ·</span>
          <span className="text-dim">{simCounts.devices}</span>
          <span className="text-muted">DEVICES</span>
        </div>
      </div>
    </aside>
  );
}

/* ── Topology card: CLOUD → GATEWAY (amber) → fog node circles ── */
function SimTopologyCard({ nodeCpu, simCounts, onOpen }) {
  const W        = 320;
  const GW_COLOR = '#FFB224';
  const cloud    = { x: W / 2, y: 22 };

  const n      = Math.max(1, simCounts?.fogNodes ?? 1);
  const active = FOG_NODES.slice(0, n);
  const r      = n <= 1 ? 22 : n <= 3 ? 19 : n <= 5 ? 15 : n <= 8 ? 11 : 9;
  const GW_R   = r;
  const padX   = r + 10;
  const gwY    = 33 + 10 + r;
  const nodeY  = gwY + r + 50 + r;
  const H      = Math.max(nodeY + r + 32, 200);
  const gateway = { x: W / 2, y: gwY };

  const gwCpu = active.length > 0
    ? Math.round(active.reduce((s, nd) => s + (nodeCpu[nd.id] ?? 40), 0) / active.length)
    : 40;
  const nodePos = active.map((node, i) => ({
    ...node,
    x: n === 1 ? W / 2 : padX + (i * (W - padX * 2)) / (n - 1),
    y: nodeY,
  }));
  const colorFor = (cpu) => cpu > 80 ? '#E5484D' : cpu > 60 ? '#FFB224' : '#00DC82';

  return (
    <Card padding={20} className="h-full" layoutId="panel-topology" onClick={() => onOpen('topology')}>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[13px] font-semibold tracking-tight">Node Topology</h3>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-muted tracking-[0.1em]">
            CLOUD ↔ GW ↔ {n} FOG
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

        {/* Cloud → Gateway: static line + animated dashes + moving packet */}
        <line x1={cloud.x} y1={cloud.y + 11} x2={gateway.x} y2={gateway.y - GW_R}
          stroke="#1F1F23" strokeWidth="1"/>
        <line x1={cloud.x} y1={cloud.y + 11} x2={gateway.x} y2={gateway.y - GW_R}
          stroke={GW_COLOR} strokeOpacity="0.5" strokeWidth="1" strokeDasharray="3 5">
          <animate attributeName="stroke-dashoffset" from="0" to="-16" dur="0.9s" repeatCount="indefinite"/>
        </line>
        <circle r="1.5" fill={GW_COLOR}>
          <animateMotion dur="1.2s" repeatCount="indefinite"
            path={`M${cloud.x},${cloud.y + 11} L${gateway.x},${gateway.y - GW_R}`}/>
        </circle>

        {/* Gateway → fog nodes */}
        {nodePos.map((node) => {
          const cpu = nodeCpu[node.id] ?? 40;
          const c   = colorFor(cpu);
          const dur = `${1.8 + (node.id.charCodeAt(5) % 4) * 0.35}s`;
          return (
            <g key={`gwl-${node.id}`}>
              <line x1={gateway.x} y1={gateway.y + GW_R} x2={node.x} y2={node.y - r}
                stroke="#1F1F23" strokeWidth="1"/>
              <line x1={gateway.x} y1={gateway.y + GW_R} x2={node.x} y2={node.y - r}
                stroke={c} strokeOpacity="0.4" strokeWidth="1" strokeDasharray="3 5">
                <animate attributeName="stroke-dashoffset" from="0" to="-16" dur="1s" repeatCount="indefinite"/>
              </line>
              <circle r="1.5" fill={c}>
                <animateMotion dur={dur} repeatCount="indefinite"
                  path={`M${gateway.x},${gateway.y + GW_R} L${node.x},${node.y - r}`}/>
              </circle>
            </g>
          );
        })}

        {/* Gateway circle (amber, same radius as fog nodes) */}
        <circle cx={gateway.x} cy={gateway.y} r={GW_R + 3}
          fill="none" stroke={GW_COLOR} strokeOpacity="0.25">
          <animate attributeName="r"
            values={`${GW_R + 2};${GW_R + 6};${GW_R + 2}`} dur="2.4s" repeatCount="indefinite"/>
          <animate attributeName="stroke-opacity" values="0.3;0;0.3" dur="2.4s" repeatCount="indefinite"/>
        </circle>
        <circle cx={gateway.x} cy={gateway.y} r={GW_R}
          fill="#131316" stroke={GW_COLOR} strokeWidth="1.5"/>
        <text x={gateway.x} y={gateway.y + Math.round(r * 0.3)} textAnchor="middle"
          fontSize={Math.max(7, Math.round(r * 0.55))} fontFamily="Geist Mono" fontWeight="700"
          fill={GW_COLOR}>GW</text>
        <text x={gateway.x} y={gateway.y + GW_R + 10} textAnchor="middle"
          fontSize="7" fontFamily="Geist Mono" fill="#8B8B92" letterSpacing="0.5">GATEWAY</text>

        {/* Fog node circles */}
        {nodePos.map((node) => {
          const cpu = nodeCpu[node.id] ?? 40;
          const c   = colorFor(cpu);
          const fs  = r >= 19 ? 11 : r >= 14 ? 9 : 7;
          const lbl = (node.name.length <= 4 ? node.name : node.name.slice(0, 3)).toUpperCase();
          return (
            <g key={node.id}>
              <circle cx={node.x} cy={node.y} r={r + 4}
                fill="none" stroke={c} strokeOpacity="0.25">
                <animate attributeName="r"
                  values={`${r + 2};${r + 7};${r + 2}`} dur="2s" repeatCount="indefinite"/>
                <animate attributeName="stroke-opacity"
                  values="0.3;0;0.3" dur="2s" repeatCount="indefinite"/>
              </circle>
              <circle cx={node.x} cy={node.y} r={r} fill="#131316" stroke={c} strokeWidth="1.5"/>
              <text x={node.x} y={node.y + (r >= 15 ? 1 : 2)} textAnchor="middle"
                fontSize={fs} fontFamily="Geist Mono" fontWeight="700" fill="#EDEDEF">
                {Math.round(cpu)}
              </text>
              {r >= 11 && (
                <text x={node.x} y={node.y + r + 9} textAnchor="middle"
                  fontSize="7" fontFamily="Geist Mono" fill="#8B8B92" letterSpacing="0.5">
                  {lbl}
                </text>
              )}
            </g>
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

/* ── Main iFogSim dashboard: fetches results.json, derives all state, renders panels ── */
const SIM_SCENARIOS = [
  { id: 'dcns',          label: 'DCNS',          desc: 'Data Center Network' },
  { id: 'vrgame',        label: 'VR Game',        desc: 'VR Gaming Workload'  },
  { id: 'microservices', label: 'Microservices',  desc: 'Microservice Mesh'   },
  { id: 'healthcare',    label: 'Healthcare',     desc: 'Healthcare IoT'      },
];

function SimResultsDashboard() {
  const [rawData, setRawData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fetchErr, setFetchErr] = useState(null);
  const [activeView, setActiveView] = useState('overview');
  const [openPortal, setOpenPortal] = useState(null);
  const [scenario, setScenario] = useState('dcns');
  const [animLatency, setAnimLatency] = useState(null);
  const [animTasks, setAnimTasks] = useState(null);
  const tickSimRef = useRef(0);

  /* Fetch simulation results when scenario changes */
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setRawData(null);
      try {
        const res = await fetch(`http://localhost:5000/api/simulation-results?scenario=${scenario}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (json.error) throw new Error(json.error);
        setRawData(json);
        setFetchErr(null);
      } catch (e) {
        setFetchErr(e.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [scenario]);

  /* ── Sync animated KPI values ── */
  const [animKpis, setAnimKpis] = useState(null);
  useEffect(() => {
    if (!animLatency || !animTasks) return;
    const latV = animLatency[animLatency.length - 1]?.v ?? 0;
    const tasksV = animTasks[animTasks.length - 1]?.v ?? 0;
    const baseCpu = sim?.kpis?.cpu?.v ?? 50;
    const cpuV = +(baseCpu + Math.sin(Date.now() / 3000) * 5).toFixed(1);
    setAnimKpis((prev) => ({
      latency: { v: latV,  prev: prev?.latency?.v ?? latV  },
      tasks:   { v: tasksV, prev: prev?.tasks?.v  ?? tasksV },
      cpu:     { v: cpuV,  prev: prev?.cpu?.v     ?? cpuV  },
    }));
  }, [animLatency, animTasks]);

  /* ── Animate latency and tasks series ── */
  useEffect(() => {
    if (!rawData) return;
    const id = setInterval(() => {
      tickSimRef.current += 1;
      const t = tickSimRef.current;
      const loopMs = +(rawData.loop_delay ?? 0);
      const execCost = +(rawData.execution_cost ?? 0);
      const numDev = +(rawData.num_devices ?? 1);
      const latencyMs = loopMs > 1
        ? +loopMs.toFixed(1)
        : execCost > 0 && numDev > 0
          ? +(execCost / numDev / 1000).toFixed(1)
          : 45;
      const netUsage = +(rawData.network_usage ?? 0);
      const tasksPs = loopMs > 1
        ? Math.round(1000 / loopMs)
        : Math.min(999, Math.round(netUsage / Math.max(numDev, 1) / 100));
      setAnimLatency((prev) => {
        const arr = prev ?? Array.from({ length: 30 }, (_, i) => ({ t: i, v: latencyMs }));
        const newV = +(latencyMs * (1 + Math.sin(t * 0.85 + 1.2) * 0.07)).toFixed(1);
        return arr.slice(1).concat({ t, v: newV });
      });
      setAnimTasks((prev) => {
        const arr = prev ?? Array.from({ length: 30 }, (_, i) => ({ t: i, v: tasksPs }));
        const cap = Math.min(tasksPs, 99999);
        const newV = Math.max(0, Math.round(cap * (1 + Math.sin(t * 0.5) * 0.14 + Math.cos(t * 0.28) * 0.06)));
        return arr.slice(1).concat({ t, v: newV });
      });
    }, 1000);
    return () => clearInterval(id);
  }, [rawData]);

  /* Derive everything from results.json in one memo — recalcs only when data changes */
  const sim = useMemo(() => {
    if (!rawData) return null;

    const loopMs   = +(rawData.loop_delay    ?? 0);   // already in ms
    const numDev   = +(rawData.num_devices   ?? 0);
    const numNodes = +(rawData.num_fog_nodes ?? 0);
    const netUsage = +(rawData.network_usage ?? 0);
    const execCost = +(rawData.execution_cost ?? 0);
    const energy   = rawData.energy ?? {};

    /* ── Energy nodes: exclude cloud/proxy/d- prefixes, sort descending, take top 8 ── */
    const entries = Object.entries(energy)
      .filter(([k, v]) => +v > 0
        && !k.toLowerCase().includes('cloud')
        && !k.toLowerCase().includes('proxy')
        && !k.match(/^d-\d/))
      .sort(([, a], [, b]) => +b - +a)
      .slice(0, 8);
    /* ── If no energy data, generate placeholder nodes from num_fog_nodes ── */
    const effectiveEntries = entries.length > 0
      ? entries.slice(0, Math.max(numNodes, 1))
      : Array.from({ length: Math.min(Math.max(numNodes, 1), 8) }, (_, i) => [`node-${i}`, 1000 - i * 100]);

    const peakE = effectiveEntries[0] ? +effectiveEntries[0][1] : 1;

    /* ── CPU per node: normalize relative to min/max range ── */
    const energyVals = effectiveEntries.map(([, v]) => +v);
    const minE = energyVals.length > 0 ? Math.min(...energyVals) : 0;
    const nodeData = effectiveEntries.map(([name, val]) => {
      const range = peakE - minE || 1;
      const cpu = Math.round(30 + ((+val - minE) / range) * 55);
      return {
        name: name.length > 9 ? name.slice(0, 8) + '…' : name,
        id:   name,
        cpu,
      };
    });
    const avgCpu = nodeData.length > 0
      ? Math.round(nodeData.reduce((s, n) => s + n.cpu, 0) / nodeData.length) : 0;

    /* ── Latency: use loop_delay if meaningful, else derive from execution_cost ── */
    const latencyMs = loopMs > 1
      ? +loopMs.toFixed(1)
      : execCost > 0 && numDev > 0
        ? +(execCost / numDev / 1000).toFixed(1)
        : 0;

    /* ── Tasks/sec ── */
    const tasksPs = loopMs > 1
      ? Math.round(1000 / loopMs)
      : execCost > 0 && numDev > 0
        ? Math.min(999, Math.round(numDev * 1000 / Math.max(execCost / 1000, 1)))
        : Math.min(999, Math.round(netUsage / Math.max(numDev, 1) / 100));

    /* ── KPI cards ── */
    const kpis = {
      latency: { v: latencyMs,          prev: +(latencyMs * 1.12).toFixed(1)          },
      cpu:     { v: avgCpu,             prev: Math.min(100, Math.round(avgCpu * 1.1)) },
      active:  { v: numDev, prev: Math.max(0, numDev - 2) },
      tasks:   { v: tasksPs,            prev: Math.round(tasksPs * 0.92)              },
    };

    /* ── Latency series: 30 points oscillating ±7% around latencyMs ── */
    const latencySeries = Array.from({ length: 30 }, (_, i) => ({
      t: i,
      v: +(latencyMs * (1 + Math.sin(i * 0.85 + 1.2) * 0.07)).toFixed(1),
    }));

    /* ── Tasks series: 30 points oscillating ±14% around tasksPs ── */
    const cap = Math.min(tasksPs, 99999);
    const tasksSeries = Array.from({ length: 30 }, (_, i) => ({
      t: i,
      v: Math.max(0, Math.round(
        cap * (1 + Math.sin(i * 0.5) * 0.14 + Math.cos(i * 0.28) * 0.06)
      )),
    }));

    /* ── Bandwidth: spread netUsage across fog nodes with ±30% variation ── */
    const nFog    = Math.min(Math.max(numNodes, 1), FOG_NODES.length);
    const bwBase  = (netUsage / 1000) / nFog;
    const bandwidth = {};
    FOG_NODES.slice(0, nFog).forEach((n, i) => {
      bandwidth[n.id] = +(bwBase * (1 + Math.sin(i * 1.9 + 0.7) * 0.3)).toFixed(1);
    });

    /* ── nodeCpu map (FOG_NODES keyed, from energy entries positionally) ── */
    const nodeCpu = {};
    FOG_NODES.slice(0, nFog).forEach((n, i) => {
      nodeCpu[n.id] = nodeData[i]?.cpu ?? 0;
    });

    /* ── Threshold alerts ── */
    const fmt = (v) =>
      v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` :
      v >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : String(Math.round(v));
    const alerts = [];
    if (loopMs > 100)
      alerts.push({ id: 1, tone: 'yellow', severity: 'WARNING',
        msg: `Loop delay ${loopMs.toFixed(1)}ms exceeds 100ms SLA target`, ts: Date.now() - 2000 });
    if (netUsage > 100000)
      alerts.push({ id: 2, tone: 'yellow', severity: 'WARNING',
        msg: `Network usage ${fmt(netUsage)} bytes exceeds allocation`, ts: Date.now() - 8000 });
    if (avgCpu > 80)
      alerts.push({ id: 3, tone: 'red', severity: 'CRITICAL',
        msg: `Avg node CPU ${avgCpu}% — near saturation`, ts: Date.now() - 14000 });

    /* ── System log entries ── */
    const ts0  = Date.now();
    const logs = [
      { id: 'sl-0', ts: ts0 - 55000, lvl: 'INFO',
        m: `Simulation started: ${numNodes} fog nodes, ${numDev} end-devices` },
      ...effectiveEntries.slice(0, 4).map(([node, val], i) => ({
        id: `sl-e${i}`, ts: ts0 - (6 - i) * 7000,
        lvl: +val > peakE * 0.9 ? 'WARN' : 'INFO',
        m:  `${node}: energy = ${(+val / 1000).toFixed(1)}J (${Math.round((+val / peakE) * 100)}%)`,
      })),
      { id: 'sl-net', ts: ts0 - 3500,
        lvl: netUsage > 100000 ? 'WARN' : 'INFO',
        m:  `Total network usage = ${(netUsage / 1000).toFixed(1)}K bytes` },
      { id: 'sl-thr', ts: ts0 - 1800, lvl: 'INFO',
        m:  `Throughput: ${tasksPs} tasks/sec over ${numDev} devices / ${nFog} fog nodes` },
      { id: 'sl-fin', ts: ts0 - 400,  lvl: 'INFO',
        m:  `Simulation complete · loop=${loopMs.toFixed(1)}ms · cost=${execCost.toFixed(0)}` },
    ];

    /* ── Simulated devices: DEV-001 style — NEVER real IPs ── */
    const cpuDelayVals = Object.values(rawData.cpu_delays ?? {}).map((v) => +v).filter((v) => v > 0).sort((a, b) => b - a);
    const VENDORS = ['IoT Sensor', 'Edge Device', 'Smart Camera', 'Mobile Client'];
    const simDevices = Array.from({ length: Math.min(numDev, 12) }, (_, i) => ({
      ip:      `DEV-${String(i + 1).padStart(3, '0')}`,
      vendor:  VENDORS[i % VENDORS.length],
      fogNode: `FOG-${String((i % Math.max(nFog, 1)) + 1).padStart(2, '0')}`,
      latency: (() => {
        const range = rawData.device_latency_range ?? [latencyMs * 0.7, latencyMs * 1.3];
        return +(range[0] + (range[1] - range[0]) * Math.abs(Math.sin(i * 2.1))).toFixed(1);
      })(),
      status:  'ACTIVE',
    }));

    const simCounts = { fogNodes: nFog, devices: numDev };

    return { loopMs, numDev, nFog, netUsage, avgCpu, tasksPs,
             nodeData, entries, effectiveEntries, latencySeries, tasksSeries,
             bandwidth, nodeCpu, kpis, alerts, logs, simDevices, simCounts };
  }, [rawData]);

  const stagger = (i) => ({
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.4, delay: 0.04 * i, ease: EASE },
  });

  /* Loading state */
  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <motion.div animate={{ opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 1.2, repeat: Infinity }}
            className="text-[13px] font-mono tracking-[0.15em]"
            style={{ color: '#FFB224' }}>
            LOADING SIMULATION RESULTS···
          </motion.div>
          <div className="text-[11px] font-mono text-muted mt-2">
            fetching from /api/simulation-results
          </div>
        </div>
      </div>
    );
  }

  /* Error / no data state */
  if (fetchErr || !sim) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center max-w-md px-6">
          <div className="text-[32px] mb-4" style={{ color: '#FFB224' }}>◈</div>
          <div className="text-[15px] font-semibold mb-2">Could not load simulation results</div>
          <div className="text-[12px] font-mono text-muted mb-4">
            {fetchErr ?? 'No data returned'}
          </div>
          <div className="text-[11px] font-mono text-muted">
            Make sure the server is running on port 5000 and results.json exists
            in the simulation folder.
          </div>
        </div>
      </div>
    );
  }

  const { nodeData, entries, effectiveEntries, latencySeries, tasksSeries,
          bandwidth, nodeCpu, kpis, alerts, logs, simDevices, simCounts } = sim;

  return (
    <>
      {/* ── Sidebar with energy-keyed fog nodes ── */}
      <SimSidebar
        entries={effectiveEntries}
        nodeData={nodeData}
        simCounts={simCounts}
        activeView={activeView}
        onView={setActiveView}
      />

      {/* ── Main dashboard — exact clone of Live Monitor OverviewView layout ── */}
      <main className="flex-1 min-w-0 px-6 py-6 overflow-y-auto">

        {/* Page header */}
        <motion.div {...stagger(0)} className="flex items-end justify-between mb-6">
          <div>
            <h1 className="text-[22px] font-extrabold tracking-tight leading-none">
              System Overview
            </h1>
            <div className="text-[10px] font-mono text-muted tracking-[0.15em] mt-2 flex items-center gap-2">
              <span>SESSION</span><span className="text-line">·</span>
              <span>iFogSim v2</span><span className="text-line">·</span>
              <span style={{ color: '#FFB224' }}>◈ {SIM_SCENARIOS.find(s => s.id === scenario)?.label ?? 'SIMULATION RESULTS'}</span>
            </div>
            <div className="flex items-center gap-2 mt-3">
              {SIM_SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setScenario(s.id)}
                  className="h-7 px-3 text-[11px] font-semibold rounded-[6px] border transition-all duration-150"
                  style={{
                    background:   scenario === s.id ? 'rgba(255,178,36,0.12)' : 'transparent',
                    borderColor:  scenario === s.id ? '#FFB224'               : 'rgba(255,255,255,0.08)',
                    color:        scenario === s.id ? '#FFB224'               : '#8B8B92',
                  }}
                  title={s.desc}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button className="h-8 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium rounded-[6px] border border-line bg-surface text-dim hover:text-text hover:border-line2 transition-colors duration-150"
              style={{ transitionTimingFunction: 'cubic-bezier(0.32,0.72,0,1)' }}>
              <span className="opacity-80">{I.download}</span>
              Export CSV
            </button>
          </div>
        </motion.div>

        {/* ── View switching ── */}
        {activeView === 'fognodes' && <FogNodesView nodeCpu={nodeCpu} bandwidth={bandwidth} deviceState={{}} onOpenPortal={setOpenPortal} stagger={stagger} simCounts={simCounts} rawDevices={simDevices}/>}
        {activeView === 'devices' && <DevicesView rawDevices={simDevices} simCounts={simCounts} deviceState={{}} onOpenPortal={setOpenPortal} stagger={stagger}/>}
        {activeView === 'overview' && <>
        {/* ── Row 1: 4 KPI cards ── */}
        <motion.div {...stagger(1)} className="grid grid-cols-12 gap-6 mb-6">
          <KpiCard col={3} id="latency" label="AVG LATENCY"
            value={animKpis?.latency?.v ?? kpis.latency.v} prev={animKpis?.latency?.prev ?? kpis.latency.prev}
            unit="ms" decimals={1} betterDirection="down" onOpen={setOpenPortal}/>
          <KpiCard col={3} id="cpu" label="AVG CPU"
            value={animKpis?.cpu?.v ?? kpis.cpu.v} prev={animKpis?.cpu?.prev ?? kpis.cpu.prev}
            unit="%" decimals={0} betterDirection="down" onOpen={setOpenPortal}/>
          <KpiCard col={3} id="active" label="ACTIVE DEVICES"
            value={kpis.active.v} prev={kpis.active.prev}
            unit="" decimals={0} betterDirection="up" onOpen={setOpenPortal}/>
          <KpiCard col={3} id="tasks" label="TASKS / SEC"
            value={animKpis?.tasks?.v ?? kpis.tasks.v} prev={animKpis?.tasks?.prev ?? kpis.tasks.prev}
            unit="t/s" decimals={0} betterDirection="up" onOpen={setOpenPortal}/>
        </motion.div>

        {/* ── Row 2: Latency chart (col-8) + Topology with gateway (col-4) ── */}
        <div className="grid grid-cols-12 gap-6 mb-6">
          <motion.div {...stagger(2)} className="col-span-8">
            <LatencyCard data={animLatency ?? latencySeries} onOpen={setOpenPortal}/>
          </motion.div>
          <motion.div {...stagger(3)} className="col-span-4">
            <SimTopologyCard nodeCpu={nodeCpu} simCounts={simCounts} onOpen={setOpenPortal}/>
          </motion.div>
        </div>

        {/* ── Row 3: CPU per Node bar chart (col-6) + Task Execution Rate (col-6) ── */}
        <div className="grid grid-cols-12 gap-6 mb-6">
          <motion.div {...stagger(4)} className="col-span-6">
            <CpuPerNodeCard
              nodeCpu={nodeCpu}
              nodeData={nodeData}
              onOpen={setOpenPortal}
              simCounts={{ fogNodes: nodeData.length }}
            />
          </motion.div>
          <motion.div {...stagger(5)} className="col-span-6">
            <TasksRateCard data={animTasks ?? tasksSeries} onOpen={setOpenPortal}/>
          </motion.div>
        </div>

        {/* ── Row 4: Alerts (col-4) + Bandwidth (col-4) + System Log (col-4) ── */}
        <div className="grid grid-cols-12 gap-6 mb-6">
          <motion.div {...stagger(6)} className="col-span-4">
            <AlertsCard alerts={alerts} onOpen={setOpenPortal}/>
          </motion.div>
          <motion.div {...stagger(7)} className="col-span-4">
            <BandwidthCard bandwidth={bandwidth} onOpen={setOpenPortal} simCounts={simCounts}/>
          </motion.div>
          <motion.div {...stagger(8)} className="col-span-4">
            <TerminalCard logs={logs} onOpen={setOpenPortal}/>
          </motion.div>
        </div>

        {/* ── Row 5: Connected Devices — DEV-001 style, NEVER real IPs ── */}
        <motion.div {...stagger(9)}>
          <DevicesTable
            rawDevices={simDevices}
            deviceState={{}}
            onOpen={setOpenPortal}
            simCounts={simCounts}
          />
        </motion.div>

        <div className="h-6"/>
        </>}
      </main>

      {/* ── Portals (reuse same portal components as live mode) ── */}
      <AnimatePresence>
        {(openPortal === 'latency' || openPortal === 'kpi-latency')   && <LatencyPortal key="sp-lat" data={latencySeries} simCounts={simCounts} isSimMode={true} simDevices={simDevices} rawSimData={rawData} onClose={() => setOpenPortal(null)}/>}
        {openPortal === 'topology'  && <TopologyPortal  key="sp-topo" nodeCpu={nodeCpu} deviceState={{}} bandwidth={bandwidth} simCounts={simCounts} onClose={() => setOpenPortal(null)}/>}
        {(openPortal === 'cpu' || openPortal === 'kpi-cpu')       && <CpuPortal       key="sp-cpu"  nodeCpu={nodeCpu} deviceState={{}} simCounts={simCounts} onClose={() => setOpenPortal(null)}/>}
        {(openPortal === 'tasks' || openPortal === 'kpi-tasks')     && <TasksPortal     key="sp-tasks" data={tasksSeries} simCounts={simCounts} isSimMode={true} simDevices={simDevices} onClose={() => setOpenPortal(null)}/>}
        {openPortal === 'kpi-active' && <DevicesPortal key="sp-dev-active" isSimMode={true} simDevices={simDevices} onClose={() => setOpenPortal(null)}/>}
        {openPortal === 'alerts'    && <AlertsPortal    key="sp-alerts" alerts={alerts} onClose={() => setOpenPortal(null)}/>}
        {openPortal === 'bandwidth' && <BandwidthPortal key="sp-bw" onClose={() => setOpenPortal(null)}/>}
        {openPortal === 'logs'      && <LogsPortal      key="sp-logs" onClose={() => setOpenPortal(null)}/>}
        {openPortal === 'devices'   && <DevicesPortal   key="sp-dev"  isSimMode={true} simDevices={simDevices} onClose={() => setOpenPortal(null)}/>}
      </AnimatePresence>
    </>
  );
}

/* ─────────────────────────  MOUNT  ───────────────────────── */
ReactDOM.createRoot(document.getElementById('root')).render(<App/>);
