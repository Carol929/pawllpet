// Full article bodies for the Journal. Kept separate from lib/static-data.ts
// so the (large) copy is only imported by the blog routes, not by every
// client bundle that needs the lightweight blogPosts list.

export interface BlogSection {
  heading: string
  paragraphs: string[]
  list?: string[]
  /** Internal links shown under the section (products, collections, other guides). */
  shop?: { label: string; href: string }[]
}

export interface BlogArticle {
  slug: string
  date: string // ISO date, used for display and BlogPosting datePublished
  readMinutes: number
  intro: string[]
  sections: BlogSection[]
  cta: { text: string; href: string }
}

export const blogArticles: BlogArticle[] = [
  {
    slug: 'building-a-pet-routine',
    date: '2026-08-12',
    readMinutes: 5,
    intro: [
      'Dogs and cats are creatures of habit. A predictable daily rhythm lowers their stress, cuts down on destructive behavior, and makes everything from vet visits to nail trims easier — because a pet who knows what comes next is a pet who can relax.',
      'The good news: you do not need an extra hour in your day. Fifteen intentional minutes, split into three small rituals, is enough to change how your pet moves through the day.',
    ],
    sections: [
      {
        heading: 'Why routines change behavior',
        paragraphs: [
          'Most "problem" behaviors — chewed shoes, 3 a.m. zoomies, door-dashing — are really energy and anxiety with nowhere to go. A routine gives that energy a schedule. When play, meals, and wind-down happen in a familiar order, pets stop rehearsing the frantic behaviors they use to make things happen.',
          'Routines also build trust. A rescue dog or a shy cat learns far faster from ten predictable minutes every day than from an occasional marathon play session on the weekend.',
        ],
      },
      {
        heading: 'The 5-5-5 framework',
        paragraphs: [
          'Split your fifteen minutes into three anchors: morning, reunion, and evening.',
        ],
        list: [
          'Morning (5 min): feed in the same order every day, then do one tiny training rep — a sit, a touch, a recall to the bowl. One rep, done well, beats a long drill.',
          'Reunion (5 min): the moment you get home carries the most pent-up energy of the day. Burn it on purpose — a hallway fetch burst for dogs, a wand-toy chase for cats — before you settle in.',
          'Evening (5 min): wind down with a puzzle feeder, a lick mat, or slow brushing. Calm activities before bed teach pets that nighttime is for sleeping, not patrol.',
        ],
      },
      {
        heading: 'Rotate, don’t accumulate',
        paragraphs: [
          'Novelty is what makes a toy exciting — and novelty is renewable. Keep a third of the toy basket out at a time and rotate weekly. A ball that vanished for two weeks comes back as a brand-new ball, no purchase required.',
          'This is also the honest case for a small, varied collection over one big favorite: a few different textures and shapes in the rotation keep play interesting without filling the house.',
        ],
      },
      {
        heading: 'Anchor habits to habits',
        paragraphs: [
          'The easiest way to keep a routine is to attach it to something you already do without thinking. Kettle on → training rep. Shoes off → reunion play. Toothbrush out → puzzle feeder down. Your existing habits become the schedule, so the routine survives busy weeks.',
          'Consistency of order matters more than consistency of clock time. Pets track sequences, not minutes — "play comes after dinner" is a promise you can keep even when dinner runs late.',
        ],
      },
      {
        heading: 'Adjust for life stage',
        paragraphs: [
          'Puppies and kittens do better with shorter, more frequent bursts — three minutes, several times a day. Seniors still want the ritual, just gentler: swap the sprint for a sniffy walk, the leap for a low perch. If your pet’s energy or appetite changes suddenly, skip the schedule tweaks and talk to your vet first.',
        ],
      },
    ],
    cta: { text: 'Build your rotation — shop toys and beds', href: '/shop' },
  },
  {
    slug: 'choosing-safe-materials',
    date: '2026-07-28',
    readMinutes: 5,
    // Written as a buyer's checklist on purpose. An earlier version described
    // an in-house vetting process ("we test the tug strength", "we approve",
    // "we reject") that nothing on file backs up. Keep it to advice a reader
    // can apply, plus what our own product pages verifiably show.
    intro: [
      'Here is the uncomfortable truth about pet products: they are regulated far more loosely than children’s toys. There is no mandatory safety standard a dog toy must pass before it reaches a shelf. The burden of judgment falls on brands — and on you.',
      'This is a checklist of things you can see, read, or ask about before you buy, from us or anyone else.',
    ],
    sections: [
      {
        heading: 'The regulation gap',
        paragraphs: [
          'Children’s products in the US must meet CPSC rules for lead, phthalates, and small parts. Pet products have no equivalent mandatory standard, even though pets chew harder, swallow faster, and lick longer than any toddler.',
          'That gap is why two toys that look identical online can be completely different products. A photo cannot tell you what a toy is made of, so the listing has to.',
        ],
      },
      {
        heading: 'Look for a named material',
        paragraphs: [
          'A listing that names its material tells you more than one that says “premium” or “high quality”. Common ones, and what to expect from them:',
        ],
        list: [
          'TPR (thermoplastic rubber) and natural rubber for fetch and chew toys — flexible rather than brittle, so they bend instead of snapping.',
          'Natural fibers such as wool and cotton rope — easy to recognize, and you can see when they start to fray.',
          'Tightly woven fabric for plush and bedding — loose weaves shed threads that a pet can swallow.',
          'Color that stays put. If it rubs off on a damp cloth, it can rub off on a tongue.',
        ],
      },
      {
        heading: 'Treat test-sounding words as claims',
        paragraphs: [
          'Words such as “food-grade”, “BPA-free”, or “vet-approved” only mean something when the seller can tell you what they are based on. If a listing leans on them, ask for the test report or the standard it refers to.',
        ],
      },
      {
        heading: 'What to avoid',
        paragraphs: [
          'Brittle plastic that cracks into sharp pieces, paint that flakes, and anything with small parts that come off under a determined bite — squeakers that pop out in seconds, glued-on eyes, bells or charms hanging by a thread.',
          'Watch for toys that are the wrong size for the pet in the photo, too. A ball sized for a beagle is a choking hazard for a mastiff.',
        ],
      },
      {
        heading: 'Size and stitching',
        paragraphs: [
          'On a plush or tug toy, look for double-stitched seams and give them a firm pull yourself before the first play session. Check that the toy is too large for your pet to swallow. A toy should fail gracefully — going flat or fuzzy, not splitting into swallowable pieces.',
        ],
      },
      {
        heading: 'Colors your pet actually sees',
        paragraphs: [
          'Dogs see the world in blues and yellows — reds and greens flatten into muddy browns. A blue or yellow toy is easier for a dog to pick out against grass than a red one. It is a small detail, but it can be the difference between a fetch toy and a lost toy.',
        ],
      },
      {
        heading: 'Care and replacement',
        paragraphs: [
          'Even good materials wear out. Wash plush monthly, scrub rubber weekly if it is a daily chewer, and retire any toy with exposed stuffing, deep cracks, or pieces you cannot account for. A retired toy is cheaper than an emergency vet visit — and if you ever suspect your pet swallowed a fragment, call your vet right away.',
        ],
      },
      {
        heading: 'Running this checklist on our products',
        paragraphs: [
          'Most of our own product pages name the material — TPR for the fetch toys, natural wool for the wool balls, polyester webbing for the patterned collars and leashes — so you can apply everything above to what we sell. If a page leaves out something you want to know, ask us through the contact form before you order.',
        ],
      },
    ],
    cta: { text: 'Read our product safety guidance', href: '/product-safety' },
  },
  {
    slug: 'cat-enrichment-playbook',
    date: '2026-08-20',
    readMinutes: 6,
    intro: [
      'Indoor cats live longer, safer lives — and dramatically more boring ones, unless someone builds them a job. A cat’s job is hunting. Take that away without a substitute and the energy resurfaces as midnight sprints, counter raids, and door-frame renovation.',
      'This playbook rebuilds the hunt indoors in about twenty minutes a day.',
    ],
    sections: [
      {
        heading: 'The hunt-catch-eat cycle',
        paragraphs: [
          'In the wild, a cat’s day is a loop: stalk, chase, catch, eat, groom, sleep. The order matters. Play that ends with a "kill" followed by food completes the loop and produces a calm, satisfied cat. Play that just stops mid-chase leaves the loop open — and an open loop goes looking for your ankles at 3 a.m.',
          'The fix is simple: end every play session by letting the cat catch the toy decisively, then serve a meal or a few treats.',
        ],
      },
      {
        heading: 'Two ten-minute hunts a day',
        paragraphs: [
          'Cats are crepuscular — wired to hunt at dawn and dusk. Schedule one wand-toy session before breakfast and one before dinner. Move the lure like prey: along the floor, behind cover, in short darts with freezes. Let the cat catch it several times, with a final catch before the meal.',
          'Ten focused minutes beats an hour of a bored human waving a stick. When the cat’s hips wiggle and pupils widen, you are doing it right.',
        ],
      },
      {
        heading: 'Puzzle feeding',
        paragraphs: [
          'A bowl empties in ninety seconds; a puzzle feeder turns the same meal into a fifteen-minute foraging project. Start easy so the cat wins early, then raise difficulty. Scatter-feeding a few kibbles around the room works too — it turns the floor into a hunting ground.',
        ],
      },
      {
        heading: 'Territory in 3D',
        paragraphs: [
          'Cats measure territory in vertical layers, not square feet. A climbing tree, a cleared bookshelf route, and one window perch with a view of birds effectively triple an apartment. Every cat in a multi-cat home needs its own high spot — most standoffs are real-estate disputes.',
        ],
      },
      {
        heading: 'Rotate scents and toys',
        paragraphs: [
          'Catnip only works on some cats, and even for them it fades with constant exposure. Alternate catnip with silvervine and honeysuckle, and rest scented toys in a sealed bag between appearances so the scent stays loud. Rotate the toy basket weekly, same as for dogs: a vanished crinkle ball returns as a new one.',
        ],
      },
      {
        heading: 'Signs you’ve got it right',
        paragraphs: [
          'A well-enriched cat initiates play, eats with appetite, sleeps through more of the night, and greets you at the door instead of ambushing you behind it. If behavior changes suddenly — hiding, skipped meals, litter box changes — that is a vet conversation, not an enrichment problem.',
        ],
      },
    ],
    cta: { text: 'Gear up the hunt — shop cat toys', href: '/shop-by-pet' },
  },
  {
    slug: 'holiday-gift-guide-for-dogs-and-cats',
    date: '2026-11-28',
    readMinutes: 5,
    intro: [
      'The best pet gifts are the ones that get used on an ordinary Tuesday in February. So this guide skips the costumes and novelty treats and sticks to things that earn a spot in the daily routine: a toy that survives more than one afternoon, a leash that makes walks easier, a bed that becomes "their" place.',
      'Everything below ships from our small warehouse in Arlington, Virginia. For delivery before Christmas, the Postal Service recommends that Ground Advantage packages be mailed by December 17 — so please order by Monday, December 14 to leave us time to pack.',
    ],
    sections: [
      {
        heading: 'For the cat who hunts everything',
        paragraphs: [
          'Indoor cats need an outlet for the stalk-chase-pounce sequence, and the toys that work best are the ones that move like prey or smell interesting. A wand toy lets you drive the chase; a kicker toy gives them something to grab and bunny-kick when the "hunt" ends.',
          'Small wool balls are the sleeper hit here: light enough to bat down a hallway, quiet on hard floors, and easy to hide in a stocking.',
        ],
        shop: [
          { label: 'Natural Wood Cat Wand Toy', href: '/products/natural-wood-cat-wand-toy' },
          { label: 'CatMint Splash Fish Toy', href: '/products/catmint-splash-fish-toy' },
          { label: 'Wool Cat/Dog Balls', href: '/products/wool-cat-dog-balls' },
        ],
      },
      {
        heading: 'For the dog who lives for fetch',
        paragraphs: [
          'Fetch toys should be soft enough to be kind to teeth and big enough that they cannot be swallowed. Flexible flying discs and lightweight foam balls are easier on a dog’s mouth than hard plastic. Blue is the easier color for a dog to pick out against grass; bright orange is the easier one for you to find afterwards.',
          'If the dog on your list likes to tug as much as chase, a rope-and-ball toy does both jobs.',
        ],
        shop: [
          { label: 'Dog Flying Disc', href: '/products/dog-fisbee' },
          { label: 'Popcorn Foam Dog Balls', href: '/products/dog-balls-popcorn-foam' },
          { label: 'Dog Rope Ball Toy', href: '/products/dog-rope-ball-toy' },
        ],
      },
      {
        heading: 'For the daily walker',
        paragraphs: [
          'A leash is a gift for the person as much as the dog. A shock-absorbing leash that can be worn at the waist or across the body frees up hands on long walks; a patterned collar and matching leash is the one "dress-up" gift that is also genuinely practical.',
        ],
        shop: [
          { label: 'Adjustable Dog Leash with Shock Absorption', href: '/products/adjustable-dog-leash-with-shock-absorption' },
          { label: 'Fashion Collar + Leash Set', href: '/products/fashion-collar-leash-set' },
          { label: 'Luxury Velvet Dog Collar', href: '/products/luxury-velvet-dog-collar-gold-tone-metal-buckle-adjustable-neck-strap' },
        ],
      },
      {
        heading: 'For the pet who runs cold (or just loves a nap)',
        paragraphs: [
          'Winter is when a dedicated bed gets the most use. Cats and small dogs that like to burrow tend to prefer a semi-enclosed cave; pets that sprawl or like to keep an eye on the room usually choose an open round bed with a raised rim to lean on.',
          'Both of our beds ship free with standard shipping.',
        ],
        shop: [
          { label: 'Cat/Dog Cave', href: '/products/cat-dog-cave-bamboo-charcoal-shell' },
          { label: 'Calming Cat & Dog Bed', href: '/products/calming-cat-dog-bed' },
        ],
      },
      {
        heading: 'Three rules for gifting to someone else’s pet',
        paragraphs: [
          'If you are shopping for a friend’s or relative’s animal, a little caution goes a long way.',
        ],
        list: [
          'Size matters more than style. Ask for the dog’s weight or neck measurement before buying a collar, and choose toys too large to be swallowed.',
          'Skip food and treats unless you know the pet’s diet — allergies and sensitive stomachs are common.',
          'Supervised-play toys (wands, anything with string or feathers) are wonderful gifts, but mention that they should be put away between sessions.',
        ],
      },
    ],
    cta: { text: 'Browse the full shop →', href: '/shop' },
  },
  {
    slug: 'how-to-choose-a-dog-leash',
    date: '2026-11-27',
    readMinutes: 6,
    intro: [
      'Walk into any pet aisle and the leash wall looks like forty versions of the same thing. It is really three tools — a standard clip leash, a slip lead, and a hands-free leash — and each one is built for a different kind of walk.',
      'Here is what each style is good at, where it falls short, and how to choose without buying all three (although plenty of dog people end up owning two).',
    ],
    sections: [
      {
        heading: 'The standard clip leash: the everyday default',
        paragraphs: [
          'A fixed-length leash that clips to a collar or harness is the right choice for most dogs on most walks. Around four to six feet gives a dog room to sniff while keeping them close enough to manage at a curb or around other dogs.',
          'Look at the hardware before the pattern. A swivel clip keeps the leash from twisting as the dog circles, and webbing that feels soft in the hand matters more than you would think by the second mile. Adjustable-length leashes add flexibility: shorter for busy sidewalks, longer for the park.',
        ],
        shop: [{ label: 'Fashion Dog Leash (adjustable 86–136 cm)', href: '/products/fashion-dog-leash' }],
      },
      {
        heading: 'The slip lead: fast on, fast off',
        paragraphs: [
          'A slip lead is a leash and collar in one piece of rope: a loop slides over the dog’s head and tightens when there is tension. Vets, groomers, shelters, and trainers use them because they go on in two seconds and fit almost any dog.',
          'That same design means a slip lead asks more of the handler. It should sit high on the neck, just behind the ears, and stay loose whenever the dog is walking nicely. It is a tool for supervised walks and quick transfers — not something to leave on an unattended dog, and never for tying a dog out.',
        ],
        list: [
          'Good for: quick trips, car-to-door transfers, dogs who back out of collars, a spare lead in the car or by the door.',
          'Think twice for: heavy pullers who have not had leash training, and flat-faced breeds or dogs with known breathing or neck problems — ask your vet, and consider a harness instead.',
        ],
        shop: [{ label: 'Slip Lead Dog Leash', href: '/products/slip-lead-dog-leash-p' }],
      },
      {
        heading: 'The hands-free leash: for runners and long walks',
        paragraphs: [
          'A hands-free leash is worn around the waist or across the body, usually with a stretchy section that absorbs the jolt when a dog surges. It keeps your arms free for running form, a stroller, or a coffee, and spreads sudden pulls across your core instead of your wrist and shoulder.',
          'Hands-free works best with a dog who already walks reasonably well. If your dog lunges hard at squirrels, practice in a quiet place first — being attached at the waist to a dog who bolts is not a pleasant surprise. A leash that converts between hand-held, waist, and cross-body lets you switch back when you need more control.',
        ],
        shop: [{ label: 'Adjustable Dog Leash with Shock Absorption', href: '/products/adjustable-dog-leash-with-shock-absorption' }],
      },
      {
        heading: 'A quick way to decide',
        paragraphs: [
          'Match the leash to the walk you actually take most days.',
        ],
        list: [
          'Neighborhood walks with stops to sniff → a standard or adjustable clip leash.',
          'Jogging, hiking, or pushing a stroller → a hands-free leash with shock absorption.',
          'In and out of the car, vet visits, a backup by the door → a slip lead.',
          'A dog who pulls hard on anything → pair your leash with a well-fitted harness and a few weeks of loose-leash practice; no leash fixes pulling on its own.',
        ],
      },
      {
        heading: 'Fit and safety checks that apply to every leash',
        paragraphs: [
          'Whatever you choose, check the clip and stitching every few weeks, replace a leash that is fraying, and rinse off salt and sand after winter or beach walks. And make sure the collar it attaches to fits: you should be able to slide two fingers under it, and it should not slip over the dog’s ears.',
        ],
        shop: [{ label: 'How to measure your dog for a collar', href: '/blog/how-to-measure-a-dog-collar' }],
      },
    ],
    cta: { text: 'Shop leashes and collars →', href: '/shop?category=accessories' },
  },
  {
    slug: 'how-to-measure-a-dog-collar',
    date: '2026-11-26',
    readMinutes: 4,
    intro: [
      'A collar that is too loose slips off at the worst possible moment. One that is too tight rubs, mats the coat, and makes a dog miserable. Getting it right takes about a minute and a soft measuring tape.',
    ],
    sections: [
      {
        heading: 'Step 1: Measure the neck',
        paragraphs: [
          'Have your dog stand. Wrap a soft tape measure around the neck where a collar naturally sits — usually the lower part of the neck, just above the shoulders. Keep the tape snug against the coat without squeezing.',
          'No soft tape? Use a piece of string or a phone charging cable, mark where it meets, and measure it against a ruler.',
        ],
      },
      {
        heading: 'Step 2: Add room with the two-finger rule',
        paragraphs: [
          'The standard check is simple: with the collar fastened, you should be able to slide two fingers flat between the collar and your dog’s neck. For very small dogs, one finger is enough; for giant breeds, allow a little more.',
          'When you are choosing a size from a chart, look for a range where your dog’s neck measurement falls comfortably in the middle. That leaves holes or adjustment on both sides — room for a thicker winter coat, or a puppy who is still growing.',
        ],
      },
      {
        heading: 'Step 3: Pick the width for the dog',
        paragraphs: [
          'Width is about comfort and proportion. Narrow collars (around 1–1.5 cm) suit small dogs and puppies; a width around 2–2.5 cm is typical for medium and large dogs and spreads pressure more evenly if the dog pulls.',
        ],
        shop: [
          { label: 'Luxury Velvet Dog Collar (M: 28–48 cm, L: 32–55 cm)', href: '/products/luxury-velvet-dog-collar-gold-tone-metal-buckle-adjustable-neck-strap' },
          { label: 'Fashion Dog Collar', href: '/products/fashion-dog-collar' },
        ],
      },
      {
        heading: 'Between two sizes?',
        paragraphs: [
          'Choose the larger size and adjust it down, as long as the tightest setting is still snug enough that the collar cannot slide over your dog’s ears. Dogs with necks as wide as their heads — greyhounds, whippets, some bully breeds — are the exception: they can back out of an ordinary flat collar, so test carefully and consider a harness for walks.',
        ],
      },
      {
        heading: 'Re-check the fit regularly',
        paragraphs: [
          'A collar that fit in June may not fit in January. Check once a month, and weekly for puppies.',
        ],
        list: [
          'Puppies can outgrow a setting in a couple of weeks.',
          'Thick winter coats and fresh grooming both change the fit.',
          'Weight gain or loss shows up at the neck too.',
          'Look for rubbed fur or redness under the collar — a sign it is too tight or needs a rest.',
        ],
      },
      {
        heading: 'A few safety habits',
        paragraphs: [
          'Attach an ID tag even if your dog is microchipped — it is the fastest way home. Take collars off or use a breakaway style for unsupervised crate time and rough play with other dogs, where a collar can catch. And give the collar a wash now and then; a clean collar is kinder to the skin underneath.',
        ],
      },
    ],
    cta: { text: 'See our dog collars →', href: '/shop?category=accessories' },
  },
  {
    slug: 'catnip-vs-silver-vine',
    date: '2026-11-25',
    readMinutes: 5,
    intro: [
      'You bring home a catnip toy, your cat sniffs it once, and walks away. It is not the toy — it is genetics. Sensitivity to catnip is inherited, and roughly one cat in three simply does not respond to it.',
      'That is where silver vine comes in. It is a different plant with a different mix of active compounds, and many cats who shrug at catnip react strongly to it.',
    ],
    sections: [
      {
        heading: 'What catnip does',
        paragraphs: [
          'Catnip (Nepeta cataria) is a member of the mint family. The compound that matters is nepetalactone, which cats detect by smell. A responsive cat will sniff, rub, roll, drool a little, and often get a burst of playful energy.',
          'The effect is short: typically five to fifteen minutes, followed by a period of an hour or so when the cat does not respond again. Kittens usually do not react until they are several months old.',
        ],
      },
      {
        heading: 'What silver vine does',
        paragraphs: [
          'Silver vine (Actinidia polygama) is a climbing plant from the mountains of East Asia, where it has been given to cats for centuries. It contains several attractant compounds rather than just one, which helps explain why it reaches more cats.',
          'In a 2017 study published in BMC Veterinary Research, researchers offered four plants to 100 domestic cats. About two-thirds responded to catnip, while nearly 80 percent responded to silver vine — including most of the cats that had ignored catnip.',
        ],
      },
      {
        heading: 'Are they safe?',
        paragraphs: [
          'Both are widely considered safe and non-addictive for healthy cats. Cats tend to self-limit: they lose interest after a few minutes and walk away. A cat that eats a lot of dried plant material may get a mild upset stomach, so offer small amounts.',
          'Two sensible precautions: some cats get overstimulated and play rough, so introduce a new toy when the house is calm, and in multi-cat homes give each cat their own toy with some space between them.',
        ],
      },
      {
        heading: 'How to keep the magic working',
        paragraphs: [
          'The most common mistake is leaving scented toys out all the time. Constant exposure dulls the response. Treat them as an event instead.',
        ],
        list: [
          'Offer scented toys two or three times a week, then put them away in a sealed bag or jar.',
          'Use them where you want your cat to play: next to a new scratching post, in a carrier you are trying to make less scary, or at the start of a wand-toy session.',
          'If the scent fades, a pinch of fresh dried catnip rubbed on the toy will revive it.',
          'Rotate between catnip and silver vine so neither becomes routine.',
        ],
      },
      {
        heading: 'Which should you try first?',
        paragraphs: [
          'If you do not know how your cat reacts, try both — the answer is individual. A plush kicker toy with a catnip core suits cats who like to grab and bunny-kick. A wand toy with a silver vine stick adds scent to the chase, and it is a good first test for a cat who has never cared about catnip.',
        ],
        shop: [
          { label: 'CatMint Splash Fish Toy (natural catnip)', href: '/products/catmint-splash-fish-toy' },
          { label: 'Natural Wood Cat Wand Toy (silver vine)', href: '/products/natural-wood-cat-wand-toy' },
        ],
      },
    ],
    cta: { text: 'More ideas in the Cat Enrichment Playbook →', href: '/blog/cat-enrichment-playbook' },
  },
  {
    slug: 'cat-cave-or-open-bed',
    date: '2026-11-24',
    readMinutes: 5,
    intro: [
      'Buy a pet bed and there is a fair chance the box gets more use than the bed. That is not your pet being ungrateful — it is information. Animals choose resting spots for warmth, security, and a good view, and the bed that wins is the one that matches what they are looking for.',
    ],
    sections: [
      {
        heading: 'Why enclosed spaces feel safe',
        paragraphs: [
          'Cats are both predators and prey, and a spot with walls on three sides lets them rest without watching their back. Shelter research backs this up: in a well-known Dutch study, newly arrived shelter cats that were given a hiding box settled in faster and showed lower stress scores than cats without one.',
          'Small dogs often feel the same pull. Terriers, dachshunds, and many toy breeds are natural burrowers and will tunnel under blankets if you let them.',
        ],
      },
      {
        heading: 'Signs your pet wants a cave',
        paragraphs: [
          'Look at where they already choose to sleep.',
        ],
        list: [
          'They sleep in boxes, bags, closets, or under the bed.',
          'They burrow under blankets or behind sofa cushions.',
          'They are shy with visitors or startle at household noise.',
          'They seek out warm spots — enclosed beds hold body heat well in winter.',
        ],
        shop: [{ label: 'Cat/Dog Cave (M up to about 13 lb, L up to about 22 lb)', href: '/products/cat-dog-cave-bamboo-charcoal-shell' }],
      },
      {
        heading: 'Signs your pet wants an open bed',
        paragraphs: [
          'Other pets prefer to stretch out, or to rest somewhere they can keep an eye on the room.',
        ],
        list: [
          'They sleep sprawled on their side or back.',
          'They like to rest their chin on the arm of a sofa or the edge of a cushion — a raised rim gives them the same support.',
          'They follow you from room to room and nap wherever you are.',
          'They run warm, or the bed will sit near a heat source.',
        ],
        shop: [{ label: 'Calming Cat & Dog Bed (60 cm round)', href: '/products/calming-cat-dog-bed' }],
      },
      {
        heading: 'Getting the size right',
        paragraphs: [
          'For a cave, your pet should be able to turn around and curl up inside with a little room to spare — snug is the point, so resist the urge to size up too far. For an open bed, measure your pet nose to base of tail while they are stretched out, and choose a bed at least that wide if they are a sprawler.',
          'In multi-pet homes, plan on one bed per animal plus one. Shared beds are sweet when it happens, but nobody should have to compete for a place to rest.',
        ],
      },
      {
        heading: 'How to get them to use it',
        paragraphs: [
          'Placement does most of the work. Put the new bed where your pet already naps, not where it looks best. Add something that smells familiar — a worn T-shirt or their old blanket — and reward calm visits with a treat. Avoid picking them up and putting them in; let it be their discovery.',
          'Give it two weeks before you decide it is a failure. Cats in particular like to watch a new object for a few days before committing to it.',
        ],
      },
    ],
    cta: { text: 'See our pet beds — both ship free →', href: '/shop?category=beds' },
  },
]

export function getArticle(slug: string): BlogArticle | undefined {
  return blogArticles.find(a => a.slug === slug)
}
