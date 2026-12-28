'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useLocale } from '@/lib/i18n'
import { useAuth } from '@/lib/auth-context'
import { useProducts } from '@/lib/use-products'
import { ProductGrid } from '@/components/ProductGrid'
import { ProductGridSkeleton } from '@/components/ProductGridSkeleton'
import { useCart } from '@/lib/cart-context'
import { ArrowLeft, Check, RotateCcw, Gift } from 'lucide-react'

type Option = { value: string; en: string; zh: string; image?: string; imageCat?: string; position?: string }

const steps: { key: string; en: string; zh: string; options: Option[] }[] = [
  {
    key: 'type',
    en: 'What kind of pet do you have?',
    zh: '你养的是什么宠物？',
    options: [
      { value: 'Dog', en: 'A dog', zh: '狗狗', image: '/lifestyle/velvet-collar.jpg', position: '50% 20%' },
      { value: 'Cat', en: 'A cat', zh: '猫咪', image: '/lifestyle/calming-bed.jpg', position: '60% 35%' },
    ],
  },
  {
    key: 'age',
    en: 'How old is your pet?',
    zh: '你的宠物多大了？',
    options: [
      { value: 'Puppy/Kitten', en: 'Puppy or kitten', zh: '幼年' },
      { value: 'Young', en: 'Young, 1 to 3 years', zh: '青年，1 到 3 岁' },
      { value: 'Adult', en: 'Adult, 3 to 7 years', zh: '成年，3 到 7 岁' },
      { value: 'Senior', en: 'Senior, over 7 years', zh: '老年，7 岁以上' },
    ],
  },
  {
    key: 'weight',
    en: 'What size is your pet?',
    zh: '你的宠物体型如何？',
    options: [
      { value: 'Small', en: 'Small, under 22 lb', zh: '小型，10 公斤以下' },
      { value: 'Medium', en: 'Medium, 22 to 55 lb', zh: '中型，10 到 25 公斤' },
      { value: 'Large', en: 'Large, over 55 lb', zh: '大型，25 公斤以上' },
    ],
  },
  {
    key: 'need',
    en: 'What are you looking for?',
    zh: '你在找什么类型的产品？',
    options: [
      // Values are category slugs passed to /api/products. Only list needs we
      // actually stock: the old "leashes" and "bowls" options matched nothing.
      { value: 'toys', en: 'Toys', zh: '玩具', image: '/lifestyle/rope-ball.jpg', imageCat: '/lifestyle/jingle-fish.jpg' },
      { value: 'beds', en: 'Beds & caves', zh: '宠物床和宠物窝', image: '/lifestyle/bed-spaniel.jpg', imageCat: '/lifestyle/felt-cave.jpg' },
      { value: 'accessories', en: 'Collars, leashes & walk gear', zh: '项圈、牵引绳和外出用品', image: '/lifestyle/slip-lead.jpg' },
      { value: 'all', en: 'A bit of everything', zh: '都看看', image: '/lifestyle/wool-balls.jpg' },
    ],
  },
]

export default function PetQuizPage() {
  const { locale } = useLocale()
  const { user } = useAuth()
  const { addItem, setDrawerOpen } = useCart()
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [done, setDone] = useState(false)
  const [saved, setSaved] = useState(false)
  const [petName, setPetName] = useState('')
  const [giftAdded, setGiftAdded] = useState(false)
  const [giftName, setGiftName] = useState('')

  const params: Record<string, string> = { limit: '8' }
  if (answers.type) params.petType = answers.type
  if (answers.need && answers.need !== 'all') params.category = answers.need
  const { products, loading } = useProducts(params, undefined, done)

  function selectOption(value: string) {
    const newAnswers = { ...answers, [steps[step].key]: value }
    setAnswers(newAnswers)
    if (step < steps.length - 1) {
      setStep(step + 1)
    } else {
      setDone(true)
      // Add free gift if not already claimed
      if (!localStorage.getItem('quiz-gift-claimed')) {
        fetch('/api/products?search=quiz-gift&limit=1')
          .then(r => r.json())
          .then(data => {
            const gift = (data.products || [])[0]
            if (gift) {
              addItem(gift.id)
              setDrawerOpen(false) // the results mention the gift; don't cover them
              setGiftAdded(true)
              setGiftName(gift.name)
              localStorage.setItem('quiz-gift-claimed', 'true')
              // Send gift email (silent, don't block UI)
              fetch('/api/quiz-gift-email', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ giftName: gift.name }),
              }).catch(() => {})
            }
          })
          .catch(() => {})
      }
    }
  }

  async function savePet() {
    if (!petName.trim()) return
    setSaved(true)
    try {
      await fetch('/api/pets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: petName.trim(), type: answers.type, age: answers.age, weight: answers.weight }),
      })
    } catch {}
  }

  function restart() {
    setStep(0); setAnswers({}); setDone(false); setSaved(false); setPetName('')
  }

  const zh = locale === 'zh'
  const current = steps[step]
  const withPhotos = current.options.every(o => o.image)
  const isCat = answers.type === 'Cat'
  // That category is dog gear; a cat owner would get a page of waste bags.
  const options = current.key === 'need' && isCat ? current.options.filter(o => o.value !== 'accessories') : current.options

  return (
    <main className="container quiz">
      {!done ? (
        <div className="quiz-step" key={step}>
          <div className="quiz-top">
            <h1 className="quiz-name">{zh ? '宠物问卷' : 'Pet Quiz'}</h1>
            <span>{zh ? `第 ${step + 1} 题，共 ${steps.length} 题` : `Question ${step + 1} of ${steps.length}`}</span>
          </div>
          <div className="quiz-progress" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={step + 1} aria-label={zh ? '进度' : 'Progress'}>
            <div className="quiz-progress-bar" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
          </div>
          <h2 className="quiz-question">{zh ? current.zh : current.en}</h2>
          <div className={withPhotos ? `quiz-photos quiz-photos--${options.length}` : 'quiz-options'}>
            {options.map(opt => (
              <button key={opt.value} type="button" className={withPhotos ? 'quiz-photo' : 'quiz-option'} aria-pressed={answers[current.key] === opt.value} onClick={() => selectOption(opt.value)}>
                {withPhotos && (
                  <span className="quiz-photo-img">
                    <Image src={(isCat && current.key === 'need' && opt.imageCat) || (opt.image as string)} alt="" fill sizes="(max-width: 700px) 50vw, 420px" style={{ objectPosition: opt.position }} />
                  </span>
                )}
                <span>{zh ? opt.zh : opt.en}</span>
              </button>
            ))}
          </div>
          {step > 0 && (
            <button type="button" className="quiz-back" onClick={() => setStep(step - 1)}><ArrowLeft size={16} aria-hidden="true" /> {zh ? '上一题' : 'Back'}</button>
          )}
        </div>
      ) : (
        <div className="quiz-results">
          <div className="quiz-results-head">
            <h1 className="page-title">{isCat ? (zh ? '为猫咪挑的' : 'Picked for your cat') : (zh ? '为狗狗挑的' : 'Picked for your dog')}</h1>
            <button type="button" className="quiz-back" onClick={restart}><RotateCcw size={16} aria-hidden="true" /> {zh ? '重新开始' : 'Start again'}</button>
          </div>

          {giftAdded && (
            <div className="notice">
              <Gift size={20} strokeWidth={1.6} aria-hidden="true" />
              <p><b>{zh ? '你获得了一份免费赠品。' : 'You’ve got a free gift.'}</b> {giftName} {zh ? '已加入你的购物袋（消费满 $10 即可使用）' : 'is in your bag (spend $10 or more to redeem it).'}</p>
            </div>
          )}

          {user && !saved && (
            <div className="quiz-save-pet">
              <label htmlFor="quiz-pet-name">{zh ? '保存宠物档案，方便以后推荐' : 'Save your pet’s profile for next time'}</label>
              <div className="quiz-save-row">
                <input id="quiz-pet-name" placeholder={zh ? '宠物的名字' : 'Your pet’s name'} value={petName} onChange={e => setPetName(e.target.value)} />
                <button type="button" className="btn-secondary" onClick={savePet} disabled={!petName.trim()}>{zh ? '保存' : 'Save'}</button>
              </div>
            </div>
          )}
          {saved && <p className="quiz-saved"><Check size={18} aria-hidden="true" /> {zh ? `${petName} 已保存` : `${petName} is saved to your profile`}</p>}

          {loading ? <ProductGridSkeleton count={4} /> : <ProductGrid items={products} />}
        </div>
      )}
    </main>
  )
}
