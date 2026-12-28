/** Photo at the top of each listing page, keyed by collection slug or pet. */
export const listingPhotos: Record<string, { src: string; alt: string; altZh: string; position?: string }> = {
  dog: { src: '/lifestyle/velvet-collar.jpg', alt: 'Chocolate Labrador in a cream velvet collar', altZh: '戴着奶油色丝绒项圈的巧克力色拉布拉多', position: '50% 15%' },
  cat: { src: '/lifestyle/calming-bed.jpg', alt: 'Black cat standing on the edge of a plush grey bed', altZh: '黑猫站在灰色毛绒窝边上', position: '60% 42%' },
  'dog-toys': { src: '/lifestyle/rope-ball.jpg', alt: 'Australian Shepherd running with a rope ball', altZh: '叼着绳球奔跑的澳洲牧羊犬', position: '50% 40%' },
  'cat-toys': { src: '/lifestyle/jingle-fish.jpg', alt: 'Orange cat carrying a plush fish toy', altZh: '叼着毛绒小鱼的橘猫', position: '50% 45%' },
  'dog-collars-leashes': { src: '/lifestyle/dog-collar.jpg', alt: 'White dog wearing a patterned collar', altZh: '戴着印花项圈的白色小狗', position: '50% 45%' },
  'pet-beds': { src: '/lifestyle/bed-spaniel.jpg', alt: 'Spaniel puppy resting in a plush bed', altZh: '趴在毛绒窝里的小猎犬', position: '50% 55%' },
  'walk-essentials': { src: '/lifestyle/slip-lead.jpg', alt: 'Black Labrador by the door looking up at a slip lead', altZh: '黑色拉布拉多抬头看着牵引绳', position: '50% 35%' },
  'gifts-under-15': { src: '/lifestyle/wool-balls.jpg', alt: 'Grey cat asleep with two wool balls', altZh: '灰猫抱着两个羊毛球睡觉', position: '50% 50%' },
}
