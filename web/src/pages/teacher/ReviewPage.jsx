import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck, Check, X, Eye, RotateCcw, Star, Sparkles, Layers, ChevronRight, CircleAlert, Send, Clock, Image as ImageIcon, Type, Box, Filter, CheckCheck, MessageCircle, RefreshCw, Trophy, ArrowLeft, Images,
} from 'lucide-react';
import { Avatar, Empty, Seg, Spinner, Stars, useConfirm, useToast } from '../../components/ui.jsx';
import { api, post, patch, fmtTime, fmtDateTime, timeAgo } from '../../lib/api.js';
import { RUBRIC_DIMS } from '../../core/rubric.js';
import ModelStage from '../../three/ModelStage.jsx';
import Thumb from '../../components/Thumb.jsx';
import { specCacheKey } from '../../lib/thumbs.js';
import { groupList } from '../../core/specOps.js';
import { isExhibitLevel, isExhibitWork } from '../../core/gallery.js';
import { exportSpec } from '../../core/exportModel.js';

const TABS = ['pending', 'approved', 'rejected', 'all'];
const TAB_LABEL = { pending: '待审核', approved: '已通过', rejected: '已退回', all: '全部' };

export default function ReviewPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const { refreshOverview, addNotif } = useOutletContext() || {};
  const [assignments, setAssignments] = useState([]);
  if (!id) return <ReviewHome assignments={assignments} setAssignments={setAssignments} />;

  return <ReviewWorks key={id} assignmentId={id} initialWorkId={params.get('work')} />;
}

function ReviewHome({ assignments, setAssignments }) {
  const nav = useNavigate();
  useEffect(() => {
    api('/assignments').then((d) => setAssignments(d.assignments || [])).catch(() => {});
  }, [setAssignments]);
  return (
    <div className="page-fade">
      <div className="page-head">
        <div>
          <div className="eyebrow-line"><span className="pulse-dot" /> P05 · 机器预审 + 教师终审</div>
          <h1 className="page-title">先选一节课，再审作品。<span className="title-soft">通过审核，才会进入展厅。</span></h1>
          <p className="page-sub">量规建议分已经算好：部件结构、修改记录、说明文本三条证据都在作品旁边。你只需要确认或调整，再点通过。</p>
        </div>
      </div>
      {!assignments.length && <div className="card"><div className="hstack g8 muted" style={{ padding: 30 }}><Spinner /> 正在加载课堂…</div></div>}
      <div className="review-home-grid">
        {assignments.map((a) => (
          <button type="button" key={a.id} className="review-home-card card hoverable" onClick={() => nav(`/teacher/review/${a.id}`)}>
            <div className="hstack g6 wrap mb8">
              <span className={`tag ${a.status === 'active' ? 'coral' : a.status === 'ready' ? 'sun' : 'gray'}`}>{a.status === 'active' ? `上课中 · ${a.phaseName}` : a.status === 'ready' ? '待开始' : '已结束'}</span>
              <span className="tag">{a.className}</span>
            </div>
            <div className="rh-title">{a.title}</div>
            <div className="rh-meta">
              <div><b>{a.submitted}</b><span>已提交</span></div>
              <div><b>{a.approved}</b><span>已通过</span></div>
              <div><b>{Math.max(0, a.submitted - a.approved)}</b><span>待处理</span></div>
              <div><b>{a.total}</b><span>班级人数</span></div>
            </div>
            <div className="rh-foot"><span>{a.startedAt ? fmtTime(a.startedAt, true) : '尚未开始'}</span><span className="link-more">进入审核 <ChevronRight size={15} /></span></div>
          </button>
        ))}
      </div>
    </div>
  );
}

function ReviewWorks({ assignmentId, initialWorkId }) {
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { refreshOverview } = useOutletContext() || {};
  const [detail, setDetail] = useState(null);
  const [works, setWorks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('pending');
  const [activeId, setActiveId] = useState(initialWorkId ? Number(initialWorkId) : null);
  const [scores, setScores] = useState({ structure: 2, iteration: 2, expression: 2 });
  const [comment, setComment] = useState('');
  const [featured, setFeatured] = useState(false);
  const [exhibit, setExhibit] = useState(false);
  const [busy, setBusy] = useState('');
  const [decompose, setDecompose] = useState(false);
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [expBusy, setExpBusy] = useState('');
  const doExport = async (fmt) => {
    if (!active?.spec) return;
    setExpBusy(fmt);
    try { const r = await exportSpec(fmt, active.spec, `${active.studentName || '学生'}-${active.title || '作品'}`); toast(`已导出 ${r.filename}（${Math.max(1, Math.round(r.size / 1024))} KB）`, { type: 'success' }); }
    catch (e) { toast(e.message || '导出失败', { type: 'error' }); } finally { setExpBusy(''); }
  };

  const load = useCallback(async (keepActive = false) => {
    try {
      const [d, w] = await Promise.all([api(`/assignments/${assignmentId}`), api(`/assignments/${assignmentId}/works`)]);
      setDetail(d);
      const list = w.works || [];
      setWorks(list);
      setActiveId((prev) => {
        if (keepActive && prev && list.some((x) => x.id === prev)) return prev;
        if (initialWorkId && list.some((x) => x.id === Number(initialWorkId))) return Number(initialWorkId);
        const pend = list.find((x) => x.status === 'submitted' || x.status === 'pending_review');
        return (pend || list[0])?.id || null;
      });
    } catch (e) { toast(e.message, { type: 'error' }); } finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignmentId]);

  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => ({
    pending: works.filter((w) => w.status === 'submitted' || w.status === 'pending_review').length,
    approved: works.filter((w) => w.status === 'approved').length,
    rejected: works.filter((w) => w.status === 'rejected').length,
    all: works.length,
  }), [works]);

  useEffect(() => {
    if (tab !== 'all' && counts[tab] === 0 && tab !== 'all') {
      // 如果当前页签空了，自动切到有内容的页签
      if (counts.pending) setTab('pending'); else if (counts.approved) setTab('approved'); else if (counts.rejected) setTab('rejected');
    }
  }, [counts, tab]);

  const list = useMemo(() => {
    let arr = works;
    if (tab === 'pending') arr = works.filter((w) => w.status === 'submitted' || w.status === 'pending_review');
    else if (tab === 'approved') arr = works.filter((w) => w.status === 'approved');
    else if (tab === 'rejected') arr = works.filter((w) => w.status === 'rejected');
    else arr = works.slice().sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
    // 待复核（机器命中）排在前面
    if (tab === 'pending' || tab === 'all') arr = arr.slice().sort((a, b) => (a.status === 'pending_review' ? 0 : 1) - (b.status === 'pending_review' ? 0 : 1) || (a.submittedAt || 0) - (b.submittedAt || 0));
    return arr;
  }, [works, tab]);

  const active = works.find((w) => w.id === activeId) || null;
  const activeSpec = active?.spec || null;
  const activeGroups = useMemo(() => (activeSpec ? groupList(activeSpec) : []), [activeSpec]);
  const activePicked = selectedGroups[0] ? activeGroups.find((g) => g.group === selectedGroups[0]) || null : null;

  useEffect(() => {
    if (!active) return;
    const base = active.teacherScores || active.suggested?.scores || { structure: 2, iteration: 2, expression: 2 };
    setScores({ ...base });
    setComment(active.teacherComment || '');
    setFeatured(!!active.isFeatured);
    setExhibit(isExhibitLevel(active.galleryLevel));
    setDecompose(false);
    setSelectedGroups([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, active?.status]);

  const select = (w) => { setActiveId(w.id); };

  const approve = async () => {
    if (!active) return;
    setBusy('approve');
    try {
      const d = await post(`/works/${active.id}/review`, { action: 'approve', comment, scores, isFeatured: featured, inGallery: exhibit || featured });
      setWorks((l) => l.map((x) => (x.id === active.id ? { ...x, ...d.work, studentName: x.studentName, seatNo: x.seatNo } : x)));
      toast(`已通过《${active.title}》，${featured ? '已设为校级精选' : exhibit ? '已入选班级展厅' : '已收进学生的私人展厅'}`, { type: 'success' });
      refreshOverview?.();
      // 自动跳到下一件待审核
      const next = works.find((x) => x.id !== active.id && (x.status === 'submitted' || x.status === 'pending_review'));
      if (next) setActiveId(next.id);
    } catch (e) { toast(e.message, { type: 'error' }); } finally { setBusy(''); }
  };

  const reject = async () => {
    if (!active) return;
    const reason = comment.trim() || '请按照量规再改一处：换个部件样式或把设计说明写清楚，然后再提交。';
    const ok = await confirm({ title: `退回《${active.title}》让 ${active.studentName} 修改？`, text: `退回理由会显示在学生端：\n“${reason}”`, okText: '退回修改', danger: true });
    if (!ok) return;
    setBusy('reject');
    try {
      const d = await post(`/works/${active.id}/review`, { action: 'reject', reason });
      setWorks((l) => l.map((x) => (x.id === active.id ? { ...x, ...d.work, studentName: x.studentName, seatNo: x.seatNo } : x)));
      toast(`已退回给 ${active.studentName}，TA 会收到修改提示`, { type: 'info' });
      refreshOverview?.();
      const next = works.find((x) => x.id !== active.id && (x.status === 'submitted' || x.status === 'pending_review'));
      if (next) setActiveId(next.id);
    } catch (e) { toast(e.message, { type: 'error' }); } finally { setBusy(''); }
  };

  const saveMeta = async () => {
    if (!active) return;
    setBusy('save');
    try {
      const d = await patch(`/works/${active.id}`, { isFeatured: featured, inGallery: exhibit || featured, teacherComment: comment, teacherScores: scores });
      setWorks((l) => l.map((x) => (x.id === active.id ? { ...x, ...d.work, studentName: x.studentName, seatNo: x.seatNo } : x)));
      toast('已保存评分、评语与展厅设置', { type: 'success' });
    } catch (e) { toast(e.message, { type: 'error' }); } finally { setBusy(''); }
  };

  const bulkApprove = async () => {
    const ids = works.filter((w) => w.status === 'submitted').map((w) => w.id);
    if (!ids.length) { toast('没有“机器预审通过”的待审核作品（待复核作品需要逐件确认）', { type: 'info' }); return; }
    const ok = await confirm({ title: `一键通过 ${ids.length} 件作品？`, text: '只处理机器预审通过、未被标记的待审核作品；系统用建议分写入量规得分，并全部收进各自学生的私人展厅。优秀作品可以之后再单独入选班级展厅。', okText: `通过 ${ids.length} 件` });
    if (!ok) return;
    setBulkBusy(true);
    try {
      const d = await post(`/assignments/${assignmentId}/bulk-approve`, { workIds: ids });
      toast(`已通过 ${d.approved} 件作品`, { type: 'success' });
      await load(true);
      refreshOverview?.();
    } catch (e) { toast(e.message, { type: 'error' }); } finally { setBulkBusy(false); }
  };

  const suggested = active?.suggested;
  const total = scores.structure + scores.iteration + scores.expression;
  const level = total >= 8 ? '优秀' : total >= 6 ? '良好' : total >= 4 ? '合格' : '待提升';

  if (loading) return <div className="page-fade"><div className="hstack g8 muted" style={{ padding: 40 }}><Spinner /> 正在加载作品…</div></div>;

  return (
    <div className="page-fade">
      <div className="page-head compact">
        <div>
          <button type="button" className="back-link" onClick={() => nav('/teacher/review')}><ArrowLeft size={15} /> 全部课堂</button>
          <h1 className="page-title">作品审核 · <span className="title-soft">{detail?.taskCard?.title || '课堂作品'}</span></h1>
          <p className="page-sub">{detail?.class?.name} · {detail?.totalStudents} 人 · 已提交 {counts.pending + counts.approved + counts.rejected} 件 · 待审核 {counts.pending} 件 · 已通过 {counts.approved} 件</p>
        </div>
        <div className="hstack g8 wrap">
          <Link to={`/teacher/board/${assignmentId}`} className="btn outline"><Eye size={16} /> 回到课堂看板</Link>
          <button type="button" className="btn primary" onClick={bulkApprove} disabled={bulkBusy}><CheckCheck size={16} /> {bulkBusy ? '处理中…' : '一键通过机器预审通过的作品'}</button>
        </div>
      </div>

      {!works.length ? (
        <div className="card"><Empty icon={<ShieldCheck size={28} />} title="还没有学生提交作品" text="学生提交后会立刻出现在这里，并带上文字 / 图片 / 模型三层机器预审的结果与量规建议分。" action={<Link to={`/teacher/board/${assignmentId}`} className="btn primary mt8"><Eye size={16} /> 去看板看看进度</Link>} /></div>
      ) : (
        <div className="review-layout">
          {/* 左：作品列表 */}
          <div className="review-list card">
            <div className="review-tabs">
              {TABS.map((t) => <button type="button" key={t} className={`rtab ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)}>{TAB_LABEL[t]}<em>{counts[t]}</em></button>)}
            </div>
            <div className="review-items">
              {list.map((w) => (
                <button type="button" key={w.id} className={`ritem ${activeId === w.id ? 'on' : ''} ${w.status === 'pending_review' ? 'flagged' : ''}`} onClick={() => select(w)}>
                  <div className="ritem-thumb"><Thumb spec={w.spec} cacheKey={specCacheKey(`rv-${w.id}`, w.spec)} size={180} src={w.thumbnail} /></div>
                  <div className="ritem-info">
                    <div className="ritem-top"><b>{w.studentName}</b><span className="ritem-seat">No.{String(w.seatNo).padStart(2, '0')}</span></div>
                    <div className="ritem-title">{w.title}</div>
                    <div className="hstack g4 wrap">
                      {w.status === 'pending_review' && <span className="tag sun"><CircleAlert size={11} /> 待复核</span>}
                      {w.status === 'submitted' && <span className="tag blue">待审核</span>}
                      {w.status === 'approved' && <span className="tag mint"><Check size={11} /> 已通过{w.isFeatured ? ' · 校级精选' : isExhibitWork(w) ? ' · 班级展' : ''}</span>}
                      {w.status === 'rejected' && <span className="tag red">已退回</span>}
                      {w.status !== 'rejected' && w.totalScore !== undefined && null}
                    </div>
                    <div className="ritem-time">{w.submittedAt ? timeAgo(w.submittedAt) : ''} 提交</div>
                  </div>
                </button>
              ))}
              {!list.length && <div className="review-empty">这个分类下暂时没有作品。</div>}
            </div>
          </div>

          {/* 右：审核工作台 */}
          {active ? (
            <div className="review-main">
              <div className="review-viewer card">
                <div className="rv-stage">
                  <ModelStage
                    spec={activeSpec}
                    selectedGroups={selectedGroups}
                    onSelectGroup={(g) => setSelectedGroups(g ? [g] : [])}
                    orbit
                    selectable
                    autoRotate={!decompose && !selectedGroups.length}
                    autoRotateSpeed={0.8}
                    decompose={decompose}
                    fitToken={`review-${active.id}`}
                    pad={1.0}
                  />
                  <div className="rv-tools">
                    <button type="button" className={`tool-chip ${decompose ? 'on' : ''}`} onClick={() => { setDecompose((v) => !v); setSelectedGroups([]); }}><Layers size={14} /> {decompose ? '合起来' : '拆解看部件'}</button>
                    <span className="rv-export"><span>导出</span>{['glb', 'obj', '3mf', 'stl'].map((f) => <button type="button" key={f} className="tool-chip" onClick={() => doExport(f)} disabled={!!expBusy}>{f.toUpperCase()}</button>)}</span>
                    <span className="tool-hint" aria-live="polite">{activePicked ? `已选中：${activePicked.label}${activePicked.replaceable ? ' · 可换样式' : ''}（点空白处取消）` : '拖拽旋转 · 点部件选中，看看它叫什么'}</span>
                  </div>
                  <div className="rv-badge"><Avatar name={active.studentName} color={active.spec?.palette?.primary || '#F25A2B'} size={26} /><b>{active.studentName}</b><span>No.{String(active.seatNo).padStart(2, '0')}</span></div>
                </div>
                <div className="rv-info">
                  <div className="rv-title-row">
                    <div><div className="rv-title">{active.title}</div><div className="rv-sub">{active.submittedAt ? `${fmtDateTime(active.submittedAt)} 提交` : ''}{active.revision > 1 ? ` · 第 ${active.revision} 次提交` : ''}</div></div>
                    <div className="hstack g6">
                      {active.status === 'pending_review' && <span className="tag sun"><CircleAlert size={12} /> 机器预审命中待复核</span>}
                      {active.status === 'submitted' && <span className="tag mint"><Check size={12} /> 机器预审通过</span>}
                      {active.status === 'approved' && <span className="tag mint"><Check size={12} /> 已通过 · {fmtTime(active.reviewedAt, true)}</span>}
                      {active.status === 'rejected' && <span className="tag red"><RotateCcw size={12} /> 已退回</span>}
                    </div>
                  </div>
                  <div className="rv-quote"><span>学生描述</span><p>“{active.prompt || '—'}”</p></div>
                  <div className="rv-quote mint"><span>设计说明</span><p>“{active.explanation || '（没有写说明）'}”</p></div>
                  {active.preReview && (
                    <div className="rv-layers">
                      <div className="rv-layers-title"><ShieldCheck size={14} /> 三层机器预审</div>
                      <div className="rv-layer-chips">
                        {active.preReview.layers.filter((l) => l.layer !== '教师终审').map((l, i) => (
                          <span key={i} className={`layer-chip ${l.level}`} title={l.reason || ''}>{l.layer === '文字' ? <Type size={12} /> : l.layer === '图片' ? <ImageIcon size={12} /> : <Box size={12} />} {l.target} · {l.level === 'pass' ? '通过' : l.level === 'review' ? '待复核' : '拦截'}</span>
                        ))}
                      </div>
                      {active.preReview.flagged?.length > 0 && <div className="rv-layer-warn"><CircleAlert size={14} /> {active.preReview.flagged.map((f) => f.reason).filter(Boolean).join('；')}</div>}
                    </div>
                  )}
                  {active.reviewReason && active.status === 'rejected' && <div className="rv-reject-note">退回理由：{active.reviewReason}</div>}
                </div>
              </div>

              {/* 量规 */}
              <div className="review-rubric card">
                <div className="rr-head">
                  <div>
                    <h3><Sparkles size={17} /> 三维量规 · {active.teacherScores ? '教师已确认' : '系统建议分'}</h3>
                    <p>点击星星即可调整；建议分由部件结构、修改记录、说明文本三类证据自动算出，教师确认或调整后才生效。</p>
                  </div>
                  <div className={`rr-total level-${level}`}><b>{total}</b><span>/ 9 · {level}</span></div>
                </div>
                <div className="rr-dims">
                  {RUBRIC_DIMS.map((d) => {
                    const val = scores[d.key];
                    const sug = suggested?.scores?.[d.key];
                    const reason = suggested?.reasons?.[d.key];
                    return (
                      <div className="rr-dim" key={d.key}>
                        <div className="rr-dim-head">
                          <div><b>{d.name}</b><span>{d.hint}</span></div>
                          <div className="hstack g8">
                            {sug !== undefined && <span className="rr-sug">系统建议 {sug} 分</span>}
                            <Stars value={val} max={3} size={21} onChange={(v) => setScores((s) => ({ ...s, [d.key]: v }))} />
                          </div>
                        </div>
                        {reason && <div className="rr-reason"><Check size={13} /> {reason}</div>}
                        <div className="rr-scale"><span className={val === 1 ? 'on' : ''}>1 分</span><span className={val === 2 ? 'on' : ''}>2 分</span><span className={val === 3 ? 'on' : ''}>3 分</span></div>
                      </div>
                    );
                  })}
                </div>
                {suggested?.evidence && (
                  <div className="rr-evidence">
                    <span>自动采集证据</span>
                    <em>部件组 <b>{suggested.evidence.groups}</b></em>
                    <em>零件 <b>{suggested.evidence.parts}</b></em>
                    <em>可替换组 <b>{suggested.evidence.replaceable}</b></em>
                    <em>修改 <b>{suggested.evidence.modCount}</b> 次</em>
                    <em>换样式 <b>{suggested.evidence.replaceCount}</b> 次</em>
                    <em>说明 <b>{suggested.evidence.textLength}</b> 字</em>
                  </div>
                )}
                <div className="rr-comment">
                  <label className="field-label">教师评语（会展示在家长只读链接里）</label>
                  <textarea className="textarea" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="写一句具体的肯定，或者一条可操作的修改建议…" maxLength={200} />
                  <div className="rr-gallery-opts">
                    <label className={`feature-toggle ${exhibit ? 'on' : ''}`}>
                      <input type="checkbox" checked={exhibit} onChange={(e) => { const v = e.target.checked; setExhibit(v); if (!v) setFeatured(false); }} />
                      <span className="ft-box">{exhibit ? <Check size={13} /> : <Images size={13} />}</span>
                      <span><b>入选班级展厅</b><em>只把优秀作品放进班级展；不入选也会自动收进学生自己的私人展厅</em></span>
                    </label>
                    <label className={`feature-toggle ${featured ? 'on' : ''}`}>
                      <input type="checkbox" checked={featured} onChange={(e) => { const v = e.target.checked; setFeatured(v); if (v) setExhibit(true); }} />
                      <span className="ft-box"><Star size={13} /></span>
                      <span><b>设为校级精选</b><em>同时进入班级展与校园展厅，用于开放日与学校大屏展示</em></span>
                    </label>
                  </div>
                  <div className="rr-comment-foot">
                    <span className="rr-result-hint">{active.status === 'approved' ? '保存后' : '通过后'}：{featured ? '进班级展厅 + 校级精选 + 学生私人展厅' : exhibit ? '进班级展厅 + 学生私人展厅' : '只收进学生自己的私人展厅'}</span>
                    <div className="hstack g8 wrap">
                      {active.status === 'approved' && <button type="button" className="btn outline sm" onClick={saveMeta} disabled={!!busy}>{busy === 'save' ? <Spinner size={14} /> : <Check size={15} />} 保存评分、评语与展厅设置</button>}
                      <button type="button" className="btn outline" onClick={reject} disabled={!!busy || active.status === 'rejected'}><RotateCcw size={15} /> 退回修改</button>
                      {active.status !== 'approved' && <button type="button" className="btn primary lg" onClick={approve} disabled={!!busy}>{busy === 'approve' ? <Spinner light size={16} /> : <ShieldCheck size={17} />} {featured ? '通过并设为校级精选' : exhibit ? '通过并入选班级展厅' : '通过审核'}</button>}
                    </div>
                  </div>
                </div>
                <div className="rr-foot-note"><ShieldCheck size={13} /> 通过即写入教师终审日志；所有已通过作品都会自动收进学生自己的私人展厅，勾选“入选班级展厅”才会出现在班级展厅。退回需要学生修改后重新提交，不会进入任何展厅。</div>
              </div>
            </div>
          ) : (
            <div className="review-main"><div className="card"><Empty icon={<ShieldCheck size={26} />} title="从左侧选一件作品开始审核" text="或者点右上角“一键通过机器预审通过的作品”，把没问题的作品批量放行。" /></div></div>
          )}
        </div>
      )}
    </div>
  );
}
