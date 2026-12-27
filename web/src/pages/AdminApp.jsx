import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Settings, ShieldCheck, Cpu, Database, Download, RefreshCw, Users, School, CheckCircle2, CircleAlert, Clock, Eye, Link as LinkIcon,
  Lock, Trash2, ArrowLeft, Zap, Play, Activity, Server, FileText, Layers, TriangleAlert, Check, X, ExternalLink, Star, GraduationCap,
} from 'lucide-react';
import { BrandLockup, BrandMark, Spinner, useConfirm, useToast } from '../components/ui.jsx';
import { api, apiUrl, post, patch, del, fmtTime, fmtDate, timeAgo } from '../lib/api.js';
import { useSSE } from '../lib/useSSE.js';
import '../admin.css';

const LAYER_CLS = { pass: 'mint', review: 'sun', block: 'red', reject: 'red', 通过: 'mint' };

export default function AdminApp() {
  const toast = useToast();
  const confirm = useConfirm();
  const [overview, setOverview] = useState(null);
  const [queue, setQueue] = useState(null);
  const [busy, setBusy] = useState('');
  const [logFilter, setLogFilter] = useState('all');

  const load = useCallback(async () => {
    try {
      const [o, q] = await Promise.all([api('/admin/overview'), api('/queue/stats')]);
      setOverview(o); setQueue(q);
    } catch (e) { toast(e.message, { type: 'error' }); }
  }, [toast]);
  useEffect(() => { load(); const t = setInterval(load, 4000); return () => clearInterval(t); }, [load]);
  const sse = useSSE(['admin'], () => load());

  const toggleProvider = async (p, enabled) => {
    setBusy('p-' + p.id);
    try { await patch(`/providers/${p.id}`, { enabled }); toast(`${p.name} 已${enabled ? '启用' : '停用'}`, { type: 'success', duration: 1800 }); await load(); }
    catch (e) { toast(e.message, { type: 'error' }); } finally { setBusy(''); }
  };
  const failtest = async (mode) => {
    setBusy('f-' + mode);
    try { await post('/providers/failtest', { target: 'local', mode }); toast(mode === 'clear' ? '故障演练结束，主引擎恢复正常' : mode === 'once' ? '下一次生成时主引擎会失败并自动切换' : '主引擎进入持续故障（演示用）', { type: mode === 'clear' ? 'success' : 'warn' }); await load(); }
    catch (e) { toast(e.message, { type: 'error' }); } finally { setBusy(''); }
  };
  const startLoad = async () => {
    setBusy('load');
    try { const d = await post('/queue/simulate', { count: 40 }); toast(`已提交 40 个并发生成任务（合成，不进班级）`, { type: 'info' }); const t = setInterval(async () => { try { const q = await api('/queue/stats'); setQueue({ ...q, lastBatch: q.lastBatch }); } catch { /* ignore */ } }, 900); setTimeout(() => clearInterval(t), 25000); await load(); }
    catch (e) { toast(e.message, { type: 'error' }); } finally { setBusy(''); }
  };
  const revoke = async (l) => {
    const ok = await confirm({ title: '撤回这个分享链接？', text: `撤回后「${l.title}」立即失效，家长或访客再次打开会看到“已被学校撤回”。`, danger: true, okText: '撤回链接' });
    if (!ok) return;
    try { await del(`/share/${l.id}`); toast('链接已撤回', { type: 'info' }); await load(); } catch (e) { toast(e.message, { type: 'error' }); }
  };

  if (!overview || !queue) return <div className="ad-loading"><Spinner size={24} /><span>正在读取学校运营数据…</span></div>;
  const c = overview.counts;
  const logs = (overview.moderationLogs || []).filter((l) => logFilter === 'all' ? true : logFilter === 'flag' ? ['review', 'block', 'reject'].includes(l.result) : l.result === 'pass');

  return (
    <div className="ad-page">
      <header className="ad-top">
        <div className="ad-top-inner">
          <Link to="/" className="ad-brand"><BrandLockup size={38} light /></Link>
          <div className="ad-top-right">
            <span className={`t-sse ${sse === 'online' ? 'on' : ''}`}><Activity size={13} /> {sse === 'online' ? '实时监控' : '定时刷新'}</span>
            <Link to="/teacher" className="btn on-dark sm"><GraduationCap size={15} /> 教师工作台</Link>
            <Link to="/" className="btn on-dark sm"><ArrowLeft size={15} /> 返回门户</Link>
          </div>
        </div>
      </header>

      <main className="ad-main">
        <div className="ad-hero">
          <div>
            <div className="ad-kicker">ADMIN CONSOLE · 信息中心 / 校长视角</div>
            <h1>管理后台</h1>
            <p>看治理，不看热词：模型路由是否稳、审核是否严、数据是否留在校内、链接是否可撤回。演示校：{overview.school} · {overview.term}。</p>
          </div>
          <div className="ad-kpis">
            <div><b>{c.classes}</b><span>班级</span></div>
            <div><b>{c.students}</b><span>学生</span></div>
            <div><b>{c.works}</b><span>已提交作品</span></div>
            <div><b>{c.approved}</b><span>已通过审核</span></div>
            <div className="warn"><b>{c.pendingReview}</b><span>待审核</span></div>
            <div className="warn"><b>{c.reviewFlagged}</b><span>待复核</span></div>
            <div className="red"><b>{c.blocked}</b><span>已拦截</span></div>
            <div><b>{c.shareActive}</b><span>有效分享链接</span></div>
          </div>
        </div>

        <div className="ad-grid">
          {/* 模型服务 */}
          <section className="card ad-sec">
            <div className="ad-sec-head">
              <div><h2><Cpu size={18} /> 模型服务与故障切换</h2><p>本地引擎主用、兜底引擎接管、外部模型可选接入；优先级数字越小越先尝试。</p></div>
              <span className="tag coral"><Zap size={12} /> P01 · P07</span>
            </div>
            <div className="ad-providers">
              {queue.providers.map((p) => (
                <div className={`ad-prov ${p.enabled ? 'on' : ''}`} key={p.id}>
                  <span className="ad-pri">{p.priority}</span>
                  <div className="ad-prov-main">
                    <div className="hstack g6 wrap"><b>{p.name}</b><span className={`tag ${p.kind === 'local' ? 'coral' : p.kind === 'backup' ? 'sun' : 'blue'}`}>{p.kind === 'local' ? '本地主引擎' : p.kind === 'backup' ? '兜底备用' : '外部模型'}</span>{p.enabled ? <span className="tag mint">已启用</span> : <span className="tag gray">未启用</span>}{p.kind === 'external' && <span className="tag outline">{p.hasKey ? '已填 Key' : '未配置 Key'}</span>}</div>
                    <div className="ad-prov-sub">{p.model} {p.baseUrl ? `· ${p.baseUrl}` : ''} · ¥{p.costPerCall}/次 · 参考 {p.avgMs}ms · 成功 {p.stats?.ok || 0}/{(p.stats?.calls || 0)}{p.stats?.fail ? ` · 失败 ${p.stats.fail}` : ''}</div>
                    <div className="ad-prov-note">{p.note}</div>
                  </div>
                  <button type="button" className={`btn xs ${p.enabled ? 'ghost' : 'dark'}`} onClick={() => toggleProvider(p, !p.enabled)} disabled={busy === 'p-' + p.id}>{p.enabled ? '停用' : '启用'}</button>
                </div>
              ))}
            </div>
            <div className="ad-drill">
              <div className="ad-drill-title"><Zap size={15} /> 故障演练（现场演示用）</div>
              <div className="hstack g8 wrap">
                <button type="button" className="btn sm outline" onClick={() => failtest('once')} disabled={!!busy}>模拟主引擎下一次失败</button>
                <button type="button" className="btn sm outline" onClick={() => failtest('always')} disabled={!!busy}>持续故障</button>
                <button type="button" className="btn sm dark" onClick={() => failtest('clear')} disabled={!!busy}>恢复正常</button>
                {queue.failTest && <span className="tag red"><TriangleAlert size={12} /> 演练中：{queue.failTest.target === '*' ? '全部' : '启明引擎'} {queue.failTest.mode === 'always' ? '持续故障' : '下一次失败'}</span>}
              </div>
              <div className="ad-confuse">演示路径：点「模拟主引擎下一次失败」→ 学生端点一次生成 → 系统在 ≤30 秒内自动切到「模板兜底引擎」，学生仍然拿到可编辑作品。切换记录见下方日志。</div>
            </div>
            <div className="ad-events">
              <div className="ad-events-title"><Clock size={14} /> 路由事件日志 <span>实时</span></div>
              {(queue.events || []).slice(0, 8).map((e) => (
                <div className={`ad-event ${e.type}`} key={e.id}><i /><div><b>{e.type === 'failover' ? '自动切换成功' : e.type === 'attempt_failed' ? '调用失败' : e.type === 'failtest_on' ? '故障演练开始' : e.type === 'failtest_cleared' ? '恢复正常' : e.type}</b><em>{e.providerId}</em><p>{e.detail}</p></div><span>{fmtTime(e.at)}</span></div>
              ))}
              {!queue.events?.length && <div className="hint">暂无事件。</div>}
            </div>
          </section>

          {/* 审核日志 */}
          <section className="card ad-sec">
            <div className="ad-sec-head">
              <div><h2><ShieldCheck size={18} /> 三层审核日志</h2><p>文字预审 → 图片预审 → 模型结构校验 → 教师终审，全链路留痕、可追溯。</p></div>
              <div className="seg sm">
                {[['all', '全部'], ['flag', '需关注'], ['pass', '通过']].map(([k, n]) => <button key={k} className={logFilter === k ? 'on' : ''} onClick={() => setLogFilter(k)}>{n}</button>)}
              </div>
            </div>
            <div className="ad-log-table-wrap">
              <table className="ad-table">
                <thead><tr><th>时间</th><th>对象</th><th>层</th><th>结果</th><th>说明</th></tr></thead>
                <tbody>
                  {logs.map((l) => (
                    <tr key={l.id} className={['review', 'block', 'reject'].includes(l.result) ? 'flagrow' : ''}>
                      <td className="nowrap">{fmtTime(l.at)}</td>
                      <td className="nowrap">{l.targetType === 'work' ? `作品 #${l.targetId || '—'}` : l.targetType === 'intent' ? '学生描述' : l.targetType}<br /><span className="muted fs12">{l.studentName || '—'}</span></td>
                      <td className="nowrap"><span className="tag outline">{l.layer}</span></td>
                      <td className="nowrap"><span className={`tag ${LAYER_CLS[l.result] || (l.result === 'review' ? 'sun' : 'red')}`}>{l.result === 'pass' ? '通过' : l.result === 'review' ? '待复核' : l.result === 'block' ? '拦截' : l.result === 'reject' ? '退回' : l.result}</span></td>
                      <td className="ad-reason">{l.reason || <span className="muted">—</span>}</td>
                    </tr>
                  ))}
                  {!logs.length && <tr><td colSpan={5}><div className="hint" style={{ padding: 16 }}>还没有审核记录。学生提交或命中敏感词后会出现在这里。</div></td></tr>}
                </tbody>
              </table>
            </div>
            <div className="ad-log-foot"><ShieldCheck size={13} /> 未通过三层预审的作品不能提交；标记「待复核」的作品进入教师复核队列，不公开展示。</div>
          </section>

          {/* 分享链接 */}
          <section className="card ad-sec">
            <div className="ad-sec-head">
              <div><h2><LinkIcon size={18} /> 分享链接与撤回</h2><p>对外只读链接 / 二维码全部登记在册，可一键撤回、即时失效。</p></div>
              <Link to="/teacher/gallery" className="btn sm outline"><ExternalLink size={14} /> 去展厅管理</Link>
            </div>
            <div className="ad-log-table-wrap">
              <table className="ad-table">
                <thead><tr><th>展厅</th><th>范围</th><th>状态</th><th>打开</th><th>到期</th><th>操作</th></tr></thead>
                <tbody>
                  {(overview.shareLinks || []).map((l) => {
                    const active = !l.revoked && !l.expired;
                    return (
                      <tr key={l.id}>
                        <td><b>{l.title}</b><br /><span className="muted fs12"><code>…{l.token.slice(-6)}</code></span></td>
                        <td className="nowrap"><span className={`tag ${l.scope === 'class' ? 'blue' : l.scope === 'school' ? 'violet' : 'coral'}`}>{l.scope === 'class' ? '班级展' : l.scope === 'school' ? '校级精选' : '家长只读'}</span></td>
                        <td className="nowrap">{active ? <span className="tag mint">有效</span> : <span className="tag gray">{l.revoked ? '已撤回' : '已过期'}</span>}</td>
                        <td className="nowrap"><Eye size={13} /> {l.views}</td>
                        <td className="nowrap fs12">{l.expiresAt ? fmtDate(l.expiresAt) : '长期'}</td>
                        <td className="nowrap">{active ? <button type="button" className="btn xs ghost" onClick={() => revoke(l)}><Trash2 size={13} /> 撤回</button> : <span className="muted fs12">—</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* 合规与数据 */}
          <section className="card ad-sec ad-compliance">
            <div className="ad-sec-head">
              <div><h2><Lock size={18} /> 合规与私有化</h2><p>教育数据不出校：部署在学校机房或私有云，内容审核与未成年人保护前置。</p></div>
              <ShieldCheck size={22} className="muted" />
            </div>
            <ul className="ad-comp-list">
              <li><Check size={15} /><div><b>数据存储位置</b><span>{overview.compliance?.dataResidency}</span></div></li>
              <li><Check size={15} /><div><b>部署方式</b><span>{overview.compliance?.privateDeploy}；外部模型默认关闭，未配置凭据不会调用。</span></div></li>
              <li><Check size={15} /><div><b>未成年人保护</b><span>{overview.compliance?.minorProtection}</span></div></li>
              <li><Check size={15} /><div><b>过程留痕</b><span>{overview.compliance?.retention}；导出含课堂、作品、过程事件、审核日志与分享链接。</span></div></li>
            </ul>
            <div className="ad-export">
              <a className="btn dark" href={apiUrl('/admin/export.json')}><Download size={15} /> 导出全部数据（JSON）</a>
              <a className="btn outline" href={apiUrl('/assignments/1/report.csv')}><FileText size={15} /> 导出示例学情报告（CSV）</a>
            </div>
            <div className="ad-version"><BrandMark size={22} /><span>当堂造 · K12 课堂 AI 3D 创作平台 · 原型 V1.0 · 数据文件：<code>data/dangtangzao.db</code></span></div>
          </section>
        </div>
      </main>
    </div>
  );
}
