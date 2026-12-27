import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import {
  BarChart3, Download, Printer, Users, Target, Clock, Sparkles, Check, ShieldCheck, ArrowLeft, TrendingUp, Trophy, Layers, FileText, ChevronRight, Calendar, Gauge,
} from 'lucide-react';
import { Avatar, Empty, Spinner, Stars, useToast } from '../../components/ui.jsx';
import { api, apiUrl, downloadUrl, fmtDate, fmtTime } from '../../lib/api.js';
import Thumb from '../../components/Thumb.jsx';
import { specCacheKey } from '../../lib/thumbs.js';

const LEVEL_CLS = { 优秀: 'mint', 良好: 'blue', 合格: 'sun', 待提升: 'red' };

export default function ReportPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [assignments, setAssignments] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/assignments').then((d) => {
      setAssignments(d.assignments || []);
      if (!id) {
        const cand = (d.assignments || []).find((a) => a.approved > 0) || (d.assignments || [])[0];
        if (cand) nav(`/teacher/reports/${cand.id}`, { replace: true });
        else setLoading(false);
      }
    }).catch(() => setLoading(false));
  }, [id, nav]);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api(`/assignments/${id}/report`).then((d) => setReport(d.report)).catch((e) => { toast(e.message, { type: 'error' }); setReport(null); }).finally(() => setLoading(false));
  }, [id, toast]);

  if (!id) return <div className="page-fade"><div className="card"><Empty icon={<BarChart3 size={28} />} title="还没有可查看的课堂报告" text="先布置并完成一节课，报告会自动汇总完成率、修改记录与三维量规数据。" action={<Link to="/teacher/cards" className="btn primary mt8">去任务卡工坊</Link>} /></div></div>;
  if (loading && !report) return <div className="page-fade"><div className="hstack g8 muted" style={{ padding: 40 }}><Spinner /> 正在汇总学情数据…</div></div>;
  if (!report) return <div className="page-fade"><div className="card"><Empty icon={<BarChart3 size={26} />} title="没有找到这节课的报告" text="课堂可能已被删除，或链接有误。" action={<button className="btn primary mt8" onClick={() => nav('/teacher')}>返回总览</button>} /></div></div>;

  const r = report;
  const completionOK = r.completionRate >= r.targets.completion;
  const dist = r.scoreDist || {};
  const distBars = [
    { label: '9 分', v: dist[9] || 0, tone: 'mint' }, { label: '8 分', v: dist[8] || 0, tone: 'mint' },
    { label: '7 分', v: dist[7] || 0, tone: 'blue' }, { label: '6 分', v: dist[6] || 0, tone: 'sun' },
    { label: '5 分', v: dist[5] || 0, tone: 'coral' }, { label: '≤4 分', v: dist.low || 0, tone: 'red' },
  ];
  const maxBar = Math.max(1, ...distBars.map((b) => b.v));
  const dims = r.rubricAvg ? [
    { name: '结构完整度', v: r.rubricAvg.structure, tone: 'coral', hint: '部件齐全、位置比例合理' },
    { name: '迭代质量', v: r.rubricAvg.iteration, tone: 'violet', hint: '针对明确问题做定向修改' },
    { name: '表达质量', v: r.rubricAvg.expression, tone: 'mint', hint: '说清“改了什么、为什么”' },
  ] : [];

  return (
    <div className="page-fade">
      <div className="page-head compact">
        <div>
          <button type="button" className="back-link" onClick={() => nav('/teacher')}><ArrowLeft size={15} /> 教师总览</button>
          <h1 className="page-title">学情报告 · <span className="title-soft">{r.cardTitle}</span></h1>
          <p className="page-sub">
            {r.className} · {r.assignment?.startedAt ? `${fmtDate(r.assignment.startedAt)} ${fmtTime(r.assignment.startedAt)}` : '尚未开始'} · {r.total} 名学生 · {r.durationMin} 分钟
            {r.assignment?.status === 'ended' ? ' · 已结束' : r.assignment?.status === 'active' ? ' · 数据随课堂实时更新' : ' · 待开始'}
          </p>
        </div>
        <div className="hstack g8 wrap">
          <select className="select sm" style={{ width: 280 }} value={id} onChange={(e) => nav(`/teacher/reports/${e.target.value}`)}>
            {assignments.map((a) => <option key={a.id} value={a.id}>{a.className} · {a.title}（{a.status === 'ended' ? '已结束' : a.status === 'active' ? '上课中' : '待开始'}）</option>)}
          </select>
          <a className="btn outline" href={apiUrl(`/assignments/${id}/report.csv`)}><Download size={15} /> 导出验收材料 CSV</a>
          <button type="button" className="btn dark" onClick={() => window.print()}><Printer size={15} /> 打印报告</button>
        </div>
      </div>

      {/* KPI 区 */}
      <div className="rep-kpis">
        <div className={`rep-kpi card hero ${completionOK ? 'ok' : ''}`}>
          <div className="rk-top"><span className="rk-label"><Users size={15} /> 当堂完成率</span><span className={`tag ${completionOK ? 'mint' : 'sun'}`}>{completionOK ? '达到目标' : '低于目标'}</span></div>
          <div className="rk-gauge">
            <svg viewBox="0 0 160 96" width="160" height="96">
              <path d="M 16 84 A 64 64 0 0 1 144 84" fill="none" stroke="#EFE5D3" strokeWidth="14" strokeLinecap="round" />
              <path d="M 16 84 A 64 64 0 0 1 144 84" fill="none" stroke={completionOK ? '#12A67F' : '#F25A2B'} strokeWidth="14" strokeLinecap="round" strokeDasharray={`${Math.min(100, r.completionRate)} 100`} pathLength="100" />
            </svg>
            <div className="rk-gauge-val"><b>{r.completionRate}<span>%</span></b><em>{r.everSubmitted} / {r.total} 人提交</em></div>
            <div className="rk-target">目标线 {r.targets.completion}%</div>
          </div>
          <div className="rk-sub">当堂完成率 = 在课堂内提交过作品的学生数 ÷ 全班人数（含老师退回后准备修改的）。<b>{r.submittedNow}</b> 件当前在审 / 已通过。</div>
        </div>
        <div className="rep-kpi-grid">
          <Kpi icon={<Clock size={18} />} tone="blue" label="按时提交率" value={`${r.onTimeRate}%`} sub={`在 ${r.durationMin} 分钟内提交`} />
          <Kpi icon={<Layers size={18} />} tone="violet" label="人均修改次数" value={r.avgMods} unit="次" sub="换样式 / 调大小 / 挪位置 / 换色" />
          <Kpi icon={<Target size={18} />} tone="coral" label="定向修改率" value={`${r.targetEditRate}%`} sub="至少做过 1 次换样式或调结构" />
          <Kpi icon={<FileText size={18} />} tone="mint" label="平均说明字数" value={r.avgExplanationLen} unit="字" sub="“我改了___，因为___”" />
          <Kpi icon={<ShieldCheck size={18} />} tone="sun" label="已通过审核" value={r.approvedCount} unit="件" sub={`教师已终审通过 · 共 ${r.everSubmitted} 件提交`} />
          <Kpi icon={<Gauge size={18} />} tone="blue" label="首次备课用时" value="≤20" unit="分钟" sub="任务卡 + 范作自动生成的目标值" />
        </div>
      </div>

      {/* 图表区 */}
      <div className="rep-charts">
        <div className="card pad">
          <div className="sec-head"><div><h2 className="sec-title">量规总分分布</h2><p className="sec-sub">三维量规合计 3–9 分（教师确认后的最终得分）</p></div><span className="tag mint"><Trophy size={12} /> 优秀率 {r.everSubmitted ? Math.round(((dist[9] || 0) + (dist[8] || 0)) / r.everSubmitted * 100) : 0}%</span></div>
          {!r.rubricAvg ? <div className="hint" style={{ padding: '20px 0' }}>还没有已评分的作品。老师审核通过后，这里会出现分数分布。</div> : (
            <div className="rep-bars">
              {distBars.map((b) => (
                <div className="rep-bar-col" key={b.label}>
                  <div className="rep-bar-val">{b.v}<span>人</span></div>
                  <div className="rep-bar-track"><i className={`tone-${b.tone}`} style={{ height: `${Math.max(4, (b.v / maxBar) * 100)}%` }} /></div>
                  <div className="rep-bar-label">{b.label}</div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="card pad">
          <div className="sec-head"><div><h2 className="sec-title">三维均分</h2><p className="sec-sub">每一维满分 3 分 · 自动采集证据后由教师确认</p></div><span className="tag blue">样本 {r.approvedCount} 件</span></div>
          {!r.rubricAvg ? <div className="hint" style={{ padding: '20px 0' }}>暂无评分数据。</div> : (
            <div className="rep-dims">
              {dims.map((d) => (
                <div className="rep-dim" key={d.name}>
                  <div className="rep-dim-head"><div><b>{d.name}</b><span>{d.hint}</span></div><b className="num">{d.v}<em>/3</em></b></div>
                  <div className="bar"><i className={`tone-${d.tone}`} style={{ width: `${(d.v / 3) * 100}%` }} /></div>
                </div>
              ))}
              <div className="rep-dim-note"><Sparkles size={14} /> 建议课后重点讲评最低的一维：它的提升最容易在下一次课里被看见。</div>
            </div>
          )}
        </div>
      </div>

      {/* 优秀作品 */}
      <div className="rep-sec">
        <div className="sec-head"><div><h2 className="sec-title">当堂优秀作品</h2><p className="sec-sub">教师已通过的作品（按量规总分排序）；可到展厅管理挑选优秀作品入选班级展、设校级精选</p></div><Link to={`/teacher/review/${id}`} className="link-more">去审核更多 <ChevronRight size={15} /></Link></div>
        {!r.topWorks.length ? <div className="card"><Empty icon={<Trophy size={26} />} title="还没有已通过的作品" text="学生提交并通过审核后，这里会展示优秀作品与评语。" /></div> : (
          <div className="rep-works">
            {r.topWorks.map((w) => {
              const total = w.scores.structure + w.scores.iteration + w.scores.expression;
              const lv = total >= 8 ? '优秀' : total >= 6 ? '良好' : total >= 4 ? '合格' : '待提升';
              return (
                <div className="rep-work card" key={w.id}>
                  <div className="rep-work-thumb"><Thumb spec={w.spec} cacheKey={specCacheKey(`rep-${w.id}`, w.spec)} size={300} src={w.thumbnail} /></div>
                  <div className="rep-work-info">
                    <div className="hstack g6 wrap"><span className={`tag ${LEVEL_CLS[lv]}`}>{lv} · {total} 分</span>{w.isFeatured && <span className="tag violet">校级精选</span>}</div>
                    <div className="rep-work-title">{w.title}</div>
                    <div className="hstack g6"><Avatar name={w.studentName} color="#F25A2B" size={20} /><b className="fs13">{w.studentName}</b></div>
                    <div className="rep-work-quote">“{w.explanation}”</div>
                    {w.comment && <div className="rep-work-comment"><Sparkles size={12} /> {w.comment}</div>}
                    <div className="rep-work-scores"><span>结构 <b>{w.scores.structure}</b></span><span>迭代 <b>{w.scores.iteration}</b></span><span>表达 <b>{w.scores.expression}</b></span></div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 明细表 */}
      <div className="rep-sec">
        <div className="sec-head"><div><h2 className="sec-title">学生过程明细</h2><p className="sec-sub">修改次数、部件数、量规得分与设计说明，全部由系统自动采集，无需老师额外记录</p></div><a className="btn sm outline" href={`/api/assignments/${id}/report.csv`}><Download size={14} /> 导出 CSV</a></div>
        <div className="card rep-table-wrap">
          <table className="rep-table">
            <thead><tr><th>学号</th><th>姓名</th><th>状态</th><th>提交用时</th><th>修改</th><th>部件</th><th>结构</th><th>迭代</th><th>表达</th><th>总分</th><th>设计说明</th><th>教师评语</th></tr></thead>
            <tbody>
              {r.rows.map((row) => {
                const st = row.status === 'approved' ? ['已通过', 'mint'] : row.status === 'rejected' ? ['已退回', 'red'] : row.status === 'pending_review' ? ['待复核', 'sun'] : row.status === 'submitted' ? ['待审核', 'blue'] : ['未提交', 'gray'];
                return (
                  <tr key={row.seatNo}>
                    <td><span className="seat-no">{String(row.seatNo).padStart(2, '0')}</span></td>
                    <td><b>{row.name}</b></td>
                    <td><span className={`tag ${st[1]}`}>{st[0]}</span></td>
                    <td>{row.minutes != null ? <span className="num">{row.minutes}′</span> : <span className="muted">—</span>}</td>
                    <td><span className="num">{row.mods}</span></td>
                    <td><span className="num">{row.parts || '—'}</span></td>
                    <td><span className="num">{row.structure || '—'}</span></td>
                    <td><span className="num">{row.iteration || '—'}</span></td>
                    <td><span className="num">{row.expression || '—'}</span></td>
                    <td><b className="num">{row.total || '—'}</b></td>
                    <td className="rep-td-text" title={row.explanation}>{row.explanation || <span className="muted">（未写）</span>}</td>
                    <td className="rep-td-text" title={row.comment}>{row.comment || <span className="muted">—</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="rep-foot-note"><ShieldCheck size={14} /> 本报告与明细数据只保存在本校部署的服务器（本机 data/ 目录），可导出 CSV / JSON 作为检查、督导与开放日的留痕材料。</div>
      </div>
    </div>
  );
}

function Kpi({ icon, tone, label, value, unit, sub }) {
  return (
    <div className={`rep-kpi card tone-${tone}`}>
      <div className="rk-top"><span className="rk-label"><span className="rk-ic">{icon}</span>{label}</span></div>
      <div className="rk-val">{value}{unit && <span>{unit}</span>}</div>
      <div className="rk-sub">{sub}</div>
    </div>
  );
}
