import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';

const ICONS = {
  farmer: '/images/farmer.svg',
  wolf: '/images/wolf.svg',
  sheep: '/images/sheep.svg',
  cabbage: '/images/cabbage.svg'
};

const FEATURE_CARDS = [
  { title: '童趣美术', desc: '把经典逻辑题做成卡通世界，小朋友更爱玩。' },
  { title: '最短路径', desc: '每一步都给出最优提示，走对更有成就感。' },
  { title: '亲子协作', desc: '家长可以一起指导，让推理训练更有温度。' }
];

export default function Landing() {
  const router = useRouter();
  const [bestScore, setBestScore] = useState(null);
  const [sessions, setSessions] = useState(0);
  const [lastTime, setLastTime] = useState(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const b = window.localStorage.getItem('rc-best');
    const s = window.localStorage.getItem('rc-sessions');
    const t = window.localStorage.getItem('rc-last-time');
    if (b) setBestScore(Number(b));
    if (s) setSessions(Number(s));
    if (t) setLastTime(Number(t));
  }, []);

  return (
    <div className="container landing-stage">
      <div className="landing-hero">
        <div>
          <p className="eyebrow">RIVER CREW CLUB</p>
          <h1>农夫带狼、羊和菜过河</h1>
          <p className="hero-desc">在轻松有趣的冒险中学习最短路径与逻辑推理。</p>
          <div className="hero-cta">
            <button className="start-btn" onClick={() => router.push('/game')}>开始游戏</button>
          </div>
        </div>
        <div className="mini-crew">
          {['farmer', 'sheep', 'wolf', 'cabbage'].map((key) => (
            <div key={key} className="mini-crew-card">
              <img src={ICONS[key]} alt={key} />
            </div>
          ))}
        </div>
      </div>

      <div className="leaderboard-grid">
        <div className="leaderboard-card"><p>最佳步数</p><strong>{bestScore ?? '--'}</strong></div>
        <div className="leaderboard-card"><p>上次用时</p><strong>{lastTime != null ? `${String(Math.floor(lastTime/60)).padStart(2,'0')}:${String(lastTime%60).padStart(2,'0')}` : '--:--'}</strong></div>
        <div className="leaderboard-card"><p>挑战次数</p><strong>{sessions}</strong></div>
      </div>

      <section className="feature-section intro">
        <h2>有趣玩法亮点</h2>
        <div className="feature-grid">
          {FEATURE_CARDS.map((card) => (
            <article className="feature-card" key={card.title}>
              <h3>{card.title}</h3>
              <p>{card.desc}</p>
            </article>
          ))}
        </div>
      </section>

      <div className="landing-note">点击“开始游戏”，进入全屏冒险吧！</div>
    </div>
  );
}
