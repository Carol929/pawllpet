'use client'

import Link from 'next/link'

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="container closing">
      <h1>Something went wrong</h1>
      <p>We hit an unexpected error. Please try again.</p>
      <div className="closing-actions">
        <button type="button" className="btn-primary" onClick={reset}>Try again</button>
        <Link href="/" className="btn-secondary">Back to home</Link>
      </div>
    </main>
  )
}
