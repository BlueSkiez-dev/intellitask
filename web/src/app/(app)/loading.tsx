// Shown instantly while a signed-in page renders on the server (the sidebar stays in place).
// Design system: loading.skeleton, tonal blocks at the real layout's dimensions.
export default function Loading() {
  return (
    <main className="it-page" aria-busy="true" aria-label="Loading">
      <span className="it-skel" style={{ width: 260, height: 34, marginBottom: "var(--it-space-3)" }} />
      <span className="it-skel" style={{ width: 380, height: 14, marginBottom: "var(--it-space-8)" }} />
      {[0, 1].map((g) => (
        <div key={g} style={{ marginBottom: "var(--it-space-8)" }}>
          <span className="it-skel" style={{ width: 200, height: 22, marginBottom: "var(--it-space-4)" }} />
          {[0, 1, 2].map((r) => (
            <span key={r} className="it-skel it-skel--row" />
          ))}
        </div>
      ))}
    </main>
  );
}
