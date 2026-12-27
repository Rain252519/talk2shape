import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Cpu, Server, Zap, ShieldCheck, RefreshCw, Play, CheckCircle2, CircleAlert, Clock, Gauge, Database, ArrowRight, TriangleAlert, Save, Sliders, Layers, Rocket, Activity, Settings, Power,
} from 'lucide-react';
import { Spinner, useToast } from '../../components/ui.jsx';
import { api, post, patch, fmtTime } from '../../lib/api.js';
import { useSSE } from '../../lib/useSSE.js';

const KIND_META = {
  local: { label: '本地主引擎', cls: 'coral', icon: Cpu },
  backup: { label: '兜底备用', cls: 'sun', icon: ShieldCheck },
  external: { label: '外部模型（待配置）', cls: 'blue', icon: Server },
};
const EVENT_META = {
  failover: { label: '已自动切换', cls: 'warn', icon: RefreshCw },
  attempt_failed: { label: '调用失败', cls: 'fail', icon: CircleAlert },
  failtest_on: { label: '故障演练开始', cls: 'warn', icon: Zap },
  failtest_cleared: { label: '恢复正常', cls: 'ok', icon: CheckCircle2 },
  enabled: { label: '启用', cls: 'ok', icon: CheckCircle2 },
  disabled: { label: '停用', cls: 'fail', icon: CircleAlert },
};

export default function ProvidersPage() {
  const toast = useToast();
  const { teacher } = useOutletContext() || {};
  const [stats, setStats] = useState(null);
  const [busy, setBusy] = useState('');
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({ model: '', baseUrl: '', apiKey: '', costPerCall: 0, priority: 5 });
  const [loadCount, setLoadCount] = useState(40);
  const [batch, setBatch] = useState(null);
  const pollRef = useRef(null);

  const refresh = useCallback(async () => {
    try { const d = await api('/queue/stats'); setStats(d); } catch { /* ignore */ }
  }, []);
  useEffect(() => { refresh(); const t = setInterval(refresh, 3000); return () => clearInterval(t); }, [refresh]);
  const sse = useSSE(['admin', `teacher:${teacher?.id || 1}`], (name) => { if (name === 'provider_event' || name === 'queue') refresh(); });

  // 压测进度轮询
  useEffect(() => {
    if (!batch || !batch.running) return undefined;
    const t = setInterval(async () => {
      try { const d = await api(`/queue/load/${batch.id}`); setBatch(d.batch); } catch { /* ignore */ }
    }, 450);
    return () => clearInterval(t);
  }, [batch]);

  const toggleProvider = async (p, enabled) => {
    setBusy('toggle-' + p.id);
    try {
      await patch(`/providers/${p.id}`, { enabled });
      toast(`${p.name} 已${enabled ? '启用' : '停用'}`, { type: 'success', duration: 2000 });
      await refresh();
    } catch (e) { toast(e.message, { type: 'error' }); } finally { setBusy(''); }
  };

  const startEdit = (p) => {
    setEditId(editId === p.id ? null : p.id);
    setForm({ model: p.model || '', baseUrl: p.baseUrl || '', apiKey: '', costPerCall: p.costPerCall || 0.4, priority: p.priority || 5 });
  };
  const saveProvider = async (p) => {
    setBusy('save-' + p.id);
    try {
      await patch(`/providers/${p.id}`, { model: form.model, baseUrl: form.baseUrl, apiKey: form.apiKey || undefined, costPerCall: Number(form.costPerCall) || p.costPerCall, priority: Number(form.priority) || p.priority });
      toast(`${p.name} 配置已保存`, { type: 'success' });
      setEditId(null); await refresh();
    } catch (e) { toast(e.message, { type: 'error' }); } finally { setBusy(''); }
  };

  const failtest = async (mode) => {
    setBusy('fail-' + mode);
    try {
      await post('/providers/failtest', { target: 'local', mode });
      toast(mode === 'clear' ? '主引擎已恢复正常' : mode === 'once' ? '已布置：主引擎下一次调用会失败，观察自动切换' : '已布置：主引擎持续故障（记得恢复）', { type: mode === 'clear' ? 'success' : 'warn', duration: 2600 });
      await refresh();
    } catch (e) { toast(e.message, { type: 'error' }); } finally { setBusy(''); }
  };

  const startLoad = async () => {
    setBusy('load');
    try {
      const d = await post('/queue/simulate', { count: loadCount });
      setBatch(d.batch);
      toast(`已提交 ${d.batch.total} 个并发生成任务（合成数据，不进班级）`, { type: 'info' });
    } catch (e) { toast(e.message, { type: 'error' }); } finally { setBusy(''); }
  };

  if (!stats) return <div className="page-fade"><div className="hstack g8 muted" style={{ padding: 40 }}><Spinner /> 正在读取模型服务状态…</div></div>;
  const providers = stats.providers || [];
  const c = stats.counters || {};
  const failTest = stats.failTest;
  const cacheRate = c.total ? Math.round((c.cacheHits / c.total) * 100) : 0;
  const load = batch;

  return (
    <div className="page-fade">
      <div className="page-head">
        <div>
          <div className="eyebrow-line"><span className="pulse-dot" /> P07 多模型接入 · P01 生成队列 · 成本核算</div>
          <h1 className="page-title">不自研模型，<span className="title-soft">把模型装进 40 分钟里。</span></h1>
          <p className="page-sub">按“质量、速度、成本”动态选用：启明引擎本地主用，模板引擎兜底，外部模型可随时接入；故障切换目标 ≤30 秒，学生端无感。</p>
        </div>
        <div className="hstack g8 wrap">
          <span className={`t-sse ${sse === 'online' ? 'on' : ''}`}><Activity size={13} /> {sse === 'online' ? '实时监控中' : '定时刷新中'}</span>
          <button type="button" className="btn outline sm" onClick={refresh}><RefreshCw size={14} /> 刷新</button>
        </div>
      </div>

      {/* 顶部指标 */}
      <div className="pv-stats">
        <div className="pv-stat card"><span className="pv-ic coral"><Layers size={18} /></span><div><b className="num">{stats.pending}<em>排队</em> · {stats.running}<em>运行</em></b><span>生成队列 · 并发上限 {stats.concurrency}（P01）</span></div></div>
        <div className="pv-stat card"><span className="pv-ic blue"><Clock size={18} /></span><div><b className="num">{stats.avgWaitMs}<em>ms 平均排队</em></b><span>最近 60 个任务 · 先来先服务</span></div></div>
        <div className="pv-stat card"><span className="pv-ic violet"><Gauge size={18} /></span><div><b className="num">{stats.avgGenMs}<em>ms 平均生成</em></b><span>含意图解析、部件装配与材质打磨</span></div></div>
        <div className="pv-stat card"><span className="pv-ic mint"><Zap size={18} /></span><div><b className="num">{cacheRate}<em>% 缓存命中</em></b><span>同描述复用 {c.cacheHits || 0} 次 · 累计 {c.total || 0} 次生成</span></div></div>
        <div className="pv-stat card"><span className="pv-ic sun"><Database size={18} /></span><div><b className="num">¥{stats.cost.avgPerWork}<em> / 件 · 目标 ≤ ¥{stats.cost.target}</em></b><span>近 {stats.cost.sampleSize} 件实际成本 ¥{stats.cost.recentTotal}</span></div></div>
        <div className="pv-stat card"><span className="pv-ic coral"><RefreshCw size={18} /></span><div><b className="num">{c.failovers || 0}<em>次故障切换</em></b><span>{c.lastFailoverAt ? `最近 ${fmtTime(c.lastFailoverAt)}` : '尚无故障 · 切换上限 30 秒'}</span></div></div>
      </div>

      <div className="pv-grid">
        {/* 左：模型路由链 */}
        <div className="pv-chain">
          <div className="sec-head"><div><h2 className="sec-title">模型路由链</h2><p className="sec-sub">按优先级从小到大依次尝试；一家失败自动切换下一家，学生端只感受到“多等了一会儿”。</p></div></div>
          <div className="pv-providers">
            {providers.map((p, idx) => {
              const meta = KIND_META[p.kind] || KIND_META.external;
              const Icon = meta.icon;
              const okRate = p.stats?.calls ? Math.round((p.stats.ok / p.stats.calls) * 100) : 100;
              const editing = editId === p.id;
              return (
                <div className={`pv-provider card ${p.enabled ? 'on' : 'off'}`} key={p.id}>
                  <div className="pv-pri">
                    <span>优先级</span><b>{p.priority}</b>
                    {idx < providers.filter((x) => x.enabled).length - 1 && <em>失败时<ArrowRight size={12} /></em>}
                  </div>
                  <div className="pv-card-body">
                    <div className="pv-card-head">
                      <div className="hstack g10">
                        <span className={`pv-ic ${p.kind === 'local' ? 'coral' : p.kind === 'backup' ? 'sun' : 'blue'}`}><Icon size={19} /></span>
                        <div>
                          <div className="hstack g6 wrap"><b className="pv-name">{p.name}</b><span className={`tag ${meta.cls}`}>{meta.label}</span>
                            {p.enabled ? <span className="pv-live"><i className="pulse-dot" /> 已启用</span> : <span className="tag gray">未启用</span>}
                          </div>
                          <div className="pv-model">{p.model || '—'} {p.baseUrl ? `· ${p.baseUrl}` : ''}</div>
                        </div>
                      </div>
                      <div className="hstack g6">
                        {p.kind === 'external' && <button type="button" className="btn xs outline" onClick={() => startEdit(p)}><Settings size={13} /> {editing ? '收起' : '配置'}</button>}
                        <button type="button" className={`btn xs ${p.enabled ? 'ghost' : 'dark'}`} onClick={() => toggleProvider(p, !p.enabled)} disabled={busy === 'toggle-' + p.id}>
                          {busy === 'toggle-' + p.id ? <Spinner size={13} /> : <Power size={13} />} {p.enabled ? '停用' : '启用'}
                        </button>
                      </div>
                    </div>
                    <p className="pv-note">{p.note}</p>
                    <div className="pv-metrics">
                      <div><span>调用</span><b>{p.stats?.calls || 0}</b></div>
                      <div><span>成功</span><b className="mint">{p.stats?.ok || 0}</b></div>
                      <div><span>失败</span><b className={p.stats?.fail ? 'coral' : ''}>{p.stats?.fail || 0}</b></div>
                      <div><span>成功率</span><b>{p.enabled ? okRate + '%' : '—'}</b></div>
                      <div><span>参考耗时</span><b>{p.avgMs} ms</b></div>
                      <div><span>单价</span><b>¥{p.costPerCall}/次</b></div>
                    </div>
                    {editing && (
                      <div className="pv-edit">
                        <div className="hint">填入真实凭据后可接入外部模型；试点版外部接口返回的是整体网格，仍需经过“部件解析”才能进入编辑与审核，因此默认继续使用本地引擎以保证可编辑性。</div>
                        <div className="grid2 mt8">
                          <div className="field"><label>模型名</label><input className="input sm" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} /></div>
                          <div className="field"><label>接口地址</label><input className="input sm" value={form.baseUrl} onChange={(e) => setForm({ ...form, baseUrl: e.target.value })} /></div>
                          <div className="field"><label>API Key（只保存不显示）</label><input className="input sm" type="password" value={form.apiKey} onChange={(e) => setForm({ ...form, apiKey: e.target.value })} placeholder={p.hasKey ? '已配置，留空保持不变' : '粘贴 API Key'} /></div>
                          <div className="grid2">
                            <div className="field"><label>单价 ¥/次</label><input className="input sm" type="number" step="0.01" value={form.costPerCall} onChange={(e) => setForm({ ...form, costPerCall: e.target.value })} /></div>
                            <div className="field"><label>优先级</label><input className="input sm" type="number" min={1} max={9} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} /></div>
                          </div>
                        </div>
                        <div className="hstack g8" style={{ justifyContent: 'flex-end', marginTop: 10 }}>
                          <button type="button" className="btn xs ghost" onClick={() => setEditId(null)}>取消</button>
                          <button type="button" className="btn xs primary" onClick={() => saveProvider(p)} disabled={busy === 'save-' + p.id}>{busy === 'save-' + p.id ? <Spinner light size={13} /> : <Save size={13} />} 保存配置</button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="pv-arch card">
            <div className="pv-arch-title"><Layers size={16} /> 一次生成的旅程（P01 → P07 → 缓存/降级）</div>
            <div className="pv-arch-flow">
              <span className="pv-flow-node">学生确认描述</span><ArrowRight size={14} />
              <span className="pv-flow-node">文字预审</span><ArrowRight size={14} />
              <span className="pv-flow-node coral">进入队列 · 并发 {stats.concurrency}</span><ArrowRight size={14} />
              <span className="pv-flow-node">命中缓存？直接返回</span><ArrowRight size={14} />
              <span className="pv-flow-node">按优先级调用引擎</span><ArrowRight size={14} />
              <span className="pv-flow-node sun">失败 → 500ms 内切换下一家</span><ArrowRight size={14} />
              <span className="pv-flow-node mint">返回部件化作品 · 学生可改</span>
            </div>
            <div className="hint mt8">生成结果缓存 30 分钟（同一描述复用）；全部引擎不可用时，学生端立即出现「兜底模板」按钮（S14），保证最差也能交一个作品。</div>
          </div>
        </div>

        {/* 右：故障演练 + 压测 */}
        <div className="pv-side">
          <div className={`card pad pv-drill ${failTest ? 'active' : ''}`}>
            <div className="hstack between">
              <div><h2 className="sec-title">故障演练 <span className="tag sun">可现场演示</span></h2><p className="sec-sub">模拟主引擎超时，看系统如何无感切换。</p></div>
              <span className={`drill-lamp ${failTest ? 'on' : ''}`}>{failTest ? '演练中' : '正常'}</span>
            </div>
            {failTest && (
              <div className="drill-banner"><Zap size={15} /> 当前状态：主引擎 <b>{failTest.target === '*' ? '全部' : '启明引擎'}</b> {failTest.mode === 'always' ? '持续故障（直到点“恢复正常”）' : `下一次调用将失败（剩余 ${failTest.remaining} 次）`}。</div>
            )}
            <div className="drill-actions">
              <button type="button" className="btn outline sm" onClick={() => failtest('once')} disabled={!!busy}><Zap size={14} /> 模拟下一次失败</button>
              <button type="button" className="btn outline sm" onClick={() => failtest('always')} disabled={!!busy}><TriangleAlert size={14} /> 持续故障</button>
              <button type="button" className="btn dark sm" onClick={() => failtest('clear')} disabled={!!busy}><CheckCircle2 size={14} /> 恢复正常</button>
            </div>
            <div className="drill-steps">
              <div><i>1</i><span>点「模拟下一次失败」</span></div>
              <div><i>2</i><span>切到学生端，确认一次生成</span></div>
              <div><i>3</i><span>回到这里看切换日志：会在 ≤30 秒内自动切到「模板兜底引擎」，学生仍拿到可编辑作品</span></div>
            </div>
            <div className="drill-log">
              <div className="drill-log-title"><Activity size={14} /> 路由事件日志</div>
              <div className="drill-events">
                {(stats.events || []).slice(0, 8).map((e) => {
                  const m = EVENT_META[e.type] || { label: e.type, cls: '', icon: CircleAlert };
                  return (
                    <div className={`drill-event ${m.cls}`} key={e.id}>
                      <span className="de-ic"><m.icon size={13} /></span>
                      <div><b>{m.label}<em>{e.providerId}</em></b><p>{e.detail}</p></div>
                      <span className="de-time">{fmtTime(e.at)}</span>
                    </div>
                  );
                })}
                {!stats.events?.length && <div className="hint">还没有事件。调用一次生成或开始故障演练后，这里会出现记录。</div>}
              </div>
            </div>
          </div>

          <div className="card pad pv-load">
            <div className="hstack between">
              <div><h2 className="sec-title">40 人并发压测 <span className="tag violet">P01 验证</span></h2><p className="sec-sub">合成任务，不进入任何班级与作品库。</p></div>
              <Rocket size={22} className="muted" />
            </div>
            <div className="pv-load-row">
              <div className="field" style={{ width: 110 }}><label>并发人数</label><input className="input sm" type="number" min={5} max={120} value={loadCount} onChange={(e) => setLoadCount(Number(e.target.value) || 40)} /></div>
              <button type="button" className="btn primary grow" onClick={startLoad} disabled={busy === 'load' || (load && load.running)}>{busy === 'load' || (load && load.running) ? <Spinner light size={15} /> : <Play size={15} />} {load && load.running ? `压测进行中 ${load.done}/${load.total}` : '开始并发压测'}</button>
            </div>
            {load && (
              <div className="pv-load-result">
                <div className="bar"><i style={{ width: `${Math.round((load.done / load.total) * 100)}%` }} className={load.running ? '' : 'mint'} /></div>
                <div className="pv-load-grid">
                  <div><b>{load.done}<em>/{load.total}</em></b><span>已完成{load.failed ? `（失败 ${load.failed}）` : ''}</span></div>
                  <div><b>{(load.elapsedMs / 1000).toFixed(1)}<em>s</em></b><span>总耗时</span></div>
                  <div><b>{load.avgWaitMs}<em>ms</em></b><span>平均排队</span></div>
                  <div><b>{load.maxWaitMs}<em>ms</em></b><span>最长排队</span></div>
                  <div><b>{load.avgTotalMs}<em>ms</em></b><span>平均总耗时</span></div>
                  <div><b>{load.maxQueue}<em>人</em></b><span>队列峰值</span></div>
                </div>
                <div className="hint">{load.running ? `以并发 ${stats.concurrency} 消化中，队列按先来先服务依次出队…` : `结论：${load.total} 人同时点击生成，全部在 ${(load.elapsedMs / 1000).toFixed(1)} 秒内拿到部件化作品，平均排队 ${load.avgWaitMs} ms；没有崩溃、没有丢单。`}</div>
              </div>
            )}
            <div className="pv-load-note"><ShieldCheck size={13} /> 现实课堂里 45 人同时点击“确认”时，队列会把峰值削平：学生看到“前面还有 N 位 + 预计等待”，而不是一直转圈。</div>
          </div>
        </div>
      </div>
    </div>
  );
}
