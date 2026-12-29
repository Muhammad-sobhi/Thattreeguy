const ITEMS = ["Hedge trimming", "Tree care", "Tree prune", "Tree planting", "Emergency service 24/7", "Stump grinding"]

/** The moving band under the film; the items are repeated so the loop has no gap. */
export function Strip() {
  return (
    <div className="strip" aria-hidden="true">
      <div>{[...ITEMS, ...ITEMS, ...ITEMS].map((item, index) => <span key={index}>{item}</span>)}</div>
    </div>
  )
}
