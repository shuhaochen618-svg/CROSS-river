const fs = require('fs');
const path = require('path');

export default function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const adsDir = path.join(process.cwd(), 'public', 'ads');
    if (!fs.existsSync(adsDir)) {
      return res.status(200).json({ videos: [], banners: [] });
    }
    const files = fs.readdirSync(adsDir);
    const videos = [];
    const banners = [];
    for (const f of files) {
      const lower = f.toLowerCase();
      if (lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.ogg')) videos.push(f);
      else if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.svg') || lower.endsWith('.gif')) banners.push(f);
    }
    return res.status(200).json({ videos, banners });
  } catch (err) {
    return res.status(500).json({ error: '读取广告列表失败', detail: err.message });
  }
}
