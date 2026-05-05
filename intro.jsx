/* FogWatch — Intro Sequence */


/* ─────────────────────────  INTRO SEQUENCE  ───────────────────────── */
function IntroSequence({ onComplete }) {
  const [beat, setBeat] = useState(0);          // 0 → 4
  const [statusLines, setStatusLines] = useState(0); // 0..4 visible status lines
  const [dots, setDots] = useState(1);          // 1..3 dots in "INITIALIZING..."

  // Read latest onComplete via ref so we can run choreography ONCE on mount
  // without restarting timers when the parent re-renders.
  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);

  // Choreography timeline — runs once on mount.
  useEffect(() => {
    const t1 = setTimeout(() => setBeat(1), 0);     // mark draws
    const t2 = setTimeout(() => setBeat(2), 500);   // wordmark
    const t3 = setTimeout(() => setBeat(3), 1300);  // tagline + line + initializing
    const t4 = setTimeout(() => setBeat(4), 2400);  // status checks begin
    const exit = setTimeout(() => onCompleteRef.current && onCompleteRef.current(), 3200);
    return () => [t1, t2, t3, t4, exit].forEach(clearTimeout);
  }, []);

  // Initializing dots animation during beat 3
  useEffect(() => {
    if (beat !== 3) return;
    const i = setInterval(() => setDots((d) => (d % 3) + 1), 280);
    return () => clearInterval(i);
  }, [beat]);

  // Status lines print one at a time during beat 4 (80ms apart)
  useEffect(() => {
    if (beat !== 4) return;
    let n = 0;
    const i = setInterval(() => {
      n += 1;
      setStatusLines(n);
      if (n >= 4) clearInterval(i);
    }, 80);
    return () => clearInterval(i);
  }, [beat]);

  const statusChecks = [
    'Fog nodes online (5/5)',
    'Devices registered (12/12)',
    'WebSocket channel established',
    'Telemetry stream active',
  ];

  return (
    <motion.div
      key="intro"
      initial={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.5, ease: EASE }}
      className="fixed inset-0 z-[100] overflow-hidden"
      style={{ background: '#0A0A0B' }}
    >
      {/* Grid pattern overlay (very faint) */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          opacity: 0.5,
          backgroundImage:
            'linear-gradient(to right, #1F1F23 1px, transparent 1px), linear-gradient(to bottom, #1F1F23 1px, transparent 1px)',
          backgroundSize: '32px 32px',
          maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)',
          mixBlendMode: 'normal',
          filter: 'opacity(0.04)',
        }}
      />

      {/* Radial green glow behind mark */}
      <motion.div
        animate={{ scale: [1, 1.05, 1] }}
        transition={{ duration: 2, ease: EASE, repeat: Infinity }}
        className="absolute left-1/2 top-1/2 pointer-events-none"
        style={{
          width: 600, height: 600,
          transform: 'translate(-50%, -50%)',
          background:
            'radial-gradient(circle at center, rgba(0,220,130,0.06) 0%, rgba(0,220,130,0) 70%)',
        }}
      />

      {/* Scan line during BEAT 3 */}
      {beat === 3 && (
        <motion.div
          initial={{ x: '-10%', opacity: 0 }}
          animate={{ x: '110vw', opacity: [0, 0.2, 0.2, 0] }}
          transition={{ duration: 1.2, ease: 'linear', times: [0, 0.1, 0.9, 1] }}
          className="absolute top-0 bottom-0 pointer-events-none"
          style={{ width: 1, background: '#00DC82' }}
        />
      )}

      {/* Skip button */}
      <button
        onClick={onComplete}
        className="absolute top-5 right-5 text-[10px] font-mono tracking-[0.15em] uppercase text-muted hover:text-text transition-colors duration-150 px-2 py-1"
        style={{ transitionTimingFunction: 'cubic-bezier(0.32,0.72,0,1)' }}
      >
        SKIP →
      </button>

      {/* Center stack */}
      <div className="relative h-full w-full flex flex-col items-center justify-center">
        {/* BEAT 1 — Hex mark */}
        <motion.div
          initial={{ scale: 0.96 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.6, ease: EASE }}
          style={{ width: 80, height: 80 }}
        >
          <svg width="80" height="80" viewBox="0 0 24 24" fill="none">
            <motion.path
              d="M12 2L21 7v10l-9 5-9-5V7l9-5z"
              stroke="#00DC82"
              strokeWidth="1.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              initial={{ pathLength: 0, fillOpacity: 0, fill: '#00DC82' }}
              animate={{ pathLength: 1, fillOpacity: beat >= 1 ? 0.08 : 0 }}
              transition={{
                pathLength: { duration: 0.6, ease: EASE },
                fillOpacity: { duration: 0.4, delay: 0.55, ease: EASE },
              }}
            />
            {/* "FW" inside mark — fade in after stroke */}
            <motion.g
              initial={{ opacity: 0 }}
              animate={{ opacity: beat >= 1 ? 1 : 0 }}
              transition={{ duration: 0.3, delay: 0.55, ease: EASE }}
            >
              <text x="12" y="14" textAnchor="middle" fontSize="6.5"
                    fontFamily="Geist Mono" fontWeight="800" fill="#00DC82" letterSpacing="0.3">
                FW
              </text>
            </motion.g>
          </svg>
        </motion.div>

        {/* BEAT 2 — Wordmark */}
        <div className="mt-6 flex items-center" style={{ height: 64 }}>
          {beat >= 2 && (
            <h1
              className="font-sans"
              style={{ fontSize: 56, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1 }}
            >
              {'FogWatch'.split('').map((ch, i) => {
                const isWatch = i >= 3; // "Watch" is letters 3..7
                return (
                  <motion.span
                    key={i}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{
                      opacity: 1, y: 0,
                      color: isWatch && beat >= 3 ? '#00DC82' : '#EDEDEF',
                    }}
                    transition={{
                      opacity: { duration: 0.4, delay: i * 0.04, ease: EASE },
                      y:       { duration: 0.4, delay: i * 0.04, ease: EASE },
                      color:   { duration: 0.2, delay: 1.1, ease: EASE },
                    }}
                    style={{ display: 'inline-block', color: '#EDEDEF' }}
                  >
                    {ch}
                  </motion.span>
                );
              })}
            </h1>
          )}
        </div>

        {/* BEAT 3 — Tagline + line + status row */}
        <div className="mt-4 flex flex-col items-center" style={{ minHeight: 80 }}>
          {beat >= 3 && (
            <>
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: EASE }}
                className="font-mono text-dim uppercase"
                style={{ fontSize: 11, letterSpacing: '0.2em' }}
              >
                FOG-BASED REAL-TIME IoT MONITORING
              </motion.div>

              <motion.div
                initial={{ width: 0 }}
                animate={{ width: 80 }}
                transition={{ duration: 0.5, delay: 0.06, ease: EASE }}
                className="my-3"
                style={{ height: 1, background: '#00DC82' }}
              />

              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.12, ease: EASE }}
                className="font-mono text-muted uppercase"
                style={{ fontSize: 10, letterSpacing: '0.2em', minHeight: 14 }}
              >
                {beat < 4 ? (
                  <span>
                    INITIALIZING SIMULATION ENGINE
                    <span className="tnum text-accent ml-1">{'.'.repeat(dots)}</span>
                  </span>
                ) : (
                  <span className="opacity-0">.</span>
                )}
              </motion.div>
            </>
          )}
        </div>

        {/* BEAT 4 — Status checks (replaces "INITIALIZING") */}
        <div
          className="absolute"
          style={{
            top: 'calc(50% + 150px)',
            left: '50%',
            transform: 'translateX(-50%)',
            width: 320,
          }}
        >
          {beat >= 4 && (
            <div className="flex flex-col items-start gap-1">
              {statusChecks.slice(0, statusLines).map((line, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.12, ease: EASE }}
                  className="font-mono uppercase flex items-center gap-2"
                  style={{ fontSize: 10, letterSpacing: '0.05em' }}
                >
                  <span style={{ color: '#00DC82' }}>✓</span>
                  <span className="text-dim">{line}</span>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
