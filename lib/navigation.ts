/**
 * Main navigation: what the header, the mega menus and the mobile menu link to.
 *
 * Pure data (no React) so the same list drives every menu. Category links go to
 * the /collections landing pages, which are rules over the live catalogue, so
 * nothing here has to change when products do.
 */

export type NavLink = { href: string; en: string; zh: string }

export type MegaMenu = {
  key: string
  href: string
  en: string
  zh: string
  shop: NavLink[]
  discover: NavLink[]
  feature: NavLink & { image: string; altEn: string; altZh: string }
}

export const megaMenus: MegaMenu[] = [
  {
    key: 'dogs',
    href: '/shop?pet=dog',
    en: 'Dogs',
    zh: '狗狗',
    shop: [
      { href: '/shop?pet=dog', en: 'All Dog Products', zh: '全部狗狗商品' },
      { href: '/collections/dog-toys', en: 'Toys & Play', zh: '玩具' },
      { href: '/collections/dog-collars-leashes', en: 'Collars & Leashes', zh: '项圈和牵引绳' },
      { href: '/collections/walk-essentials', en: 'Walk Essentials', zh: '外出用品' },
      { href: '/collections/pet-beds', en: 'Beds & Comfort', zh: '宠物床和宠物窝' },
    ],
    discover: [
      { href: '/new-arrivals?pet=dog', en: 'New for Dogs', zh: '狗狗新品' },
      { href: '/best-sellers', en: 'Best Sellers', zh: '热销商品' },
      { href: '/collections/gifts-under-15', en: 'Gifts Under $15', zh: '$15 以下的礼物' },
      { href: '/pet-quiz', en: 'Take the Pet Quiz', zh: '宠物问卷' },
    ],
    feature: {
      href: '/collections/dog-collars-leashes',
      en: 'Patterned collars with matching leashes',
      zh: '印花项圈与配套牵引绳',
      image: '/lifestyle/dog-collar.jpg',
      altEn: 'White dog wearing a patterned collar',
      altZh: '戴着印花项圈的白色小狗',
    },
  },
  {
    key: 'cats',
    href: '/shop?pet=cat',
    en: 'Cats',
    zh: '猫猫',
    shop: [
      { href: '/shop?pet=cat', en: 'All Cat Products', zh: '全部猫咪商品' },
      { href: '/collections/cat-toys', en: 'Toys & Play', zh: '玩具' },
      { href: '/collections/pet-beds', en: 'Beds & Comfort', zh: '宠物床和宠物窝' },
    ],
    discover: [
      { href: '/new-arrivals?pet=cat', en: 'New for Cats', zh: '猫咪新品' },
      { href: '/best-sellers', en: 'Best Sellers', zh: '热销商品' },
      { href: '/collections/gifts-under-15', en: 'Gifts Under $15', zh: '$15 以下的礼物' },
      { href: '/pet-quiz', en: 'Take the Pet Quiz', zh: '宠物问卷' },
    ],
    feature: {
      href: '/collections/cat-toys',
      en: 'Catnip fish with a built-in bell',
      zh: '内置铃铛的猫薄荷小鱼',
      image: '/lifestyle/jingle-fish.jpg',
      altEn: 'Orange cat carrying a plush fish toy',
      altZh: '叼着毛绒小鱼玩具的橘猫',
    },
  },
]

export const navLinks: NavLink[] = [
  { href: '/new-arrivals', en: 'New Arrivals', zh: '新品' },
  { href: '/best-sellers', en: 'Best Sellers', zh: '热销' },
  { href: '/about', en: 'Our Story', zh: '品牌故事' },
  { href: '/giving', en: 'Giving Back', zh: '公益' },
]

/** Starting points offered in the search panel before anything is typed. */
export const searchIdeas: NavLink[] = [
  { href: '/search?q=collar', en: 'collar', zh: 'collar' },
  { href: '/search?q=leash', en: 'leash', zh: 'leash' },
  { href: '/search?q=ball', en: 'ball', zh: 'ball' },
  { href: '/search?q=fish', en: 'fish', zh: 'fish' },
  { href: '/search?q=bed', en: 'bed', zh: 'bed' },
  { href: '/search?q=waste%20bags', en: 'waste bags', zh: 'waste bags' },
]
