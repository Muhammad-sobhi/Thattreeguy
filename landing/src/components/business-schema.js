"use client"

import { usePathname } from "next/navigation"
import { BUSINESS_SCHEMA } from "@/lib/schema"
import { JsonLd } from "./json-ld"

/** The business details for search engines, in the <head> of the home page only. */
export function BusinessSchema() {
  return usePathname() === "/" ? <JsonLd data={BUSINESS_SCHEMA} /> : null
}
