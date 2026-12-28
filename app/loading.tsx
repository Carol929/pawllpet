export default function Loading() {
  return (
    <div className="page-loading" role="status" aria-label="Loading">
      {/* eslint-disable-next-line @next/next/no-img-element -- a 44px SVG gains nothing from next/image */}
      <img src="/brand/pawll-emblem.svg" alt="" className="page-loading-paw" width={44} height={44} />
    </div>
  )
}
