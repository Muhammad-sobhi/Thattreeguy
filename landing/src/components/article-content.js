import { Fragment } from "react"
import Image from "next/image"
import { getImageUrl } from "@/lib/api"

// Shows the document written in the dashboard editor. Only the types below are rendered, as React
// elements, so article text can never inject HTML into the page.
// Keep in step with laravel/app/Services/Blog/BlogContent.php and dashboard ArticleEditor.jsx.

const MARKS = {
  bold: (children) => <strong className="font-semibold text-foreground">{children}</strong>,
  italic: (children) => <em>{children}</em>,
  underline: (children) => <u className="underline-offset-4">{children}</u>,
  strike: (children) => <s>{children}</s>,
  link: (children, { href }) => (
    <a
      href={href}
      className="text-primary underline underline-offset-4 decoration-primary/40 hover:decoration-primary transition-colors"
      {...(/^https?:/i.test(href) && { target: "_blank", rel: "noopener noreferrer" })}
    >
      {children}
    </a>
  ),
}

const NODES = {
  doc: (_, children) => children,
  // Empty paragraphs are only spacing in the editor; the layout has its own.
  paragraph: (node, children) => (node.content ? <p>{children}</p> : null),
  heading: ({ attrs }, children) =>
    attrs?.level === 3 ? (
      <h3 className="pt-4 font-serif text-2xl font-medium text-foreground">{children}</h3>
    ) : (
      <h2 className="pt-6 font-serif text-3xl font-medium tracking-tight text-foreground">{children}</h2>
    ),
  bulletList: (_, children) => <ul className="list-disc space-y-2 pl-6 marker:text-primary">{children}</ul>,
  orderedList: ({ attrs }, children) => (
    <ol start={attrs?.start} className="list-decimal space-y-2 pl-6 marker:text-primary">{children}</ol>
  ),
  listItem: (_, children) => <li className="space-y-2 pl-1">{children}</li>,
  blockquote: (_, children) => (
    <blockquote className="space-y-4 border-l-2 border-secondary pl-6 font-serif text-xl italic text-foreground">
      {children}
    </blockquote>
  ),
  horizontalRule: () => <hr className="my-10 border-border" />,
  hardBreak: () => <br />,
  image: ({ attrs }) => (
    <Image
      src={getImageUrl(attrs.src)}
      alt={attrs.alt || ""}
      width={1200}
      height={800}
      unoptimized
      className="my-10 h-auto w-full rounded-2xl"
    />
  ),
  text: ({ text, marks = [] }) =>
    marks.reduce((children, mark) => MARKS[mark.type]?.(children, mark.attrs) ?? children, text),
}

const render = (node, key) => (
  <Fragment key={key}>{NODES[node.type]?.(node, node.content?.map(render))}</Fragment>
)

export function ArticleContent({ content }) {
  return (
    <div className="space-y-6 break-words text-lg leading-relaxed text-muted-foreground">
      {content && render(content)}
    </div>
  )
}
