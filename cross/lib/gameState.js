const initialState = {
  farmer: 'left',
  boat: 'left',
  wolf: 'left',
  sheep: 'left',
  cabbage: 'left'
};

let state = JSON.parse(JSON.stringify(initialState));

function getState() {
  return { ...state };
}

function resetState() {
  state = JSON.parse(JSON.stringify(initialState));
  return getState();
}

function move(item) {
  const allowed = ['wolf', 'sheep', 'cabbage', 'none'];
  if (!allowed.includes(item)) {
    return { error: '这个动作小船不认识哦', state: getState() };
  }

  const prev = { ...state };

  if (item !== 'none' && state[item] !== state.farmer) {
    return { error: '只能带同一岸边的小伙伴一起上船', state: getState() };
  }

  const newSide = state.farmer === 'left' ? 'right' : 'left';
  state.farmer = newSide;
  state.boat = newSide;

  if (item !== 'none') {
    state[item] = newSide;
  }

  const unattendedSide = state.farmer === 'left' ? 'right' : 'left';

  if (state.wolf === unattendedSide && state.sheep === unattendedSide) {
    state = prev;
    return { error: '糟糕！没有农夫看着时，狼会偷偷咬小羊', state: getState() };
  }

  if (state.sheep === unattendedSide && state.cabbage === unattendedSide) {
    state = prev;
    return { error: '不好啦！小羊会把白菜吃光光', state: getState() };
  }

  return { state: getState() };
}

module.exports = {
  getState,
  resetState,
  move
};

