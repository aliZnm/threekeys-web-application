import { Fragment, type ReactNode } from 'react'

/** Replaces `{name}` tokens in a translated string with React nodes. */
export function RichText({ text, values }: { text: string; values: Record<string, ReactNode> }) {
  const parts = text.split(/(\{\w+\})/g)
  return (
    <>
      {parts.map((part, i) => {
        const m = part.match(/^\{(\w+)\}$/)
        return <Fragment key={i}>{m && m[1] in values ? values[m[1]] : part}</Fragment>
      })}
    </>
  )
}
