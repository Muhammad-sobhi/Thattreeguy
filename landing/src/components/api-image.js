import Image from "next/image"

// Next.js refuses to resize images from this computer, so a local API is shown as it is.
const isLocal = (src) => /^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(src)

/** An image that may come from the dashboard: resized for the visitor's screen when possible. */
export function ApiImage({ src, alt, ...props }) {
  return <Image src={src} alt={alt} unoptimized={isLocal(src)} {...props} />
}
