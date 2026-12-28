export default function Loading() {
  return (
    <div className="page-loading" role="status" aria-label="Loading">
      {/* eslint-disable-next-line @next/next/no-img-element -- a 44px mark gains nothing from next/image */}
      <img src="/brand/pawll-emblem.png" alt="" className="page-loading-paw" width={48} height={40} />
    </div>
  )
}
