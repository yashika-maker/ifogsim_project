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
        const res = await fetch('http://localhost:5000');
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

        // Pick a random device to anchor this tick's device-state update
        const dev = DEVICES[Math.floor(Math.random() * DEVICES.length)];

        // loop_delay is ms-per-loop → invert to tasks/sec
        const tasksPerSec = raw.loop_delay > 0
          ? Math.round(1000 / raw.loop_delay)
          : 200;

        handleData({
          deviceId:    dev.id,
          latency:     raw.execution_time ?? 45,
          cpuUsage:    nodeCpuMap[dev.fogNode] ?? 50,
          fogNode:     dev.fogNode,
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
            /* ── iFogSim mode placeholder — full implementation added separately ── */
            <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center px-6">
              <div className="text-[40px] font-mono" style={{ color: '#FFB224' }}>◈</div>
              <div className="text-[22px] font-extrabold tracking-tight">iFogSim Results</div>
              <div className="text-[13px] font-mono text-muted max-w-sm">
                Run a simulation and load results.json to view the dashboard.
              </div>
              <button
                onClick={() => setMode('live')}
                className="mt-2 h-8 px-4 text-[12px] font-semibold rounded-[6px] border border-line bg-surface text-dim hover:text-text transition-colors"
              >
                ← Back to Live Monitor
              </button>
            </div>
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

/* ─────────────────────────  MOUNT  ───────────────────────── */
ReactDOM.createRoot(document.getElementById('root')).render(<App/>);
