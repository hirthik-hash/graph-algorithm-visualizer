/**
 * Share-link panel (Day 17). No backend: the graph lives entirely in the URL
 * (see model/urlShare.ts). Opening a link is handled at startup
 * (startupGraph.ts), so it works without opening the Tools tab.
 */
import { useState } from 'react'
import { buildShareUrl } from '../model/urlShare'
import { useGraphStore } from './graphStore'

export default function ShareLinkPanel() {
  const graph = useGraphStore((s) => s.graph)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const copyLink = async () => {
    setError(null)
    try {
      const url = buildShareUrl(graph, window.location.href)
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not build or copy the share link.')
    }
  }

  return (
    <section className="panel share-link">
      <h2>Share this graph</h2>
      <p className="hint">Copies a link that opens with this exact graph already loaded — no account or server needed.</p>
      <button onClick={copyLink}>{copied ? 'Copied!' : 'Copy share link'}</button>
      {error && <p className="notice" role="alert">{error}</p>}
    </section>
  )
}
