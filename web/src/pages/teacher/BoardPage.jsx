import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import {
  Play, Pause, SkipForward, Megaphone, Send, RefreshCw, Users, Clock, ShieldCheck, ChevronRight, ArrowLeft, Eye, RotateCcw,
  CheckCircle2, CircleAlert, Zap, X, Layers, BookOpen, Sparkles, MessageCircle, ArrowUpRight, Square, Timer, Search, Radio, BarChart3,
} from 'lucide-react';
import { Avatar, Empty, Spinner, useConfirm, useToast } from '../../components/ui.jsx';
import { api, post, timeAgo, fmtTime } from '../../lib/api.js';
import { useCountdown } from '../../lib/hooks.js';
import { useSSE } from '../../lib/useSSE.js';
import ModelStage from '../../three/ModelStage.jsx';
import Thumb from '../../components/Thumb.jsx';
import { specCacheKey } from '../../lib/thumbs.js';

const STATUS_META = {
  idle: { label: '未开始', cls: 'gray' },
  confirming: { label: '构思确认', cls: 'sun' },
  built: { label: '已生成', cls: 'blue' },
  editing: { label: '修改中', cls: 'violet' },
  gen_failed: { label: '生成失败', cls: 'red' },
  submitted: { label: '已提交', cls: 'mint' },
};
const WORK_STATUS = {
  draft: { label: '草稿', cls: 'gray' }, submitted: { label: '待审核', cls: 'blue' }, pending_review: { label: '待复核', cls: 'sun' },
  approved: { label: '已通过', cls: 'mint' }, rejected: { label: '已退回', cls: 'red' },
};
const EVENT_LABELS = {
  intent: '写下描述', confirm: '确认描述', generate_start: '开始生成', generate_ok: '生成完成', generate_fail: '生成失败',
  fallback_used: '套用兜底模板', recolor: '换颜色', replace: '换部件样式', scale: '调大小', move: '挪位置', rotate: '转方向',
  duplicate: '复制部件', reset: '重置修改', undo: '撤销', redo: '重做', explain: '写设计说明', submit: '当堂提交', help: '举手求助',
  nudged: '老师提醒', variant_open: '查看部件样式', decompose: '拆解查看',
};

const FILTERS = [
  { value: 'all', label: '全部' }, { value: 'attention', label: '需关注' }, { value: 'working', label: '创作中' },
  { value: 'submitted', label: '已提交' }, { value: 'idle', label: '未开始' },
];

export default function BoardPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { teacher, refreshOverview } = useOutletContext();
  const [detail, setDetail] = useState(null);
  const [assignment, setAssignment] = useState(null);
  const [board, setBoard] = useState(null);
  const [err, setErr] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('attention');
  const [kw, setKw] = useState('');
  const [drawerId, setDrawerId] = useState(null);
  const [busyAction, setBusyAction] = useState('');
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [previewMode, setPreviewMode] = useState('work'); // work | sample
  const refreshTimer = useRef(null);
  const boardRef = useRef(null);
  boardRef.current = board;

  const loadAll = useCallback(async () => {
    try {
      const [d, b] = await Promise.all([api(`/assignments/${id}`), api(`/assignments/${id}/board`)]);
      setDetail(d); setBoard(b); setAssignment(b.assignment || d.assignment); setErr('');
    } catch (e) { setErr(e.message); }
  }, [id]);

  const refreshBoard = useCallback(async () => {
    try { const b = await api(`/assignments/${id}/board`); setBoard(b); if (b.assignment) setAssignment(b.assignment); } catch { /* ignore */ }
  }, [id]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const scheduleBoard = () => {
    clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => { refreshBoard(); refreshOverview(); }, 260);
  };

  const classId = assignment?.classId || detail?.class?.id;
  const sse = useSSE(classId ? [`class:${classId}`, `teacher:${teacher.id}`] : [], (name, data) => {
    if (name === 'assignment' && data.assignment && String(data.assignment.id) === String(id)) {
      setAssignment(data.assignment);
      scheduleBoard();
    } else if (name === 'board' || name === 'job' || name === 'phase' || name === 'student' || name === 'fallback') {
      scheduleBoard();
    }
  }, !!classId);

  // 轮询兜底（SSE 断开时每 5 秒刷新一次看板）
  useEffect(() => {
    if (sse === 'online') return undefined;
    const t = setInterval(refreshBoard, 5000);
    return () => clearInterval(t);
  }, [sse, refreshBoard]);

  const cd = useCountdown(assignment);

  const ctl = async (action, extra = {}, confirmOpts = null) => {
    if (confirmOpts) { const ok = await confirm(confirmOpts); if (!ok) return; }
    setBusyAction(action);
    try {
      const d = await post(`/assignments/${id}/control`, { action, ...extra });
      setAssignment(d.assignment);
      if (d.message) toast(d.message, { type: 'success', duration: 2200 });
      setTimeout(refreshBoard, 350);
      refreshOverview();
    } catch (e) { toast(e.message, { type: 'error' }); } finally { setBusyAction(''); }
  };

  const students = board?.students || [];
  const stats = board?.stats || { total: 0, submitted: 0, approved: 0, pendingReview: 0, editing: 0, built: 0, confirming: 0, idle: 0, stuck: 0, gen_failed: 0 };
  const list = useMemo(() => {
    let arr = students.slice();
    if (filter === 'attention') arr = arr.filter((s) => s.flags.length > 0 || s.status === 'gen_failed');
    else if (filter === 'working') arr = arr.filter((s) => ['confirming', 'built', 'editing', 'gen_failed'].includes(s.status));
    else if (filter === 'submitted') arr = arr.filter((s) => s.status === 'submitted');
    else if (filter === 'idle') arr = arr.filter((s) => s.status === 'idle');
    if (kw.trim()) arr = arr.filter((s) => s.name.includes(kw.trim()) || String(s.seatNo) === kw.trim());
    if (sort === 'seat') arr.sort((a, b) => a.seatNo - b.seatNo);
    else {
      const score = (s) => {
        let n = 0;
        if (s.flags.some((f) => f.code === 'help')) n += 100;
        if (s.status === 'gen_failed') n += 90;
        n += s.flags.length * 20;
        if (s.status === 'confirming') n += 12;
        if (s.status === 'submitted') n -= 60;
        return n;
      };
      arr.sort((a, b) => score(b) - score(a) || a.seatNo - b.seatNo);
    }
    return arr;
  }, [students, filter, sort, kw]);

  const selected = students.find((s) => s.id === drawerId) || null;
  const phase = assignment?.phase ?? 0;
  const card = detail?.taskCard || null;
  const isLive = assignment?.status === 'active';
  const isReady = assignment?.status === 'ready';
  const isEnded = assignment?.status === 'ended';

  const nextLabel = phase === 0 ? '进入拆解范作' : phase === 1 ? '开放创作' : phase === 2 ? '进入量规点评' : '结束并收卷';
  const workPct = stats.total ? Math.round((stats.submitted / stats.total) * 100) : 0;

  if (err) return <div className="page-fade"><div className="card pad"><Empty icon={<CircleAlert size={26} />} title="没有找到这节课堂" text={err} action={<button className="btn primary mt8" onClick={() => nav('/teacher')}>返回总览</button>} /></div></div>;
  if (!assignment && !detail) return <div className="page-fade"><div className="hstack g8 muted" style={{ padding: 40 }}><Spinner /> 正在打开课堂看板…</div></div>;

  return (
    <div className="page-fade board-page">
      {/* 顶部：课堂信息 + 环节 + 倒计时 */}
      <div className={`board-top ${isReady ? 'ready' : ''}`}>
        <div className="board-top-bg" />
        <div className="board-top-main">
          <div className="board-crumb">
            <button type="button" className="board-back" onClick={() => nav('/teacher')}><ArrowLeft size={15} /> 总览</button>
            <span className="tag dark">{detail?.class?.name} · {detail?.class?.grade}</span>
            {isLive && <span className="tag coral"><i className="pulse-dot light" /> 正在上课</span>}
            {isReady && <span className="tag sun">待开始</span>}
            {isEnded && <span className="tag gray">已结束</span>}
            {isLive && assignment?.paused && <span className="tag sun">计时已暂停</span>}
          </div>
          <h1 className="board-title">《{assignment?.title}》</h1>
          <div className="board-stepper">
            {(assignment?.phases || []).map((p, i) => {
              const st = isLive ? (i < phase ? 'done' : i === phase ? 'now' : 'todo') : isEnded ? 'done' : (i === 0 ? 'next' : 'todo');
              return (
                <div className={`bs-step ${st}`} key={p.key}>
                  <span className="bs-num">{st === 'done' ? <CheckCircle2 size={15} /> : i + 1}</span>
                  <div><b>{p.name}</b><em>{p.minutes} 分钟</em></div>
                  {i < 3 && <span className="bs-line" />}
                </div>
              );
            })}
          </div>
        </div>
        <div className="board-top-right">
          {isLive ? (
            <>
              <div className={`board-timer ${cd.urgent ? 'urgent' : ''}`}>{cd.text}</div>
              <div className="board-timer-label">{assignment?.paused ? '已暂停' : `${assignment?.phaseName}剩余`}</div>
            </>
          ) : isReady ? (
            <div className="board-ready-tag"><Timer size={22} /><div><b>40 分钟课堂</b><span>开始后自动计时与推进</span></div></div>
          ) : (
            <div className="board-ready-tag"><ShieldCheck size={22} /><div><b>课堂已归档</b><span>仍可查看过程与审核</span></div></div>
          )}
        </div>
      </div>

      {/* 控制条 */}
      <div className="board-controls card">
        <div className="board-controls-left">
          {isReady && (
            <>
              <button type="button" className="btn primary lg" onClick={() => ctl('start')} disabled={busyAction === 'start'}>{busyAction === 'start' ? <Spinner light size={16} /> : <Play size={17} />} 开始上课</button>
              <span className="hint">开始后学生端立刻进入「情境导入」，创作入口先锁定。</span>
            </>
          )}
          {isLive && (
            <>
              <button type="button" className="btn dark" onClick={() => ctl(assignment.paused ? 'resume' : 'pause')} disabled={!!busyAction}>
                {assignment.paused ? <Play size={16} /> : <Pause size={16} />} {assignment.paused ? '继续计时' : '暂停'}
              </button>
              <button type="button" className="btn primary" onClick={() => ctl('advance', {}, phase === 3 ? { title: '结束本节课并收卷？', text: '结束后学生端提交入口将关闭，未提交的草稿会保留但无法再提交。作品仍可继续审核。', okText: '结束课堂' } : null)} disabled={!!busyAction}>
                {busyAction === 'advance' ? <Spinner light size={15} /> : (phase === 3 ? <Square size={15} /> : <SkipForward size={16} />)} {nextLabel}
              </button>
              <button type="button" className="btn outline" onClick={() => ctl('extend', { minutes: 3 })} disabled={!!busyAction}><Clock size={15} /> 延长 3 分钟</button>
              {phase < 2 && <button type="button" className="btn outline" onClick={() => ctl('unlock')} disabled={!!busyAction}><Zap size={15} /> 提前开放创作</button>}
              {phase <= 1 && (
                <button type="button" className={`btn ${assignment.pushSample ? 'primary' : 'outline'}`} onClick={() => ctl('push_sample', { on: !assignment.pushSample })} disabled={!!busyAction}><Megaphone size={15} /> {assignment.pushSample ? '范作已推送到学生屏' : '推送范作到学生屏'}</button>
              )}
            </>
          )}
          {isEnded && (
            <>
              <span className="tag mint"><ShieldCheck size={13} /> 课堂已结束 {assignment?.endedAt ? `· ${fmtTime(assignment.endedAt, true)}` : ''}</span>
              <Link to={`/teacher/reports/${id}`} className="btn primary"><BarChart3 size={16} /> 查看学情报告</Link>
            </>
          )}
        </div>
        <div className="board-controls-right">
          {card && <Link to={`/teacher/cards?id=${assignment?.taskCardId || detail?.taskCard?.id}`} className="btn ghost sm"><BookOpen size={15} /> 查看任务卡</Link>}
          <Link to={`/teacher/review/${id}`} className="btn ghost sm"><ShieldCheck size={15} /> 审核作品 {stats.submitted > 0 ? `(${stats.submitted})` : ''}</Link>
          <span className={`t-sse ${sse === 'online' ? 'on' : ''}`}><Radio size={13} /> {sse === 'online' ? '实时同步' : '轮询同步中'}</span>
        </div>
      </div>

      {/* 当前环节提示 */}
      {isLive && (
        <div className="board-guide">
          <span className="bg-step">环节 {phase + 1}/4</span>
          <b>{assignment?.phaseName}</b>
          <span className="bg-text">{assignment?.guide}</span>
          {card?.steps?.[phase] && <span className="bg-tip"><Sparkles size={13} /> 教师动作：{card.steps[phase].teacher}</span>}
        </div>
      )}

      {isReady ? (
        <div className="board-prestart card">
          <div className="bps-left">
            <div className="kicker">PRE-FLIGHT · 开课检查</div>
            <h2>这节课准备好了，只差一个“开始”。</h2>
            <p>任务卡《{card?.title}》已经就绪：{detail?.totalStudents || stats.total} 位学生登录后就能看到「情境导入」。先看看流程，确认没问题再开始计时。</p>
            <div className="bps-steps">
              {(card?.steps || []).map((s, i) => (
                <div className="bps-step" key={s.key}><span className="bps-time">{s.minutes}′</span><div><b>{s.title}</b><p>{s.student}</p></div></div>
              ))}
            </div>
            <button type="button" className="btn primary lg" onClick={() => ctl('start')} disabled={busyAction === 'start'}>{busyAction === 'start' ? <Spinner light size={16} /> : <Play size={17} />} 开始上课（40 分钟）</button>
          </div>
          {card?.sampleSpec && (
            <div className="bps-right">
              <div className="tag dark">范作预览</div>
              <ModelStage spec={card.sampleSpec} autoRotate autoRotateSpeed={1.0} decompose={false} fitToken={`pre-${card.id}`} />
              <div className="bps-right-cap">“{card.samplePrompt}”</div>
              <div className="hint">点开课后可在 5–15′ 推送到学生屏并一键拆解</div>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* 学情脉搏 */}
          <div className="board-stats card">
            <div className="bs-main">
              <div className="bs-big"><b className="num">{stats.submitted}</b><span>/ {stats.total} 已提交</span></div>
              <div className="bs-bar">
                <div className="bs-bar-track">
                  <i className="seg-sub" style={{ width: `${workPct}%` }} />
                </div>
                <div className="bs-legend">
                  <span><i className="lg-dot submitted" /> 已提交 {stats.submitted} <em>（待审核 {stats.pendingReview} · 已通过 {stats.approved}）</em></span>
                  <span><i className="lg-dot editing" /> 创作中 {stats.editing + stats.built}</span>
                  <span><i className="lg-dot confirming" /> 构思确认 {stats.confirming}</span>
                  <span><i className="lg-dot idle" /> 未开始 {stats.idle}</span>
                  <span><i className="lg-dot failed" /> 生成失败 {stats.gen_failed}</span>
                  <span className="lg-attention"><i className="lg-dot stuck" /> 需关注 {stats.stuck}</span>
                </div>
              </div>
            </div>
            <div className="bs-rings">
              <MiniRing value={workPct} label="当堂提交率" tone="coral" target={85} />
              <MiniRing value={stats.total ? Math.round(stats.stuck / stats.total * 100) : 0} label="需关注占比" tone="sun" />
              <MiniRing value={stats.total ? Math.round((stats.approved) / stats.total * 100) : 0} label="已通过率" tone="mint" />
            </div>
          </div>

          {/* 工具条 */}
          <div className="board-toolbar">
            <div className="seg">
              {FILTERS.map((f) => {
                const count = f.value === 'all' ? stats.total : f.value === 'attention' ? students.filter((s) => s.flags.length > 0 || s.status === 'gen_failed').length : f.value === 'working' ? students.filter((s) => ['confirming', 'built', 'editing', 'gen_failed'].includes(s.status)).length : f.value === 'submitted' ? stats.submitted : stats.idle;
                return <button key={f.value} className={filter === f.value ? 'on' : ''} onClick={() => setFilter(f.value)}>{f.label}<span className="seg-count">{count}</span></button>;
              })}
            </div>
            <div className="hstack g8 wrap">
              <div className="board-search"><Search size={15} /><input value={kw} onChange={(e) => setKw(e.target.value)} placeholder="搜姓名 / 学号" /></div>
              <div className="seg sm">
                <button className={sort === 'attention' ? 'on' : ''} onClick={() => setSort('attention')}>卡点优先</button>
                <button className={sort === 'seat' ? 'on' : ''} onClick={() => setSort('seat')}>按学号</button>
              </div>
            </div>
          </div>

          {/* 学生卡片 */}
          {!list.length ? (
            <div className="card"><Empty icon={<Users size={26} />} title={filter === 'attention' ? '太棒了，现在没有学生卡住' : '这个筛选下暂时没有学生'} text={filter === 'attention' ? '有学生举手、生成失败或长时间不动时，会自动排到最前面。' : '换一个筛选条件，或等学生开始操作。'} /></div>
          ) : (
            <div className="stu-cards">
              {list.map((s) => <StudentCard key={s.id} s={s} onClick={() => { setDrawerId(s.id); setSelectedGroups([]); setPreviewMode('work'); }} />)}
            </div>
          )}
        </>
      )}

      {selected && (
        <StudentDrawer
          s={selected} assignment={assignment} card={card} onClose={() => setDrawerId(null)}
          onChanged={refreshBoard} selectedGroups={selectedGroups} setSelectedGroups={setSelectedGroups}
          previewMode={previewMode} setPreviewMode={setPreviewMode}
          onOpenReview={() => nav(`/teacher/review/${id}?work=${selected.work?.id || ''}`)}
          isLive={isLive}
        />
      )}
    </div>
  );
}

function MiniRing({ value, label, tone, target }) {
  const r = 25, c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value || 0));
  return (
    <div className={`mini-ring tone-${tone}`}>
      <svg width="66" height="66" viewBox="0 0 66 66">
        <circle cx="33" cy="33" r={r} fill="none" stroke="rgba(28,27,41,.08)" strokeWidth="7" />
        <circle cx="33" cy="33" r={r} fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} transform="rotate(-90 33 33)" />
      </svg>
      <div className="mr-val"><b>{v}%</b></div>
      <div className="mr-label">{label}{target ? ` · 目标 ${target}%` : ''}</div>
    </div>
  );
}

function StudentCard({ s, onClick }) {
  const meta = s.status === 'submitted' && s.work ? (WORK_STATUS[s.work.status] || STATUS_META.submitted) : (STATUS_META[s.status] || STATUS_META.idle);
  const hasThumb = !!s.work?.spec;
  const urgent = s.flags.some((f) => ['help', 'gen_failed'].includes(f.code));
  return (
    <button type="button" className={`stu-card ${urgent ? 'urgent' : ''} ${s.status === 'submitted' ? 'done' : ''} ${s.flags.length ? 'flagged' : ''}`} onClick={onClick}>
      <div className="sc-top">
        <Avatar name={s.name} color={s.avatarColor} size={34} />
        <div className="sc-name"><b>{s.name}</b><span>No.{String(s.seatNo).padStart(2, '0')}</span></div>
        <span className={`tag ${meta.cls}`}>{meta.label}</span>
      </div>
      <div className="sc-thumb">
        {hasThumb ? <Thumb spec={s.work.spec} cacheKey={specCacheKey(`board-${s.work.id}`, s.work.spec)} size={200} /> : (
          <div className="sc-empty">
            {s.status === 'confirming' ? '正在构思描述…' : s.status === 'gen_failed' ? '生成失败，等待兜底' : '还没有开始'}
          </div>
        )}
        {hasThumb && s.work?.title && <span className="sc-title">{s.work.title}</span>}
      </div>
      {s.flags.length > 0 && (
        <div className="sc-flags">{s.flags.slice(0, 2).map((f) => <span key={f.code} className={`flag-chip ${f.code === 'help' ? 'help' : ''}`}>{f.code === 'help' && <Megaphone size={11} />}{f.text}</span>)}</div>
      )}
      <div className="sc-foot">
        <span>修改 <b>{s.modCount}</b> 次</span>
        <span>{s.lastEventAt ? timeAgo(s.lastEventAt) : '暂无动作'}</span>
        <ChevronRight size={14} />
      </div>
    </button>
  );
}

function StudentDrawer({ s, assignment, card, onClose, onChanged, selectedGroups, setSelectedGroups, previewMode, setPreviewMode, onOpenReview, isLive }) {
  const toast = useToast();
  const [nudgeOpen, setNudgeOpen] = useState(false);
  const [nudgeText, setNudgeText] = useState('老师看到你的进度了，按“说→确认→造→改”继续，遇到困难点“找老师帮忙”。');
  const [busy, setBusy] = useState('');
  const spec = previewMode === 'sample' ? card?.sampleSpec : s.work?.spec;
  const w = s.work;
  const pickedLabel = selectedGroups?.[0] && spec ? (spec.parts.find((p) => p.group === selectedGroups[0])?.label || null) : null;
  const meta = s.status === 'submitted' && w ? (WORK_STATUS[w.status] || STATUS_META.submitted) : (STATUS_META[s.status] || STATUS_META.idle);

  const nudge = async () => {
    setBusy('nudge');
    try { await post(`/assignments/${assignment.id}/nudge`, { studentId: s.id, message: nudgeText }); toast(`已提醒 ${s.name}`, { type: 'success' }); setNudgeOpen(false); } catch (e) { toast(e.message, { type: 'error' }); } finally { setBusy(''); }
  };
  const sendFallback = async () => {
    setBusy('fallback');
    try { await post(`/assignments/${assignment.id}/fallback`, { studentId: s.id }); toast(`已给 ${s.name} 发去兜底模板，TA 可以马上开始改`, { type: 'success' }); onChanged(); } catch (e) { toast(e.message, { type: 'error' }); } finally { setBusy(''); }
  };

  return createPortal(
    <div className="drawer-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className="drawer">
        <div className="drawer-head">
          <div className="hstack g10">
            <Avatar name={s.name} color={s.avatarColor} size={42} />
            <div><b className="drawer-name">{s.name}</b><span className="drawer-sub">No.{String(s.seatNo).padStart(2, '0')} · {meta.label}{w?.title ? ` · 《${w.title}》` : ''}</span></div>
          </div>
          <button type="button" className="icon-btn ghost" onClick={onClose} aria-label="关闭"><X size={19} /></button>
        </div>
        <div className="drawer-body">
          {s.flags.length > 0 && <div className="drawer-flags">{s.flags.map((f) => <span key={f.code} className={`flag-chip ${f.code === 'help' ? 'help' : ''}`}>{f.text}</span>)}</div>}
          <div className="drawer-stage card flat">
            {spec ? (
              <ModelStage
                spec={spec}
                selectedGroups={selectedGroups}
                onSelectGroup={(g) => setSelectedGroups(g ? [g] : [])}
                selectable
                autoRotate={!selectedGroups.length && previewMode === 'work'}
                autoRotateSpeed={1.0}
                fitToken={`drawer-${s.id}-${previewMode}-${w?.id || 'none'}-${spec?.seed || 0}`}
              />
            ) : (
              <div className="drawer-nostage">
                {s.status === 'gen_failed' ? <><CircleAlert size={26} /><b>生成没有成功</b><span>可以点下方“发兜底模板”，或提醒学生自己重试。</span></> : s.status === 'confirming' ? <><MessageCircle size={26} /><b>正在构思描述</b><span>{w?.prompt ? `“${w.prompt}”` : '还没写下描述，等 TA 想一想。'}</span></> : <><Layers size={26} /><b>还没有作品</b><span>学生开始“说一句”后，这里会实时出现 TA 的 3D 草稿。</span></>}
              </div>
            )}
            <div className="drawer-stage-tags">
              {card?.sampleSpec && <button type="button" className={`tool-chip ${previewMode === 'sample' ? 'on' : ''}`} onClick={() => setPreviewMode(previewMode === 'sample' ? 'work' : 'sample')}>{previewMode === 'sample' ? '回到学生作品' : '看范作'}</button>}
              {spec && <span className="tool-hint" aria-live="polite">{pickedLabel ? `已选中：${pickedLabel}（点空白处取消）` : '点部件可选中，看看它叫什么 · 拖拽旋转'}</span>}
            </div>
          </div>

          {w && (
            <div className="drawer-metrics">
              <div><b>{spec?.parts?.length || 0}</b><span>零件</span></div>
              <div><b>{s.modCount}</b><span>修改次数</span></div>
              <div><b>{s.undoCount}</b><span>撤销次数</span></div>
              <div><b>{(w.explanation || '').length}</b><span>说明字数</span></div>
            </div>
          )}

          {w?.prompt && (
            <div className="drawer-sec">
              <div className="drawer-sec-title"><MessageCircle size={15} /> 学生的描述</div>
              <div className="drawer-quote">“{w.prompt}”</div>
            </div>
          )}
          {w?.explanation && (
            <div className="drawer-sec">
              <div className="drawer-sec-title"><Sparkles size={15} /> 设计说明</div>
              <div className="drawer-quote mint">“{w.explanation}”</div>
            </div>
          )}

          <div className="drawer-sec">
            <div className="drawer-sec-title"><Clock size={15} /> 过程记录</div>
            {(!s.recentEvents || !s.recentEvents.length) ? <div className="hint">还没有过程记录。</div> : (
              <ul className="timeline">
                {s.recentEvents.map((e, i) => (
                  <li key={i}><span className="tl-dot" /><span className="tl-name">{EVENT_LABELS[e.type] || e.type}</span><span className="tl-time">{timeAgo(e.at)}</span></li>
                ))}
              </ul>
            )}
          </div>

          {nudgeOpen && (
            <div className="nudge-box">
              <div className="hstack g6 wrap mb8">
                {['别着急，先说说你想造什么颜色、什么特点？', '试试“换样式”，换一个部件就会不一样。', '时间还够，写完设计说明再提交。', '可以用兜底模板先开始，再慢慢改。'].map((m) => (
                  <button type="button" key={m} className="chip" onClick={() => setNudgeText(m)}>{m.length > 14 ? m.slice(0, 14) + '…' : m}</button>
                ))}
              </div>
              <textarea className="textarea" rows={2} value={nudgeText} onChange={(e) => setNudgeText(e.target.value)} />
              <div className="hstack g8" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
                <button type="button" className="btn sm ghost" onClick={() => setNudgeOpen(false)}>取消</button>
                <button type="button" className="btn sm primary" onClick={nudge} disabled={busy === 'nudge'}><Send size={14} /> 发送提醒</button>
              </div>
            </div>
          )}
        </div>
        <div className="drawer-foot">
          <button type="button" className="btn outline grow" onClick={() => setNudgeOpen((v) => !v)} disabled={!isLive}><Send size={15} /> 提醒他</button>
          <button type="button" className="btn dark grow" onClick={sendFallback} disabled={busy === 'fallback' || s.status === 'submitted'}>{busy === 'fallback' ? <Spinner light size={15} /> : <ShieldCheck size={15} />} 发兜底模板</button>
          {s.status === 'submitted' && <button type="button" className="btn primary grow" onClick={onOpenReview}><Eye size={15} /> 去审核</button>}
        </div>
      </aside>
    </div>,
    document.body
  );
}
