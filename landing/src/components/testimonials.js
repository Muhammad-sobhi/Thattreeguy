/** Stories approved in the dashboard. The section stays away until there is one. */
export function Testimonials({ stories }) {
  if (!stories.length) return null

  return (
    <section className="band ts" id="reviews">
      <div className="in">
        <p className="eb">Reviews</p>
        <h2>What Our Customers Say</h2>
        <div className="row">
          {stories.map(({ id, content, rating, name }) => (
            <figure className="c" key={id}>
              <p className="stars" role="img" aria-label={`${rating} out of 5 stars`}>{"★".repeat(rating)}{"☆".repeat(Math.max(0, 5 - rating))}</p>
              <blockquote>{content}</blockquote>
              <figcaption>{name}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}
