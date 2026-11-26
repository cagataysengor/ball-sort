// Strings store each tube from bottom to top. A sorted key merges tube permutations.
const boardKey = tubes => [...tubes].sort().join("|");
const colorOrders = ["ABC", "ACB", "BAC", "BCA", "CAB", "CBA"];

const fourColorOrders = colorOrders.flatMap(order =>
  Array.from({length:4}, (_,i)=>order.slice(0,i)+"D"+order.slice(i))
);

function patternKey(tubes) {
  if (tubes.length === 5) {
    return fourColorOrders.map(order => boardKey(tubes.map(tube =>
      [...tube].map(ball => order["ABCD".indexOf(ball)]).join("")
    ))).sort()[0];
  }
  return colorOrders.map(order => boardKey(tubes.map(tube =>
    [...tube].map(ball => order["ABC".indexOf(ball)]).join("")
  ))).sort()[0];
}

function canMove(tubes, from, to) {
  const source = tubes[from], target = tubes[to];
  return from !== to && source.length > 0 && target.length < 3 &&
    (!target.length || target.at(-1) === source.at(-1));
}

function transfer(tubes, from, to) {
  const next = [...tubes];
  next[to] += next[from].at(-1);
  next[from] = next[from].slice(0, -1);
  return next;
}

function isSolved(tubes) {
  return tubes.every(t => !t || t.length === 3 && [...t].every(ball => ball === t[0]));
}

function initialBudget(shortest) {
  return shortest + 3;
}

function hasValidLayout(tubes) {
  if (!Array.isArray(tubes) || ![4, 5].includes(tubes.length)) return false;
  const colours = "ABCD".slice(0, tubes.length - 1);
  const counts = Object.fromEntries([...colours].map(c => [c, 0]));
  for (const tube of tubes) {
    if (typeof tube !== "string" || tube.length > 3) return false;
    for (const ball of tube) {
      if (!colours.includes(ball)) return false;
      counts[ball]++;
    }
  }
  return Object.values(counts).every(count => count === 3);
}

// Follow decreasing BFS distances on the actual tube order used by the player.
function validatePuzzle(tubes, budget, distances, expected) {
  if (!hasValidLayout(tubes) || isSolved(tubes)) return {ok:false, reason:"layout"};
  if (!Number.isSafeInteger(budget) || budget < 0) return {ok:false, reason:"budget"};
  const shortest = distances.get(patternKey(tubes));
  if (!Number.isSafeInteger(shortest) || shortest < 1 || shortest !== expected) {
    return {ok:false, reason:"distance"};
  }
  if (shortest > budget) return {ok:false, reason:"limit", shortest, budget};
  let state = tubes;
  const moves = [];
  for (let left = shortest; left > 0; left--) {
    let next = null;
    for (let from = 0; from < state.length && !next; from++) {
      for (let to = 0; to < state.length; to++) {
        if (!canMove(state, from, to)) continue;
        const candidate = transfer(state, from, to);
        if (distances.get(patternKey(candidate)) !== left - 1) continue;
        moves.push({from, to, ball:state[from].at(-1)});
        next = candidate;
        break;
      }
    }
    if (!next) return {ok:false, reason:"path"};
    state = next;
  }
  if (!isSolved(state)) return {ok:false, reason:"goal"};
  return {ok:true, budget, shortest, moves};
}

function* predecessors(state) {
  for (let to = 0; to < state.length; to++) {
    if (!state[to]) continue;
    for (let from = 0; from < state.length; from++) {
      if (from === to || state[from].length === 3) continue;
      const previous = transfer(state, to, from);
      if (canMove(previous, from, to)) yield previous;
    }
  }
}

function solutionDistances(goal=["", "AAA", "BBB", "CCC"], keyOf=boardKey) {
  const queue = [goal];
  const distances = new Map([[keyOf(goal), 0]]);
  for (let head = 0; head < queue.length; head++) {
    const state = queue[head];
    const distance = distances.get(keyOf(state));
    for (const previous of predecessors(state)) {
      const key = keyOf(previous);
      if (distances.has(key)) continue;
      distances.set(key, distance + 1);
      queue.push(previous);
    }
  }
  return distances;
}

function shuffled(values) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function hardness(distance) {
  return 100 / (1 + Math.exp((6 - distance) / 3));
}

function openingChoices(tubes, budget, distances, keyOf=boardKey) {
  let viable = 0, total = 0;
  for (let from = 0; from < tubes.length; from++) {
    for (let to = 0; to < tubes.length; to++) {
      if (!canMove(tubes, from, to)) continue;
      total++;
      const steps = distances.get(keyOf(transfer(tubes, from, to)));
      if (steps !== undefined && steps <= budget - 1) viable++;
    }
  }
  return {viable, total};
}

class LevelGenerator {
  constructor(fixedLevels) {
    const reserved=new Set(fixedLevels.filter(([tubes])=>hasValidLayout(tubes)).map(([tubes])=>patternKey(tubes)));
    this.distances=new Map();
    this.groups=[];
    for(const group of puzzleCatalogue){
      for(const key of group.patterns)this.distances.set(key,group.shortest);
      if(group.shortest>0){
        this.groups.push({...group, patterns:group.patterns.filter(key=>!reserved.has(key))});
      }
    }
  }

  generate(target, allowFour=true) {
    // A rejected pattern has already been removed. Try another until the pool is empty.
    while (true) {
      const candidate = this.drawCandidate(target, allowFour);
      if (!candidate) return null;
      const {tubes, shortest} = candidate;
      const proof = validatePuzzle(tubes, initialBudget(shortest), this.distances, shortest);
      if (proof.ok) {
        return {...candidate, proof, openings:openingChoices(tubes, proof.budget, this.distances, patternKey)};
      }
    }
  }

  drawCandidate(target, allowFour) {
    const available=this.groups.filter(g=>g.patterns.length && (allowFour || g.colours===3));
    if(!available.length)return null;
    let eligible=available.filter(g=>Math.abs(g.score-target)<=5);
    if(!eligible.length){
      const closest=Math.min(...available.map(g=>Math.abs(g.score-target)));
      eligible=available.filter(g=>Math.abs(g.score-target)===closest);
    }

    const threeColour=eligible.filter(g=>g.colours===3);
    if(threeColour.length)eligible=threeColour;

    // Sample individual boards uniformly, even when their score groups differ in size.
    const total=eligible.reduce((n,g)=>n+g.patterns.length,0);
    let index=Math.floor(Math.random()*total);
    for(const group of eligible){
      const keys=group.patterns;
      if(index>=keys.length){index-=keys.length;continue;}
      const pattern=keys[index];
      keys[index]=keys[keys.length-1];
      keys.pop();
      const tubes=shuffled(pattern.split("|"));
      const {shortest,score}=group;
      return {tubes, shortest, score, target, error:Math.abs(score-target), pattern};
    }
  }
}
