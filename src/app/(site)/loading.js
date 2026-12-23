export default function Loading() {
  return (
    <div className="grid min-h-dvh place-items-center" role="status">
      <span className="size-10 animate-spin rounded-full border-3 border-line border-t-ember" aria-hidden />
      <span className="sr-only">Loading</span>
    </div>
  );
}
