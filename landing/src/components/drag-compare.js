"use client"

import { useState } from "react"
import Image from "next/image"

export function DragCompare() {
  const [position, setPosition] = useState(62)

  return (
    <section className="band drag">
      <div className="in">
        <h2>Drag the tree away</h2>
        <div className="dg" style={{ "--x": `${position}%` }}>
          <Image src="/images/s5.webp" alt="The same yard with the tree gone" fill sizes="(max-width: 1440px) 100vw, 1440px" />
          <Image className="t" src="/images/s1.webp" alt="A brick house hidden behind a very large tree" fill sizes="(max-width: 1440px) 100vw, 1440px" />
          <input type="range" min="0" max="100" value={position} onChange={(event) => setPosition(event.target.value)} aria-label="Slide to remove the tree" />
          <i />
          <span className="note">Illustration</span>
        </div>
      </div>
    </section>
  )
}
