import {cities} from './services.mjs'

// Match the complete request. Never discard an unknown instruction or price qualifier.
const discovery = {
  weather: new RegExp('^(?:(?:check|show|find|get|what is) (?:the )?)?weather(?: (?:in|for) (' + cities.join('|') + '))?(?: today)?$', 'i'),
  events: /^(?:(?:find|show|list|check) )?(?:upcoming |esp |hackathon )?events$/,
  resources: /^(?:(?:find|show|list|check) )?(?:learning |developer |esp |hackathon )?resources$/
}
const comparison = /^(?:compare (?:the )?(?:gpu )?(?:plans|providers|offers|prices|costs)|which (?:gpu )?plan (?:costs less|is cheaper)|find (?:me )?(?:the )?(?:cheapest|cheaper) (?:gpu )?(?:plan|provider|compute)) for /
const limit = /(?:^|[.,]? )(?:(?:can you )?keep (?:it|the cost) )?(under|below|less than|at most|up to|within|no more than|with a budget of|(?:my |the )?budget(?: is| of|:)?|(?:make|set|change) (?:my |the )?budget(?: to)?) \$([0-9]+)(?:\.([0-9]{1,2}))?$/
const followUp = /^(?:what if(?: i need)?|what about|how about|make it|change it to|try|use) /
const amountOnly = /^\$([0-9]+)(?:\.([0-9]{1,2}))?$/
const duration = /^([1-9]\d{0,2}) ?(?:gpu[ -])?(?:hours?|hrs?|h)$/

function checkCents(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Use a nonnegative USD amount in whole cents.')
}

function previousGPU(previous) {
  if (previous?.task !== 'gpu' || !Number.isInteger(previous.hours) || previous.hours < 1 ||
      previous.hours > 744 || typeof previous.strict !== 'boolean' || (previous.cap === null && previous.strict))
    throw Error('Which GPU comparison should I change? Start with 1 to 744 whole GPU hours and an optional USD limit.')
  if (previous.cap !== null) checkCents(previous.cap)
  return previous
}

export function parseGoal(text, previousGoal) {
  if (typeof text !== 'string' || text.length > 256) throw new Error('Enter one short task.')
  let goal = text.trim().toLowerCase().replace(/\s+/g, ' ').replace(/^please /, '').replace(/[.?]$/, '')
  goal = goal.replace(/^can you /, '')
  for (const [task, pattern] of Object.entries(discovery)) {
    if (pattern.test(goal)) return {task, hours:600, cap:null, strict:false}
  }
  if (/\breliab(?:le|ility)\b/.test(goal)) {
    const error = Error('Does reliable mean verified prices or provider uptime? I can check prices for two fictional GPU plans only. For a price check, remove “reliable” and keep your hours and limit.')
    const suggestion = goal.replace(/^(find (?:me )?(?:the )?(?:cheapest|cheaper) )reliable /, '$1')
    if (suggestion !== goal && !/\breliab(?:le|ility)\b/.test(suggestion)) {
      try { parseGoal(suggestion); error.suggestion = suggestion } catch { /* Never propose a partial request. */ }
    }
    throw error
  }
  goal = goal.replace(/\. verify the prices before recommending anything$/, '')
  const changing = followUp.test(goal) || goal.endsWith(' instead')
  goal = goal.replace(followUp,'').replace(/ instead$/,'')
  const budget = goal.match(limit)
  const amount = goal.match(amountOnly)
  if (budget || amount) goal = goal.slice(0,(budget || amount).index)
  const quantity = goal.replace(comparison,'').replace(/^i need /,'').match(duration)
  if ((!quantity && (goal || !(budget || amount))) || Number(quantity?.[1]) > 744)
    throw Error('Use one task with 1 to 744 whole GPU hours and an optional USD limit, such as “Compare GPU plans for 600 hours under $350”.')
  const standalone = !changing && (comparison.test(goal) || goal.includes('gpu'))
  const previous = standalone ? null : previousGPU(previousGoal)
  const hours = quantity ? Number(quantity[1]) : previous.hours
  let cap = previous?.cap ?? null, strict = previous?.strict ?? false
  if (budget || amount) {
    const [dollars, cents = ''] = budget ? budget.slice(2) : amount.slice(1)
    cap = Number(dollars + cents.padEnd(2, '0'))
    checkCents(cap)
    if (budget) strict = ['under','below','less than'].includes(budget[1])
  }
  return {task:'gpu', hours, cap, strict}
}

const money = cents => '$' + Math.floor(cents / 100) + '.' + String(cents % 100).padStart(2, '0')

export function decide({aCents,bCents}, cap = null, strict = false) {
  checkCents(aCents)
  checkCents(bCents)
  const price = Math.min(aCents,bCents)
  if (cap !== null) {
    checkCents(cap)
    if (strict ? price >= cap : price > cap) {
      return {winner:null, answer:'Neither plan costs ' + (strict ? 'under ' : 'at most ') + money(cap) + '. The lowest total is ' + money(price) + '.'}
    }
  }
  if (aCents === bCents) return {winner:'Tie', answer:'Both plans cost ' + money(price) + '.'}
  const winner = price === aCents ? 'Aurora' : 'Orbit'
  return {winner, answer:winner + ' costs ' + money(price) + ', saving ' + money(Math.abs(aCents-bCents)) + '.'}
}

export function chooseRoute({peer,local,prefer}) {
  // Minimize extra peer graph loads and maximize cross-origin audit coverage.
  // Loads are a proxy for overhead. Neither route promises a specific latency.
  const routes = [
    {route:'peer', available:peer, loads:1, audit:1},
    {route:'local', available:local, loads:0, audit:0}
  ].filter(r => r.available === true)
  if (!routes.length) return {route:null, reason:'No eligible route is available.'}
  const frontier = routes.filter(r => !routes.some(s =>
    s.loads <= r.loads && s.audit >= r.audit && (s.loads < r.loads || s.audit > r.audit)))
  const [best] = frontier.sort((a,b) => prefer === 'audit' ? b.audit - a.audit : a.loads - b.loads)
  const reason = frontier.length === 1
    ? 'Only the ' + best.route + ' route is available.'
    : best.route === 'peer'
      ? 'Peer adds a separately hosted auditor graph. Local skips that load. Audit coverage takes priority.'
      : 'Local skips the peer graph load. Speed takes priority over the additional audit.'
  return {route:best.route, reason}
}
