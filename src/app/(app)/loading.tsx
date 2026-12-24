/** The shape of a list, so that the page doesn't jump when the records arrive. */
export default function Loading() {
  return (
    <div role="status" className="grid gap-3">
      <span className="sr-only">Loading</span>
      <div className="mb-4 h-8 w-64 rounded bg-track" />
      {[0, 1, 2, 3, 4].map((n) => <div key={n} className="h-16 rounded-xl bg-track" />)}
    </div>
  );
}
