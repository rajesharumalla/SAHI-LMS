/** Saffron, white and green light behind every page. Styled and animated in index.css (.flag-backdrop). */
export function TricolourBackdrop() {
  return (
    <div className="flag-backdrop" aria-hidden="true">
      <div className="flag-sheet flag-sheet-saffron" />
      <div className="flag-sheet flag-sheet-green" />
    </div>
  );
}
