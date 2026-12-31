import {cities} from './services.mjs'

// Match the complete request. Never discard an unknown instruction or price qualifier.
const discovery = {
  weather: new RegExp('^(?:(?:check|show|find|get|what is) (?:the )?)?weather(?: (?:in|for) (' + cities.join('|') + '))?(?: today)?$', 'i'),
  events: /^(?:(?:find|show|list|check) )?(?:upcoming |esp |hackathon )?events$/,
  resources: /^(?:(?:find|show|list|check) )?(?:learning |developer |esp |hackathon )?resources$/
}
const comparison = /^(?:compare (?:the )?(?:gpu )?(?:plans|offers|prices|costs)|which (?:gpu )?plan (?:costs less|is cheaper)|find (?:me )?(?:the )?(?:cheapest|cheaper) (?:gpu )?(?:plan|provider|compute)) for /
const limit = /,? (under|below|less than|at most|up to|within|no more than) \$([0-9]+)(?:\.([0-9]{1,2}))?$/

function checkCents(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Use a nonnegative USD amount in whole cents.')
}

export function parseGoal(text) {
  if (typeof text !== 'string' || text.length > 256) throw new Error('Enter one short task.')
  let goal = text.trim().toLowerCase().replace(/\s+/g, ' ').replace(/^please /, '').replace(/[.?]$/, '')
  goal=goal.replace(/\. verify the prices before recommending anything$/, '')
  for (const [task, pattern] of Object.entries(discovery)) {
    if (pattern.test(goal)) return {task, hours:600, cap:null, strict:false}
  }
  let cap = null, strict = false
  const budget = goal.match(limit)
  if (budget) {
    cap = Number(budget[2] + (budget[3] ?? '').padEnd(2, '0'))
    checkCents(cap)
    strict = ['under','below','less than'].includes(budget[1])
    goal = goal.slice(0, budget.index)
  }
  const duration = goal.replace(comparison, '').match(/^([1-9]\d{0,2}) ?(?:gpu[ -])?(?:hours?|hrs?|h)$/)
  if (!duration || +duration[1] > 744 || (!comparison.test(goal) && !goal.includes('gpu'))) {
    throw new Error('Use one task, such as “Compare GPU plans for 600 hours under $350”. Choose 1 to 744 whole hours.')
  }
  return {task:'gpu', hours:Number(duration[1]), cap, strict}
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
