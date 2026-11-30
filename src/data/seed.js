// Static game data + starter profile.

export const CATEGORIES = {
  body: { label: 'Body', tone: 'neon' },
  mind: { label: 'Mind', tone: 'grape' },
  craft: { label: 'Craft', tone: 'pink' },
  life: { label: 'Life', tone: 'gold' },
  social: { label: 'Social', tone: 'blue' },
}

// limit = minutes you get once a quest is accepted; penalty applies if the timer runs out (or you give up).
export const DIFFICULTY = {
  easy: { label: 'Easy', xp: 15, tone: 'neon', limit: 15, penalty: { xp: 10, coins: 0 } },
  medium: { label: 'Medium', xp: 30, tone: 'blue', limit: 30, penalty: { xp: 15, coins: 0 } },
  hard: { label: 'Epic', xp: 60, tone: 'pink', limit: 60, penalty: { xp: 30, coins: 10 } },
}

/** Every failure also resets your streak. */
export const penaltyFor = (difficulty) => ({ ...DIFFICULTY[difficulty].penalty, streakReset: true })

export const penaltyLabel = ({ xp, coins }) =>
  [xp && `-${xp} XP`, coins && `-${coins} coins`, 'Streak reset'].filter(Boolean).join(' & ')

export const ACTIVITY_TAGS = ['solo', 'group', 'simple', 'outdoors', 'creative', 'mindful']

/** Coins awarded alongside XP. */
export const coinsFor = (xp) => Math.ceil(xp / 5)

const quest = (id, title, description, category, difficulty) => ({
  id, title, description, category, difficulty,
  xp: DIFFICULTY[difficulty].xp,
  limit: DIFFICULTY[difficulty].limit,
})

/** The pool daily quests are drawn from (classroom-friendly, low-effort). */
export const QUEST_CATALOG = [
  quest('q1', 'Hydration Potion', 'Drink a full glass of water and snap a pic.', 'body', 'easy'),
  quest('q2', 'Stretch Ritual', 'Do a quick 2-minute stretch at your seat.', 'body', 'easy'),
  quest('q5', 'Doodle Spell', 'Sketch something you can see right now.', 'craft', 'easy'),
  quest('q7', 'Calm Mind', 'Close your eyes and take 10 deep breaths.', 'mind', 'easy'),
  quest('q8', 'Send a Raven', 'Drop a kind message or hype-up to a friend on any app. Screenshot the vibe!', 'social', 'easy'),
  quest('q16', 'Desk Alchemist', 'Rearrange 3 things on your desk and snap a pic.', 'life', 'easy'),
  quest('q17', 'Compliment Scroll', 'Give a genuine compliment to someone nearby.', 'social', 'easy'),
  quest('q18', 'Secret Smile', 'Make eye contact with someone and smile. Photo of your smile.', 'social', 'easy'),
  quest('q19', 'Thumb Wrestle', 'Challenge someone next to you to a thumb wrestle. Photo of the showdown.', 'body', 'easy'),
  quest('q20', 'Lore Check', 'Write down one fun fact about yourself on paper and snap it.', 'mind', 'easy'),
  quest('q21', 'Snack Potion', 'Find a snack or drink and take a photo of your feast.', 'life', 'medium'),
  quest('q22', 'Notebook Rune', 'Draw a tiny doodle in the corner of your notebook. Snap it.', 'craft', 'easy'),
  quest('q23', 'High-Five Quest', 'High-five 3 different people and snap one of them.', 'social', 'medium'),
  quest('q24', 'Blue Hunt', 'Find and photograph 3 blue things near you.', 'life', 'medium'),
  quest('q25', 'Pose of Power', 'Strike your best hero pose and have someone snap it.', 'body', 'medium'),
]
export const CATALOG_BY_ID = Object.fromEntries(QUEST_CATALOG.map((q) => [q.id, q]))

export const DAILY_COUNT = 3

/** Local calendar day, e.g. "2026-11-20". */
export const dayKey = (d = new Date()) => d.toLocaleDateString('en-CA')

/** Today's 3 dailies: 3 random quests from the catalog, the same for everyone on a given day. */
export function pickDailies(date) {
  let h = 2166136261
  for (const c of date) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
  const next = () => (h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0) / 2 ** 32
  // Shuffle the full catalog deterministically and pick the first 3
  const shuffled = [...QUEST_CATALOG].sort(() => next() - 0.5)
  return shuffled.slice(0, DAILY_COUNT).map((q) => q.id)
}

/* ---------- Random rolls (Home › PLAY) ---------- */

export const ROLLS_PER_DAY = 3
const ROLL_XP = 20
const ROLL_PENALTY = { xp: 5, coins: 0, streakReset: true }

const roll = (id, title, description, category, limit) => ({
  id, title, description, category, limit, difficulty: 'easy', xp: ROLL_XP, penalty: ROLL_PENALTY, type: 'random',
})

/** Spontaneous, whimsical micro-quests — a separate pool from the dailies (all doable in class). */
export const RANDOM_QUESTS = [
  roll('r2', 'Squat Surprise', 'Do 10 squats right where you are.', 'body', 5),
  roll('r3', 'Mood Doodle', 'Draw a 30-second doodle of your mood.', 'craft', 5),
  roll('r4', 'Kindness Bomb', 'Compliment someone in the room.', 'social', 5),
  roll('r6', 'Flamingo Mode', 'Balance on one foot for 30 seconds. Photo proof!', 'body', 5),
  roll('r8', 'Lunch Haiku', 'Write a 3-line poem about anything. Snap the paper.', 'craft', 5),
  roll('r9', 'Meme Delivery', 'Send a meme to someone in the room via text or DM. Screenshot it!', 'social', 5),
  roll('r10', 'Tiny Tower', 'Build a tower out of things on your desk. Photo it!', 'craft', 10),
  roll('r12', 'Dance Break', 'Do a 10-second dance in your seat.', 'body', 5),
  roll('r13', 'Gratitude Blast', 'Write down 3 things you are grateful for. Snap it.', 'mind', 5),
  roll('r15', 'Pinky Up', 'Drink water with your pinky up. Photo proof!', 'body', 5),
  roll('r17', 'Snap Something Red', 'Find and photograph something red near you.', 'life', 5),
  roll('r18', 'Snap Something Round', 'Find and photograph something perfectly round.', 'life', 5),
  roll('r19', 'Paper Airplane', 'Fold a paper airplane and snap it. Bonus: fly it!', 'craft', 5),
  roll('r20', 'Finger Guns', 'Point finger guns at someone. Photo of the standoff.', 'social', 5),
  roll('r21', 'Desk Flip', 'Reorganize one thing on your desk. Before & after photo.', 'life', 5),
  roll('r22', 'Stare Contest', 'Have a 15-second staring contest with someone. No blinking!', 'social', 5),
]
export const RANDOM_BY_ID = Object.fromEntries(RANDOM_QUESTS.map((q) => [q.id, q]))

/* ---------- Friend activity feed ---------- */

export const QUEST_TYPE_LABEL = { daily: 'Daily', random: 'Random roll', group: 'Group quest' }

export const REACTIONS = [
  { id: 'hype', emoji: '🔥', label: 'Hype' },
  { id: 'gg', emoji: '👏', label: 'GG' },
  { id: 'sus', emoji: '👀', label: 'Sus?' },
]


/* ---------- Avatar locker ---------- */

export const SLOTS = [
  { id: 'colorway', label: 'Colorway' },
  { id: 'outfit', label: 'Outfit' },
  { id: 'accessory', label: 'Accessory' },
  { id: 'title', label: 'Title' },
]

// unlock: { level } is earned automatically, { coins } is bought in the shop.
export const ITEMS = [
  { id: 'cw-classic', slot: 'colorway', name: 'UBC Blue & Gold', value: 'classic' },
  { id: 'cw-sky', slot: 'colorway', name: 'Pastel Sky', value: 'sky' },
  { id: 'cw-sakura', slot: 'colorway', name: 'Sakura Pink', value: 'sakura' },
  { id: 'cw-mint', slot: 'colorway', name: 'Mint Sprout', value: 'mint' },
  { id: 'cw-sunset', slot: 'colorway', name: 'Sunset', value: 'sunset' },
  { id: 'cw-grape', slot: 'colorway', name: 'Grape Soda', value: 'grape', unlock: { coins: 40 } },
  { id: 'cw-galaxy', slot: 'colorway', name: 'Galaxy', value: 'galaxy', unlock: { level: 4 } },
  { id: 'cw-storm', slot: 'colorway', name: 'Storm Gold', value: 'storm', unlock: { level: 6 } },

  { id: 'out-none', slot: 'outfit', name: 'None', value: 'none' },
  { id: 'out-jersey', slot: 'outfit', name: 'UBC #1 Jersey', value: 'jersey' },
  { id: 'out-hoodie', slot: 'outfit', name: 'Engineering Hoodie', value: 'hoodie', unlock: { coins: 35 } },

  { id: 'acc-none', slot: 'accessory', name: 'None', value: 'none' },
  { id: 'acc-umbrella', slot: 'accessory', name: 'Raincouver Umbrella', value: 'umbrella' },
  { id: 'acc-gradscarf', slot: 'accessory', name: 'Grad Scarf', value: 'gradscarf', unlock: { level: 2 } },
  { id: 'acc-rainhat', slot: 'accessory', name: 'Rain Hat', value: 'rainhat', unlock: { coins: 20 } },
  { id: 'acc-headphones', slot: 'accessory', name: 'Tiny Headphones', value: 'headphones' },
  { id: 'acc-sprout', slot: 'accessory', name: 'Sprout Leaf', value: 'sprout' },
  { id: 'acc-glasses', slot: 'accessory', name: 'Round Glasses', value: 'glasses' },
  { id: 'acc-scarf', slot: 'accessory', name: 'Cozy Scarf', value: 'scarf', unlock: { coins: 25 } },
  { id: 'acc-bow', slot: 'accessory', name: 'Ribbon Bow', value: 'bow', unlock: { coins: 30 } },
  { id: 'acc-wizard', slot: 'accessory', name: 'Wizard Hat', value: 'wizard', unlock: { level: 3 } },
  { id: 'acc-crown', slot: 'accessory', name: 'Storm Crown', value: 'crown', unlock: { level: 5 } },

  { id: 'title-rookie', slot: 'title', name: 'Rookie' },
  { id: 'title-seeker', slot: 'title', name: 'Quest Seeker', unlock: { level: 2 } },
  { id: 'title-hydro', slot: 'title', name: 'Hydration Hero', unlock: { coins: 20 } },
  { id: 'title-owl', slot: 'title', name: 'Night Owl', unlock: { coins: 40 } },
  { id: 'title-wizard', slot: 'title', name: 'Whimsy Wizard', unlock: { level: 4 } },
  { id: 'title-legend', slot: 'title', name: 'Legend', unlock: { level: 6 } },
]

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]))

export const isOwned = (item, profile) =>
  !item.unlock ||
  (item.unlock.level != null && profile.level >= item.unlock.level) ||
  profile.purchased.includes(item.id)

/** Turn equipped item ids into the companion look (add `level` for the evolution stage). */
export function resolveLook(equipped, level = 1) {
  const v = (slot) => ITEM_BY_ID[equipped?.[slot]]?.value
  return { colorway: v('colorway') ?? 'classic', accessory: v('accessory') ?? 'none', outfit: v('outfit') ?? 'none', level }
}

export const DEFAULT_EQUIPPED = { colorway: 'cw-classic', outfit: 'out-none', accessory: 'acc-none', title: 'title-rookie' }

/* ---------- Social / multiplayer ---------- */

export const MAX_PARTY_SIZE = 4 // including you
export const PARTY_BONUS = 0.5 // +50% XP on group quests
export const MAX_REROLLS = 3 // per group-queue round

/** Shared activities a group queue can pop (all doable together in one room). */
export const GROUP_QUESTS = [
  { key: 'stretch', title: 'Group Stretch Break', description: 'Everyone stretches for 30 seconds together. Go!', category: 'body', difficulty: 'easy', minutes: 1, limit: DIFFICULTY.easy.limit },
  { key: 'gratitude', title: 'Gratitude Round', description: 'Each share one thing you are grateful for today. Snap the group!', category: 'social', difficulty: 'easy', minutes: 5, limit: DIFFICULTY.easy.limit },
  { key: 'water', title: 'Hydration Toast', description: 'Everyone drinks water at the same time \u2014 cheers on camera!', category: 'body', difficulty: 'easy', minutes: 2, limit: DIFFICULTY.easy.limit },
  { key: 'selfie', title: 'Group Selfie Quest', description: 'Take the best group selfie you can. Strike a pose!', category: 'social', difficulty: 'easy', minutes: 3, limit: DIFFICULTY.easy.limit },
  { key: 'rps', title: 'Rock Paper Scissors Rumble', description: 'Play rock-paper-scissors tournament. Photo of the winner!', category: 'body', difficulty: 'easy', minutes: 5, limit: DIFFICULTY.easy.limit },
  { key: 'tower', title: 'Tower of Power', description: 'Combine desk items to build the tallest tower together. Photo it!', category: 'craft', difficulty: 'easy', minutes: 5, limit: DIFFICULTY.easy.limit },
  { key: 'sketch', title: 'Sketch Battle', description: 'Everyone draws the same object in 60 seconds. Photo all drawings!', category: 'craft', difficulty: 'easy', minutes: 5, limit: DIFFICULTY.easy.limit },
  { key: 'handshake', title: 'Secret Handshake', description: 'Invent a unique group handshake. Record a video of it!', category: 'social', difficulty: 'easy', minutes: 5, limit: DIFFICULTY.easy.limit },
  { key: 'relay', title: 'Relay Masterpiece', description: 'One person starts a drawing, pass it every 15 seconds. Photo the final art!', category: 'craft', difficulty: 'easy', minutes: 5, limit: DIFFICULTY.easy.limit },
  { key: 'drawguess', title: 'Draw & Guess', description: 'One person draws a secret word, others guess. First correct guess wins! Photo the drawing.', category: 'craft', difficulty: 'easy', minutes: 5, limit: DIFFICULTY.easy.limit },
  { key: 'blindsketch', title: 'Blind Sketch Duel', description: 'Everyone closes their eyes and draws the same thing. Best (worst?) drawing wins! Photo them all.', category: 'craft', difficulty: 'easy', minutes: 5, limit: DIFFICULTY.easy.limit },
]


export const DEFAULT_PROFILE = {
  username: 'Adventurer',
  bio: '',
  tags: ['solo', 'simple'],
  gamemode: 'simple',
  level: 1,
  xp: 0,
  maxXp: 100,
  coins: 40,
  streak: 0,
  lastStreakDay: null,
  equipped: DEFAULT_EQUIPPED,
  companionName: 'Sparky',
  purchased: [],
  quests: [], // attempts: active, completed and failed quests (fresh accounts start empty)
  daily: null, // { date, ids } — rolled on load and at midnight
  rolls: null, // { date, used, pending } — 3 random rolls per day; `pending` is the revealed-but-not-accepted roll
  version: 3,
}
