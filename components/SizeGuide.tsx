'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { Ruler, X } from 'lucide-react'
import type { SizeRow } from '@/lib/product-description'

const NECK_TIP = {
  en: 'Measure around your dog’s neck where the collar sits, with room for two fingers under the tape.',
  zh: '在项圈佩戴的位置量一圈脖围，软尺下留出两根手指的空间。',
}

/** Size chart in a dialog, opened from next to the size buttons. */
export function SizeGuide({ rows, note, zh }: { rows: SizeRow[]; note?: string; zh: boolean }) {
  if (rows.length === 0) return null
  const columns = [...new Set(rows.flatMap((r) => Object.keys(r.cells)))]
  const tip = note || (columns.includes('Neck') ? NECK_TIP[zh ? 'zh' : 'en'] : '')
  return (
    <Dialog.Root>
      <Dialog.Trigger className="size-guide-link"><Ruler size={16} strokeWidth={1.6} aria-hidden="true" /> {zh ? '尺码表' : 'Size guide'}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="modal" aria-describedby={undefined}>
          <div className="modal-head">
            <Dialog.Title className="modal-title">{zh ? '尺码表' : 'Size guide'}</Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label={zh ? '关闭' : 'Close'}><X size={20} strokeWidth={1.6} /></Dialog.Close>
          </div>
          {tip && <p className="size-tip">{tip}</p>}
          <div className="table-scroll">
            <table className="size-table">
              <thead><tr><th scope="col">{zh ? '尺码' : 'Size'}</th>{columns.map((c) => <th scope="col" key={c}>{c}</th>)}</tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.size}><th scope="row">{r.size}</th>{columns.map((c) => <td key={c}>{r.cells[c] ?? ''}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
