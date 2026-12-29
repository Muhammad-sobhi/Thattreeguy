import { ApiImage } from "./api-image"

export function About({ about }) {
  return (
    <section className="band ab" id="about">
      <div className="roots" aria-hidden="true">ROOTS</div>
      <div className="in">
        <ApiImage src={about.image} alt="Muha from That Tree Guy in a white helmet and hi-vis jacket" width={960} height={1280} sizes="(max-width: 820px) 100vw, 50vw" />
        <div>
          <p className="eb">About us</p>
          <h2>{about.title}</h2>
          {about.paragraphs.map((text) => <p key={text} className="b">{text}</p>)}
          <div className="val">
            {about.values.map(({ title, text }) => <div key={title}><h3>{title}</h3><p>{text}</p></div>)}
          </div>
          <div className="why">
            <p className="pf">{about.extra.heading}</p>
            <ul>{about.extra.points.map((point) => <li key={point}>{point}</li>)}</ul>
          </div>
        </div>
      </div>
    </section>
  )
}
