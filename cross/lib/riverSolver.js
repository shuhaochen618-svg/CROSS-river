const ENTITIES = ['farmer', 'wolf', 'sheep', 'cabbage'];

export const INITIAL_STATE = {
  farmer: 'left',
  boat: 'left',
  wolf: 'left',
  sheep: 'left',
  cabbage: 'left'
};

export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

export function validateState(state) {
  if (!state) return false;
  const unattended = state.farmer === 'left' ? 'right' : 'left';
  if (state.wolf === unattended && state.sheep === unattended) return false;
  if (state.sheep === unattended && state.cabbage === unattended) return false;
  return true;
}

export function simulateMove(state, move) {
  if (!state) return null;
  if (move !== 'none' && state[move] !== state.farmer) return null;
  const next = cloneState(state);
  const newSide = state.farmer === 'left' ? 'right' : 'left';
  next.farmer = newSide;
  next.boat = newSide;
  if (move !== 'none') next[move] = newSide;
  return validateState(next) ? next : null;
}

export function isGoal(state) {
  if (!state) return false;
  return ENTITIES.every((key) => state[key] === 'right');
}

export function stepSignature(state) {
  return ENTITIES.map((key) => state[key]?.[0] || '').join('');
}

export function findShortestPath(current) {
  if (!current) return null;
  const queue = [{ state: cloneState(current), path: [] }];
  const visited = new Set([stepSignature(current)]);
  while (queue.length) {
    const node = queue.shift();
    if (isGoal(node.state)) return { path: node.path };
    for (const move of ['sheep', 'wolf', 'cabbage', 'none']) {
      const next = simulateMove(node.state, move);
      if (!next) continue;
      const key = stepSignature(next);
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push({ state: next, path: [...node.path, move] });
    }
  }
  return null;
}

export function findHintMove(current) {
  const info = findShortestPath(current);
  return info?.path?.[0] || null;
}

export function generateDemoSequence(state = INITIAL_STATE) {
  const info = findShortestPath(state) || { path: [] };
  const snapshots = [{ step: 0, state: cloneState(state) }];
  let cursor = cloneState(state);
  info.path.forEach((move, idx) => {
    const next = simulateMove(cursor, move);
    if (next) {
      snapshots.push({
        step: idx + 1,
        move,
        state: cloneState(next)
      });
      cursor = next;
    }
  });
  return {
    initial: cloneState(state),
    steps: info.path,
    snapshots
  };
}
