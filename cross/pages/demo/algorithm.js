import Link from 'next/link';
import { INITIAL_STATE, findShortestPath, simulateMove } from '../../lib/riverSolver';

const MOVE_TEXT = {
  sheep: '抱抱小羊',
  wolf: '牵着大灰狼',
  cabbage: '背起菜篮子',
  none: '空船调头'
};

function buildDemo() {
  const info = findShortestPath(INITIAL_STATE) || { path: [] };
  const snapshots = [];
  let cursor = INITIAL_STATE;
  snapshots.push({ title: '起点', state: cursor });
  info.path.forEach((move, idx) => {
    const next = simulateMove(cursor, move);
    if (next) {
      snapshots.push({
        title: `第 ${idx + 1} 步：${MOVE_TEXT[move] || move}`,
        state: next
      });
      cursor = next;
    }
  });
  return { path: info.path, snapshots };
}

export default function AlgorithmDemo() {
  const demo = buildDemo();
  return (
    <div className="container">
      <div className="header">
        <h1>跨河最优路线 Demo</h1>
        <Link href="/game" legacyBehavior>
          <a className="text-btn">返回游戏</a>
        </Link>
      </div>
      <p>
        使用 BFS（广度优先搜索）自动枚举所有合法状态，找到最短路径。下方展示了从初始状态到目标状态的最优步骤。
      </p>
      <div className="demo-grid">
        {demo.snapshots.map((item, idx) => (
          <div key={item.title} className="demo-card">
            <h3>{item.title}</h3>
            <pre>{JSON.stringify(item.state, null, 2)}</pre>
            {idx < demo.snapshots.length - 1 && idx > 0 && (
              <span className="demo-note">
                下一步：{MOVE_TEXT[demo.path[idx - 1]] || demo.path[idx - 1]}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
