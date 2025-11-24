const game = require('../../lib/gameState');

export default function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { item } = req.body || {};
  const allowed = ['wolf', 'sheep', 'cabbage', 'none'];
  if (!allowed.includes(item)) {
    return res.status(400).json({ error: '这个伙伴还没准备好登船' });
  }

  const result = game.move(item);
  if (result.error) {
    return res.status(400).json({ error: result.error, state: result.state });
  }

  return res.status(200).json(result.state);
}
