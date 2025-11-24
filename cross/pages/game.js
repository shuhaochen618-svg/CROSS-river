import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import axios from 'axios';
import { findHintMove, findShortestPath, isGoal } from '../lib/riverSolver';

const ICONS = {
  farmer: '/images/farmer.svg',
  wolf: '/images/wolf.svg',
  sheep: '/images/sheep.svg',
  cabbage: '/images/cabbage.svg',
  boat: '/images/boat-wood.svg'
};

const LABELS = {
  farmer: '船长爷爷',
  wolf: '大灰狼',
  sheep: '小绵羊',
  cabbage: '超级白菜'
};

const CONTROL_ITEMS = [
  { key: 'sheep', label: '抱抱小羊', icon: ICONS.sheep },
  { key: 'wolf', label: '牵着大灰狼', icon: ICONS.wolf },
  { key: 'cabbage', label: '背起菜篮子', icon: ICONS.cabbage },
  { key: 'none', label: '空船调头', icon: ICONS.boat, secondary: true }
];

const CHARACTER_POSITIONS = {
  left: {
    farmer: { top: '40%', left: '6%' },
    wolf: { top: '55%', left: '4%' },
    sheep: { top: '70%', left: '6%' },
    cabbage: { top: '86%', left: '8%' }
  },
  right: {
    farmer: { top: '40%', left: '94%' },
    wolf: { top: '55%', left: '96%' },
    sheep: { top: '70%', left: '94%' },
    cabbage: { top: '86%', left: '92%' }
  }
};

const MOVE_TEXT = {
  sheep: '抱抱小羊',
  wolf: '牵着大灰狼',
  cabbage: '背起菜篮子',
  none: '空船调头'
};

const SAIL_DURATION = 1600;
const LEADERBOARD_LIMIT = 20;

function CharacterSprite({ id, side }) {
  if (!side) return null;
  const style = CHARACTER_POSITIONS[side][id];
  return (
    <div className={`character-sprite ${id} ${side}`} style={style}>
      <img src={ICONS[id]} alt={LABELS[id]} />
      <span>{LABELS[id]}</span>
    </div>
  );
}

function formatTime(value) {
  if (value == null) return '--:--';
  const seconds = Math.max(0, value);
  const mins = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const secs = Math.floor(seconds % 60)
    .toString()
    .padStart(2, '0');
  return `${mins}:${secs}`;
}

export default function GamePage() {
  const router = useRouter();
  const [state, setState] = useState(null);
  const [visualState, setVisualState] = useState(null);
  const [message, setMessage] = useState('');
  const [messageTone, setMessageTone] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [steps, setSteps] = useState(0);
  const [moveStack, setMoveStack] = useState([]);
  const [confetti, setConfetti] = useState([]);
  const [hint, setHint] = useState('');
  const [bestScore, setBestScore] = useState(null);
  const [bestTime, setBestTime] = useState(null);
  const [sessions, setSessions] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [lastTime, setLastTime] = useState(null);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isSailing, setIsSailing] = useState(false);
  const [nextBestMove, setNextBestMove] = useState(null);
  const [optimalRemaining, setOptimalRemaining] = useState(null);
  const [optimalTotal, setOptimalTotal] = useState(null);
  const [optimalStatus, setOptimalStatus] = useState('');
  const [optimalPath, setOptimalPath] = useState([]);
  const [showOptimalModal, setShowOptimalModal] = useState(false);
  const [showVictoryModal, setShowVictoryModal] = useState(false);
  const [victoryStats, setVictoryStats] = useState(null);
  const [playerName, setPlayerName] = useState('');
  const [leaderboard, setLeaderboard] = useState([]);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showAd, setShowAd] = useState(false);
  const [adCountdown, setAdCountdown] = useState(0);
  const [adType, setAdType] = useState('video');
  const [adFile, setAdFile] = useState(null);
  const [pendingVictoryAfterAd, setPendingVictoryAfterAd] = useState(false);
  const [lastSubmittedId, setLastSubmittedId] = useState(null);
  const [draggingItem, setDraggingItem] = useState(null);
  const timerRef = useRef(null);
  const startRef = useRef(Date.now());
  const sailTimerRef = useRef(null);
  const visualTimerRef = useRef(null);

  useEffect(() => {
    fetchState();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const best = window.localStorage.getItem('rc-best');
    const played = window.localStorage.getItem('rc-sessions');
    const fastest = window.localStorage.getItem('rc-best-time');
    const last = window.localStorage.getItem('rc-last-time');
    const board = window.localStorage.getItem('rc-leaderboard');
    if (best) setBestScore(Number(best));
    if (played) setSessions(Number(played));
    if (fastest) setBestTime(Number(fastest));
    if (last) setLastTime(Number(last));
    if (board) {
      try {
        const parsed = JSON.parse(board);
        if (Array.isArray(parsed)) setLeaderboard(parsed);
      } catch {
        // ignore JSON error
      }
    }
  }, []);

  useEffect(
    () => () => {
      stopTimer();
      stopSailing();
      if (visualTimerRef.current) {
        clearTimeout(visualTimerRef.current);
      }
    },
    []
  );

  useEffect(() => {
    if (!showAd || adCountdown <= 0) return undefined;
    const id = setTimeout(() => setAdCountdown((prev) => Math.max(prev - 1, 0)), 1000);
    return () => clearTimeout(id);
  }, [showAd, adCountdown]);

  const controlsLocked = loading || isSailing || showVictoryModal || showAd || showOptimalModal;
  const renderState = visualState || state;

  function speak(text) {
    if (!voiceEnabled || typeof window === 'undefined') return;
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-CN';
    synth.speak(utter);
  }

  function addHistoryEntry(entry) {
    setHistory((prev) => [entry, ...prev].slice(0, 40));
  }

  function applyVisualState(next, delay = 0) {
    if (visualTimerRef.current) {
      clearTimeout(visualTimerRef.current);
      visualTimerRef.current = null;
    }
    if (!next) {
      setVisualState(null);
      return;
    }
    if (delay <= 0) {
      setVisualState(next);
      return;
    }
    visualTimerRef.current = setTimeout(() => {
      setVisualState(next);
      visualTimerRef.current = null;
    }, delay);
  }

  async function fetchState() {
    try {
      const res = await axios.get('/api/get_state');
      setState(res.data);
      applyVisualState(res.data);
      setMessage('');
      setMessageTone('');
      resetTracking();
      stopSailing();
      updateOptimalGuidance(res.data, 0);
    } catch {
      setMessage('糟糕，初始化小船失败，请刷新再试！');
      setMessageTone('error');
    }
  }

  function resetTracking() {
    setSteps(0);
    setMoveStack([]);
    setHint('');
    setHistory([]);
    setElapsed(0);
    setShowVictoryModal(false);
    setVictoryStats(null);
    setPlayerName('');
    setShowAd(false);
    setAdCountdown(0);
    setOptimalStatus('');
    startTimer();
  }

  function startTimer() {
    stopTimer();
    startRef.current = Date.now();
    setElapsed(0);
    timerRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startRef.current) / 1000));
    }, 1000);
  }

  function stopTimer() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function stopSailing() {
    if (sailTimerRef.current) {
      clearTimeout(sailTimerRef.current);
      sailTimerRef.current = null;
    }
    setIsSailing(false);
  }

  function triggerSailing() {
    stopSailing();
    setIsSailing(true);
    sailTimerRef.current = setTimeout(() => {
      setIsSailing(false);
      sailTimerRef.current = null;
    }, SAIL_DURATION);
  }

  function updateOptimalGuidance(currentState, takenSteps) {
    if (!currentState) {
      setNextBestMove(null);
      setOptimalRemaining(null);
      setOptimalTotal(null);
      setOptimalStatus('');
      setOptimalPath([]);
      return;
    }
    const info = findShortestPath(currentState);
    if (!info) {
      setNextBestMove(null);
      setOptimalRemaining(null);
      setOptimalTotal(null);
      setOptimalPath([]);
      setOptimalStatus('这个状态无法到达终点，需要重新规划。');
      return;
    }
    setNextBestMove(info.path[0] || null);
    setOptimalRemaining(info.path.length);
    setOptimalTotal(typeof takenSteps === 'number' ? takenSteps + info.path.length : null);
    setOptimalPath(info.path);
    if (info.path.length === 0) {
      setOptimalStatus('终点就在眼前，再带最后一位伙伴吧！');
    } else {
      setOptimalStatus('');
    }
  }

  // startAdBreak: optionally pass { type, seconds, file }
  // If file is not provided, will fetch /api/list_ads and pick a random file from public/ads
  async function startAdBreak(options = {}) {
    const requestedType = options.type || null;
    let type = requestedType;
    let file = options.file || null;

    if (!file) {
      try {
        const res = await axios.get('/api/list_ads');
        const { videos = [], banners = [] } = res.data || {};
        // decide type if not provided
        if (!type) type = Math.random() > 0.5 ? 'video' : 'banner';

        if (type === 'video' && videos.length) {
          file = `/ads/${videos[Math.floor(Math.random() * videos.length)]}`;
        } else if (type === 'banner' && banners.length) {
          file = `/ads/${banners[Math.floor(Math.random() * banners.length)]}`;
        } else if (videos.length) {
          // fallback to any available
          file = `/ads/${videos[Math.floor(Math.random() * videos.length)]}`;
          type = 'video';
        } else if (banners.length) {
          file = `/ads/${banners[Math.floor(Math.random() * banners.length)]}`;
          type = 'banner';
        } else {
          setMessage('当前没有可用广告素材');
          setMessageTone('info');
          return false;
        }
      } catch (err) {
        setMessage('获取广告列表失败');
        setMessageTone('error');
        return false;
      }
    }

    setAdType(type);
    setAdFile(file || null);
    setAdCountdown(typeof options.seconds === 'number' ? options.seconds : type === 'video' ? 6 : 4);
    setShowAd(true);
    return true;
  }


  function closeAd() {
    setShowAd(false);
    setAdCountdown(0);
  }

  // When ad is closed, if we were holding victory modal until after ad, show it now
  function handleAdClosed() {
    setShowAd(false);
    setAdCountdown(0);
    if (pendingVictoryAfterAd) {
      setPendingVictoryAfterAd(false);
      setShowVictoryModal(true);
    }
  }

  function saveLeaderboardEntry(name, stats) {
    const entry = {
      id: Date.now(),
      name: name?.trim() || '神秘小船长',
      steps: stats.steps,
      seconds: stats.seconds,
      createdAt: new Date().toISOString()
    };
    const updated = [...leaderboard, entry]
      .sort((a, b) => (a.steps !== b.steps ? a.steps - b.steps : a.seconds - b.seconds))
      .slice(0, LEADERBOARD_LIMIT);
    setLeaderboard(updated);
    setLastSubmittedId(entry.id);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('rc-leaderboard', JSON.stringify(updated));
    }
    return entry;
  }

  function handleLeaderboardSubmit() {
    if (!victoryStats) {
      setShowVictoryModal(false);
      startAdBreak();
      return;
    }
    saveLeaderboardEntry(playerName, victoryStats);
    setPlayerName('');
    setVictoryStats(null);
    setShowVictoryModal(false);
    startAdBreak();
  }

  function handleSkipLeaderboard() {
    setShowVictoryModal(false);
    setVictoryStats(null);
    setPlayerName('');
    startAdBreak();
  }

  function handleShowOptimalSteps() {
    if (optimalPath && optimalPath.length) {
      setShowOptimalModal(true);
    } else {
      setHint('当前没有可展示的最优路线。');
    }
  }

  function handlePlayNextOptimal() {
    if (!nextBestMove) {
      setHint('已经抵达终点，或需要先重置。');
      return;
    }
    doMove(nextBestMove);
  }

  function handleDragStart(event, key) {
    if (controlsLocked) return;
    event.dataTransfer.setData('text/plain', key);
    setDraggingItem(key);
  }

  function handleDragEnd() {
    setDraggingItem(null);
  }

  function handleDrop(event) {
    event.preventDefault();
    if (controlsLocked) return;
    const key = event.dataTransfer.getData('text/plain') || draggingItem;
    setDraggingItem(null);
    if (key && key !== 'reset') {
      doMove(key);
    }
  }

  async function rebuildHistoryViaMoves(moves) {
    const entries = [];
    let replayState = null;
    for (let i = 0; i < moves.length; i += 1) {
      const move = moves[i];
      const res = await axios.post(
        '/api/move',
        { item: move },
        { headers: { 'Content-Type': 'application/json' } }
      );
      replayState = res.data;
      entries.unshift({
        id: `replay-${Date.now()}-${i}`,
        step: i + 1,
        action: MOVE_TEXT[move] || '移动',
        destination: replayState.boat === 'left' ? '左岸' : '右岸',
        icon: ICONS[move === 'none' ? 'boat' : move]
      });
    }
    return { replayState, entries };
  }

  async function handleUndo() {
    if (!moveStack.length || loading) return;
    setLoading(true);
    try {
      await axios.post('/api/reset');
      const keptMoves = moveStack.slice(0, -1);
      const { replayState, entries } = await rebuildHistoryViaMoves(keptMoves);
      const latestState = replayState || (await axios.get('/api/get_state')).data;
      setState(latestState);
      applyVisualState(latestState);
      setSteps(keptMoves.length);
      setMoveStack(keptMoves);
      setHistory(entries);
      updateOptimalGuidance(latestState, keptMoves.length);
      setMessage('已撤回上一船行动');
      setMessageTone('info');
    } catch (err) {
      setMessage('撤回失败，请稍后再试');
      setMessageTone('error');
    } finally {
      setLoading(false);
    }
  }

  async function doMove(item) {
    if (!state || controlsLocked) return;
    setLoading(true);
    const followedOptimal = nextBestMove ? item === nextBestMove : null;
    try {
      const res = await axios.post(
        '/api/move',
        { item },
        { headers: { 'Content-Type': 'application/json' } }
      );
      const nextState = res.data;
      const nextSteps = steps + 1;
      const destination = nextState.boat === 'left' ? '左岸' : '右岸';
      const iconKey = item === 'none' ? 'boat' : item;
      addHistoryEntry({
        id: `${Date.now()}-${item}`,
        step: nextSteps,
        action: MOVE_TEXT[item] || '移动',
        destination,
        icon: ICONS[iconKey]
      });
      setState(nextState);
      applyVisualState(nextState, SAIL_DURATION);
      setSteps(nextSteps);
      setMoveStack((prev) => [...prev, item]);
      setHint('');
      if (followedOptimal === true) {
        setMessage('太棒啦！你一直在最短路径上前进！');
        setMessageTone('ok');
        setOptimalStatus('保持最优航线，超棒！');
      } else if (followedOptimal === false) {
        setMessage('安全抵达，但这不是最短路径，试试提示吧~');
        setMessageTone('info');
        setOptimalStatus('当前路线比最优多绕了一点点。');
      } else {
        setMessage('');
        setMessageTone('');
      }
      triggerSailing();
      updateOptimalGuidance(nextState, nextSteps);
      if (isGoal(nextState)) {
        handleVictory(nextSteps);
        launchConfetti();
      }
    } catch (err) {
      const apiError = err.response?.data?.error || '小船遇到小故障，请再试一次。';
      setMessage(apiError);
      setMessageTone('error');
      if (err.response?.data?.state) {
        setState(err.response.data.state);
        applyVisualState(err.response.data.state);
        updateOptimalGuidance(err.response.data.state, steps);
      }
      stopSailing();
    } finally {
      setLoading(false);
    }
  }

  function handleVictory(stepCount) {
    const victoryText = '挑战成功！全员都安全靠岸啦！';
    setMessage(victoryText);
    setMessageTone('ok');
    setHint('快和伙伴们击掌庆祝吧！');
    setOptimalStatus('最优航线教学完成！');
    speak(victoryText);
    stopTimer();
    stopSailing();
    setVictoryStats({ steps: stepCount, seconds: elapsed });
    setPlayerName('');
    setShowVictoryModal(true);
    addHistoryEntry({
      id: `victory-${Date.now()}`,
      step: stepCount,
      action: '🎉 挑战成功',
      destination: `耗时 ${formatTime(elapsed)} · 步数 ${stepCount}`,
      icon: ICONS.farmer
    });
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('rc-last-time', String(elapsed));
      setLastTime(elapsed);
      setSessions((prev) => {
        const next = prev + 1;
        window.localStorage.setItem('rc-sessions', String(next));
        return next;
      });
      setBestScore((prev) => {
        if (!prev || stepCount < prev) {
          window.localStorage.setItem('rc-best', String(stepCount));
          return stepCount;
        }
        return prev;
      });
      setBestTime((prev) => {
        if (!prev || elapsed < prev) {
          window.localStorage.setItem('rc-best-time', String(elapsed));
          return elapsed;
        }
        return prev;
      });
    }
  }

  async function doReset() {
    setLoading(true);
    try {
      const res = await axios.post('/api/reset');
      setState(res.data);
      applyVisualState(res.data);
      setMessage('新的航程开始啦！谁先上船呢？');
      setMessageTone('ok');
      speak('新的航程开始啦，小船长准备出发！');
      resetTracking();
      stopSailing();
      updateOptimalGuidance(res.data, 0);
    } catch {
      setMessage('重置失败，请再点一次。');
      setMessageTone('error');
    } finally {
      setLoading(false);
    }
  }

  function handleHintRequest() {
    if (!state) return;
    if (isGoal(state)) {
      setHint('已经在终点啦，点击重新开局再玩一遍！');
      return;
    }
    const move = findHintMove(state);
    if (!move) {
      setHint('这个状态走不通哦，换个思路试试。');
      return;
    }
    const copy = MOVE_TEXT[move] || move;
    const tip = `魔法提示：下一步可以尝试「${copy}」~`;
    setHint(tip);
    speak(tip);
  }

  function launchConfetti() {
    const items = Array.from({ length: 30 }).map((_, idx) => ({
      id: Date.now() + idx,
      left: Math.random() * 100,
      bg: ['#f472b6', '#fcd34d', '#60a5fa', '#34d399', '#f97316'][Math.floor(Math.random() * 5)],
      delay: Math.random() * 300
    }));
    setConfetti(items);
    setTimeout(() => setConfetti([]), 2000);
  }

  if (!state) {
    return (
      <div className="container playing">
        <div className="sub">小船正在唤醒童话伙伴，请稍候...</div>
      </div>
    );
  }

  const stats = [
    { label: '当前步数', value: steps },
    { label: '本次用时', value: formatTime(elapsed) },
    { label: '最佳步数', value: bestScore ?? '--' },
    { label: '最快时间', value: formatTime(bestTime) },
    { label: '最短剩余', value: optimalRemaining != null ? `${optimalRemaining} 步` : '--' }
  ];
  const messageClass = message ? messageTone : '';

  return (
    <div className="container playing">
      {confetti.length > 0 && (
        <div className="celebration" aria-hidden>
          {confetti.map((piece) => (
            <span
              key={piece.id}
              className="confetti"
              style={{ left: `${piece.left}vw`, backgroundColor: piece.bg, animationDelay: `${piece.delay}ms` }}
            />
          ))}
        </div>
      )}

      {showVictoryModal && victoryStats && (
        <div className="modal-overlay">
          <div className="modal victory-modal">
            <h3>挑战成功</h3>
            <p>
              用时 <strong>{formatTime(victoryStats.seconds)}</strong> · 步数{' '}
              <strong>{victoryStats.steps}</strong>
            </p>
            <label htmlFor="player-name">输入名字加入排行榜</label>
            <input
              id="player-name"
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="例如：小土豆船长"
            />
            <div className="modal-actions">
              <button className="btn" type="button" onClick={handleLeaderboardSubmit}>
                提交成绩
              </button>
              <button className="text-btn" type="button" onClick={handleSkipLeaderboard}>
                稍后再说
              </button>
            </div>
          </div>
        </div>
      )}

      {showLeaderboard && (
        <div className="modal-overlay">
          <div className="modal leaderboard-modal">
            <div className="modal-head">
              <h3>小船长排行榜</h3>
              <button className="text-btn" type="button" onClick={() => setShowLeaderboard(false)}>
                关闭
              </button>
            </div>
            {leaderboard.length ? (
              <ol className="leaderboard-list">
                {leaderboard.map((entry) => (
                  <li key={entry.id} className={entry.id === lastSubmittedId ? 'latest' : ''}>
                    <span className="leader-name">{entry.name}</span>
                    <span className="leader-score">
                      {entry.steps} 步 · {formatTime(entry.seconds)}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="sub">暂时还没有记录，成为第一个小船长吧！</div>
            )}
          </div>
        </div>
      )}

      {showOptimalModal && (
        <div className="modal-overlay">
          <div className="modal optimal-modal">
            <div className="modal-head">
              <h3>最优路线预览</h3>
              <button className="text-btn" type="button" onClick={() => setShowOptimalModal(false)}>
                关闭
              </button>
            </div>
            {optimalPath.length ? (
              <ol className="leaderboard-list">
                {optimalPath.map((move, idx) => (
                  <li key={`${move}-${idx}`}>
                    <span className="leader-name">
                      第 {idx + 1} 步：{MOVE_TEXT[move] || move}
                    </span>
                    <span className="leader-score">带到 {idx % 2 === 0 ? '右岸' : '左岸'}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="sub">当前没有剩余路线。</div>
            )}
          </div>
        </div>
      )}

      {showAd && (
        <div className="modal-overlay ad-overlay" role="dialog" aria-modal="true">
          <div className="ad-card">
            {/* 视频广告或横幅广告 */}
            {adType === 'video' ? (
              <video
                src={adFile || '/ads/video.mp4'}
                autoPlay
                muted
                playsInline
                onEnded={() => {
                  // 视频播放结束后自动关闭广告
                  handleAdClosed();
                }}
                style={{ maxWidth: '100%', borderRadius: 8 }}
              />
            ) : (
              <img src={adFile || '/ads/banner1.svg'} alt="广告横幅" style={{ width: '100%', borderRadius: 8 }} />
            )}

            <p className="ad-copy">{adType === 'video' ? '精彩动画广告播放中...' : '童趣横幅展示中～'}</p>

            <div className="ad-countdown">倒计时 {adCountdown}s</div>

            <div className="ad-actions">
              <button className="btn secondary" type="button" onClick={handleAdClosed} disabled={adCountdown > 0}>
                {adCountdown > 0 ? `观看中 (${adCountdown}s)` : '继续冒险'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="game-header">
        <div className="top-actions">
          <button className="back-btn" type="button" onClick={() => router.push('/')}>
            ← 返回开场
          </button>
          <button className="back-btn secondary" type="button" onClick={() => router.push('/demo/algorithm')}>
            算法示例
          </button>
          <button className="back-btn secondary" type="button" onClick={() => setShowLeaderboard(true)}>
            排行榜
          </button>
          <button
            className={`btn tertiary ${voiceEnabled ? '' : 'muted'}`}
            type="button"
            onClick={() => setVoiceEnabled((prev) => !prev)}
          >
            {voiceEnabled ? '关闭播报' : '开启播报'}
          </button>
        </div>
        <div className="stats-row">
          {stats.map((item) => (
            <div key={item.label} className="stat-card">
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>
        {optimalRemaining != null && (
          <div className="optimal-banner">
            <strong>最优路线提示</strong>
            <span>
              {optimalTotal != null ? `理论最少 ${optimalTotal} 步 · ` : ''}还剩 {optimalRemaining} 步
            </span>
            {nextBestMove && <span>推荐下一步：{MOVE_TEXT[nextBestMove]}</span>}
            {optimalStatus && <span>{optimalStatus}</span>}
            <div className="optimal-actions">
              <button type="button" onClick={handleShowOptimalSteps} disabled={!optimalPath.length}>
                展示后续操作
              </button>
              <button type="button" onClick={handlePlayNextOptimal} disabled={!nextBestMove || controlsLocked}>
                执行下一步
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="scene-wrapper">
        <div className="scene-column">
          <div
            className={`scene ${draggingItem ? 'dragging' : ''}`}
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
          >
            <div className="sun" />
            <div className="cloud cloud-1" />
            <div className="cloud cloud-2" />
            <div className="river-shape" />
            <div className={`boat-sprite ${state.boat} ${isSailing ? 'sailing' : ''}`}>
              <img src={ICONS.boat} alt="木舟" />
            </div>
            {renderState &&
              Object.keys(LABELS).map((key) => (
                <CharacterSprite key={key} id={key} side={renderState[key]} />
              ))}
          </div>
        </div>

        <div className="control-column">
          <div className="control-panel">
            <h3>彩虹操作台</h3>
            <div className="control-grid">
              {CONTROL_ITEMS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`btn ${item.secondary ? 'secondary' : ''}`}
                  onClick={() => doMove(item.key)}
                  disabled={controlsLocked}
                  draggable={!controlsLocked}
                  onDragStart={(e) => handleDragStart(e, item.key)}
                  onDragEnd={handleDragEnd}
                >
                  <img src={item.icon} alt="" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
            
            <button
              type="button"
              className="btn tertiary wide"
              onClick={handleUndo}
              disabled={moveStack.length === 0 || loading}
            >
              撤回一步
            </button>
            <button type="button" className="btn secondary wide" onClick={doReset} disabled={loading}>
              <img src={ICONS.boat} alt="" aria-hidden="true" />
              <span>重新开局</span>
            </button>
            <button className="text-btn hint-btn" type="button" onClick={handleHintRequest} disabled={loading}>
              需要提示吗？
            </button>
            {hint && <div className="hint-banner">✨ {hint}</div>}
            <div className={`message ${messageClass}`}>{message}</div>
            <div className="footer-hint">小提示：也可以把按钮拖到河面上，船就会出发哦！</div>
          </div>

          <div className="history-panel">
            <div className="history-head">
              <div>
                <h4>操作记录</h4>
                <small>
                  累计挑战 {sessions} 次
                  {lastTime != null ? ` · 上次 ${formatTime(lastTime)}` : ''}
                </small>
              </div>
              <button className="text-btn" type="button" onClick={() => setHistory([])}>
                清空
              </button>
            </div>
            <div className="history-list">
              {history.length ? (
                history.map((entry) => (
                  <div className="history-item" key={entry.id}>
                    <span className="history-icon">
                      <img src={entry.icon} alt="" aria-hidden="true" />
                    </span>
                    <div>
                      <strong>第 {entry.step} 步</strong>
                      <span>
                        {entry.action} → {entry.destination}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="sub">还没有记录，快来指挥木舟吧！</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
