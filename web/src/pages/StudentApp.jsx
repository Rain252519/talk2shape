import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Mic, Sparkles, Send, Undo2, Redo2, RotateCcw, Layers, Palette, Maximize2, Plus, Minus, Copy, Check, X, ChevronRight, ChevronLeft,
  Clock, CloudOff, Cloud, ShieldCheck, MessageCircle, HandHelping, Lightbulb, Pencil, Eraser, RefreshCw, TriangleAlert, CircleAlert,
  CheckCircle2, ArrowRight, Lock, Unlock, Boxes, Save, WifiOff, Wifi, Play, Star, LogOut, BookOpen, Target, Trophy, Eye, Images, ExternalLink,
} from 'lucide-react';
import { Avatar, BrandLockup, BrandMark, Modal, Spinner, Stars, useToast, useConfirm } from '../components/ui.jsx';
import { api, post, fmtTime, timeAgo } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';
import { useSSE } from '../lib/useSSE.js';
import { useCountdown, formatMs } from '../lib/hooks.js';
import ModelStage from '../three/ModelStage.jsx';
import Thumb from '../components/Thumb.jsx';
import { specCacheKey } from '../lib/thumbs.js';
import { renderSpecToDataURL } from '../three/renderThumbnail.js';
import { groupList, setGroupColor, swapGroupVariant, scaleGroupBy, moveGroupBy, rotateGroupBy, duplicateGroup, setWholeScale, setWholeRotation, setWholePalette, autoAlign, QUICK_SWATCHES, ensureXf } from '../core/specOps.js';
import { VARIANT_OPTIONS } from '../core/build/variants.js';
import { EXTRA_CATALOG, parseExtrasInput, repairLegacyWingAnchor } from '../core/build/extras.js';
import { isExhibitWork } from '../core/gallery.js';
import { exportSpec } from '../core/exportModel.js';
import '../student.css';

const INSPIRE = [
  '一辆红色的小汽车，圆润的车身，四个轮子，一个大尾翼',
  '一只戴着生日帽的橘色小猫，圆滚滚的，笑眯眯的',
  '一座粉色屋顶的小房子，门口有小花园，屋顶有烟囱',
  '一个蓝色机器人，方方的脑袋，胸口有按钮，背着一对小翅膀',
  '一个三层生日蛋糕，带笑脸，上面有蜡烛和草莓',
  '一个太空主题的蓝色书包，上面有星星和笑脸',
  '一艘小帆船，圆圆的舷窗，插着一面小旗',
  '一只圆滚滚的小企鹅，笑眯眯的，戴着一顶小帽子',
  '一列蓝色小火车，会冒烟，车头挂着灯',
  '一盏黄色台灯，灯罩上有笑脸和小星星',
  '一棵粉色的樱花树，树下有几朵小花',
  '一颗带着星环的土星，旁边有发光的小星星',
];
const SKETCH_COLORS = [
  { hex: '#E5482E', name: '红色' }, { hex: '#F58A27', name: '橙色' }, { hex: '#F6C231', name: '黄色' }, { hex: '#3EA45B', name: '绿色' },
  { hex: '#3B7DE6', name: '蓝色' }, { hex: '#8B5CF6', name: '紫色' }, { hex: '#F48FB4', name: '粉色' }, { hex: '#2C2E3A', name: '黑色' },
];
const MOD_TYPES = ['recolor', 'replace', 'scale', 'move', 'rotate', 'duplicate', 'reset'];
const EVENT_LABELS = {
  intent: '写下描述', confirm: '确认描述', generate_ok: '生成完成', generate_fail: '生成失败', fallback_used: '套用兜底模板', recolor: '换颜色',
  replace: '换部件样式', scale: '调大小', move: '挪位置', rotate: '转方向', duplicate: '复制部件', reset: '重置作品', undo: '撤销', redo: '重做', explain: '写设计说明', submit: '当堂提交', help: '举手求助',
};
const STEPS = [
  { n: 1, name: '说', title: '说一句', sub: '你想造什么' },
  { n: 2, name: '确认', title: '确认', sub: '系统复述给你听' },
  { n: 3, name: '造与改', title: '造与改', sub: '换样式 · 调大小 · 改颜色' },
  { n: 4, name: '交与说', title: '交与说', sub: '写一句说明，当堂提交' },
];
const DRAFT_KEY = (sid, aid) => `dtz_draft_v1_${sid}_${aid}`;

export default function StudentApp() {
  const { session, logout } = useSession();
  const nav = useNavigate();
  const toast = useToast();
  const student = session?.student;
  const [state, setState] = useState(null);
  const [err, setErr] = useState('');
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [jobEvent, setJobEvent] = useState(null); // {job, queue, seq}
  const [lastNudge, setLastNudge] = useState(null);
  const [reviewPing, setReviewPing] = useState(null);
  const [refreshSeq, setRefreshSeq] = useState(0);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const stateRef = useRef(null);
  stateRef.current = state;

  const loadState = useCallback(async () => {
    try {
      const d = await api(`/student/state?studentId=${student.id}`);
      setState(d); setErr('');
      if (d.recentNudge) setLastNudge({ message: d.recentNudge.message, at: d.recentNudge.at });
      return d;
    } catch (e) { setErr(e.message); return null; }
  }, [student?.id]);

  useEffect(() => { if (student) loadState(); }, [loadState, student]);

  useEffect(() => {
    const on = () => { setOnline(true); };
    const off = () => { setOnline(false); };
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  const channels = state?.class ? [`class:${state.class.id}`, `student:${student.id}`] : [];
  const sse = useSSE(channels, (name, data) => {
    if (name === 'assignment') {
      const cur = stateRef.current?.assignment;
      if (!cur || !data.assignment || data.assignment.id === cur.id) {
        loadState();
      }
    } else if (name === 'phase') {
      const cur = stateRef.current?.assignment;
      if (cur && String(data.assignmentId) === String(cur.id)) {
        if (data.ended) toast('这节课结束啦，感谢你的认真创作！', { type: 'info', duration: 4000 });
        else if (data.auto || data.action) {
          const names = { 0: '情境导入', 1: '拆解范作', 2: '一人一机创作', 3: '量规点评' };
          toast(`进入「${names[data.phase] || '下一环节'}」`, { type: 'success', duration: 2600 });
        }
        setRefreshSeq((n) => n + 1);
        loadState();
      }
    } else if (name === 'nudge') {
      setLastNudge({ message: data.message, at: data.at || Date.now(), fresh: Date.now() });
      toast(data.message, { type: 'warn', title: '老师提醒你', duration: 7000 });
    } else if (name === 'fallback') {
      setRefreshSeq((n) => n + 1);
      window.dispatchEvent(new CustomEvent('dtz-fallback', { detail: data }));
      toast('老师给你发来了兜底模板，可以马上开始改了', { type: 'success', title: '收到兜底模板', duration: 4000 });
    } else if (name === 'review') {
      setReviewPing({ ...data, seq: Date.now() });
      setRefreshSeq((n) => n + 1);
      if (data.result === 'approved') toast('老师通过了你的作品！', { type: 'success', title: '审核通过', duration: 5000 });
      else if (data.result === 'rejected') toast(data.reason || '根据老师的评语改一改，再重新提交吧', { type: 'warn', title: '老师退回修改', duration: 9000 });
    } else if (name === 'job') {
      if (data.job && student && data.job.studentId === student.id) setJobEvent({ job: data.job, queue: data.queue, seq: Date.now() + Math.random() });
    } else if (name === 'student') {
      if (data?.type === 'review') {
        setReviewPing({ ...data, seq: Date.now() });
        if (data.result === 'approved') toast('老师通过了你的作品！', { type: 'success', title: '审核通过', duration: 5200 });
        else if (data.result === 'rejected') toast(data.reason || '根据老师的评语改一改，再重新提交吧', { type: 'warn', title: '老师退回修改', duration: 9000 });
      }
      if (data?.type === 'submitted' || data?.type === 'review' || data?.type === 'fallback') { setRefreshSeq((n) => n + 1); loadState(); }
    }
  }, !!state?.class);

  const onLogout = () => { logout(); nav('/'); };

  if (!student) return null;
  if (err && !state) return <div className="s-full-center"><div className="card pad"><Empty2 title="进不去课堂" text={err} action={<button className="btn primary" onClick={loadState}>重试</button>} /></div></div>;
  if (!state) return <div className="s-full-center"><Spinner size={26} /><div className="s-loading-text">正在进入课堂…</div></div>;

  const a = state.assignment;
  const cd = null; // countdown computed inside children (hooks must be top-level in components)

  return (
    <div className="s-app">
      <StudentTopBar student={state.student} klass={state.class} assignment={a} online={online} sse={sse} onLogout={onLogout} gallery={state.gallery} onOpenGallery={() => setGalleryOpen(true)} />
      {(!a || a.status === 'ready' || a.status === 'ended') ? (
        <StudentLobby state={state} online={online} onRefresh={loadState} onOpenGallery={() => setGalleryOpen(true)} />
      ) : (
        <Workbench
          key={`${a.id}-${state.student.id}`}
          state={state}
          student={state.student}
          klass={state.class}
          assignment={a}
          taskCard={state.taskCard}
          initialWork={state.work}
          initialEvents={state.events || []}
          activeJob={state.activeJob}
          online={online}
          sse={sse}
          jobEvent={jobEvent}
          reviewPing={reviewPing}
          refreshSeq={refreshSeq}
          lastNudge={lastNudge}
          onRefresh={loadState}
        />
      )}
      {galleryOpen && <MyGalleryModal student={state.student} onClose={() => setGalleryOpen(false)} onChanged={loadState} />}
    </div>
  );
}

function Empty2({ title, text, action }) {
  return <div className="vstack g8 center tc" style={{ padding: 10 }}><div className="bold fs18">{title}</div><div className="hint">{text}</div>{action}</div>;
}

// ---------------- 顶部栏 ----------------
function StudentTopBar({ student, klass, assignment, online, sse, onLogout, gallery, onOpenGallery }) {
  const cd = useCountdown(assignment);
  return (
    <header className="s-top">
      <div className="s-top-left">
        <Link to="/" className="s-brand"><BrandMark size={34} /><span className="s-brand-name">当堂造</span></Link>
        <span className="s-top-div" />
        <div className="s-top-class"><b>{klass.name}</b><span>{assignment ? (assignment.status === 'active' ? `《${assignment.title}》` : assignment.title) : '学生创作台'}</span></div>
      </div>
      <div className="s-top-right">
        {assignment?.status === 'active' && (
          <div className={`s-top-phase ${cd.urgent ? 'urgent' : ''}`}>
            <span className="stp-chip">{assignment.phaseName}</span>
            <span className="stp-time num">{cd.text}</span>
            {assignment.paused && <span className="stp-paused">已暂停</span>}
          </div>
        )}
        <span className={`s-conn ${online && sse === 'online' ? 'on' : ''}`}>
          {online ? (sse === 'online' ? <Wifi size={13} /> : <RefreshCw size={13} />) : <WifiOff size={13} />}
          {!online ? '离线 · 草稿存本机' : sse === 'online' ? '已连接' : '重连中…'}
        </span>
        <button type="button" className={`s-gallery-btn ${gallery?.open ? 'on' : ''}`} onClick={onOpenGallery} title="我的展厅 · 存放往期作品，由自己开通和关闭">
          <Images size={15} /><span>我的展厅</span>{gallery?.open && gallery.worksCount > 0 && <em>{gallery.worksCount}</em>}
        </button>
        <div className="s-who"><Avatar name={student.name} color={student.avatarColor || '#F25A2B'} size={30} /><span>{student.name}</span></div>
        <button type="button" className="icon-btn ghost s-exit" onClick={onLogout} title="退出课堂" aria-label="退出课堂"><LogOut size={17} /></button>
      </div>
    </header>
  );
}

// ---------------- 我的展厅：学生自己的私人展厅 ----------------
function MyGalleryModal({ student, onClose, onChanged }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [g, setG] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try { const d = await api(`/student/gallery?studentId=${student.id}`); setG(d.gallery); }
    catch (e) { toast(e.message, { type: 'error' }); }
    finally { setLoading(false); }
  }, [student.id, toast]);
  useEffect(() => { load(); }, [load]);

  const act = async (action) => {
    if (action === 'close') {
      const ok = await confirm({ title: '关闭我的私人展厅？', text: '关闭后，你已经分享出去的展厅链接会立即失效；作品和老师评语都还在，下次再开通会生成一条新链接。', danger: true, okText: '关闭展厅' });
      if (!ok) return;
    }
    if (action === 'rotate') {
      const ok = await confirm({ title: '换一条新链接？', text: '换新之后，旧的展厅链接会立即失效，你需要把新链接重新发给家人。', okText: '换新链接' });
      if (!ok) return;
    }
    setBusy(action);
    try {
      const d = await post('/student/gallery', { studentId: student.id, action });
      setG(d.gallery);
      toast(action === 'open' ? '私人展厅已开通，属于你的作品集可以看了' : action === 'rotate' ? '已换新链接，旧链接立即失效' : '私人展厅已关闭，原链接立即失效', { type: action === 'close' ? 'info' : 'success' });
      onChanged?.();
    } catch (e) { toast(e.message, { type: 'error' }); } finally { setBusy(''); }
  };

  const full = g?.url ? `${window.location.origin}${g.url}` : '';
  const copy = () => {
    if (!full) return;
    navigator.clipboard?.writeText(full);
    toast('展厅链接已复制，可以发给家人看看', { type: 'success', duration: 1800 });
  };

  const footer = !g || loading ? null : g.open ? (
    <>
      <button type="button" className="btn ghost danger-text" onClick={() => act('close')} disabled={!!busy}>{busy === 'close' ? <Spinner size={14} /> : <Lock size={15} />} 关闭展厅</button>
      <span className="myg-foot-gap" />
      <button type="button" className="btn outline" onClick={() => act('rotate')} disabled={!!busy}>{busy === 'rotate' ? <Spinner size={14} /> : <RefreshCw size={15} />} 换新链接</button>
      <a className="btn primary" href={g.url} target="_blank" rel="noreferrer"><ExternalLink size={15} /> 打开我的展厅</a>
    </>
  ) : (
    <>
      <button type="button" className="btn ghost" onClick={onClose}>先不开通</button>
      <button type="button" className="btn primary" onClick={() => act('open')} disabled={!!busy}>{busy === 'open' ? <Spinner light size={15} /> : <Sparkles size={15} />} 开通我的私人展厅</button>
    </>
  );

  return (
    <Modal open onClose={onClose} title="我的展厅" subtitle={`${student.name}${g?.className ? ` · ${g.className}` : ''}`} width={760} footer={footer}>
      {loading || !g ? (
        <div className="myg-loading"><Spinner size={22} /><span>正在打开你的小展厅…</span></div>
      ) : !g.open ? (
        <div className="myg-intro">
          <div className="myg-intro-ic"><Images size={28} /></div>
          <h3>开通一个只属于自己的小展厅</h3>
          <p>把你在当堂造里<b>所有通过老师审核的作品</b>（包括以前课堂的往期作品）收进一个只读的小展厅。随时可以打开看看，也能把链接分享给家人。</p>
          <ul>
            <li><ShieldCheck size={15} /><span>只收录老师已经通过审核的作品；草稿和被退回的作品不会出现。</span></li>
            <li><Star size={15} /><span>被老师选为优秀作品时，它还会同时出现在班级展厅里。</span></li>
            <li><Lock size={15} /><span>只读、不可下载；开不开通、什么时候关闭，都由你自己决定。</span></li>
          </ul>
          <div className="myg-intro-count">
            {g.worksCount > 0
              ? <>目前已有 <b>{g.worksCount}</b> 件作品通过审核，开通后会立刻出现在展厅里。</>
              : <>目前还没有通过审核的作品——先完成当堂作品，老师通过后会自动收进来。</>}
          </div>
        </div>
      ) : (
        <div className="myg-open">
          <div className="myg-link-row">
            <div className="myg-link">
              <span>我的展厅链接</span>
              <code>{full}</code>
            </div>
            <div className="myg-link-btns">
              <button type="button" className="btn sm outline" onClick={copy}><Copy size={13} /> 复制</button>
              <a className="btn sm dark" href={g.url} target="_blank" rel="noreferrer"><ExternalLink size={13} /> 打开</a>
            </div>
          </div>
          <div className="myg-stats">
            <div><b>{g.worksCount}</b><span>件已通过作品</span></div>
            <div><b>{g.classCount}</b><span>件入选班级展</span></div>
            <div><b>{g.schoolCount}</b><span>件校级精选</span></div>
            <div><b>{g.openedAt ? fmtTime(g.openedAt, true) : '—'}</b><span>开通时间</span></div>
          </div>
          {g.works?.length ? (
            <div className="myg-grid">
              {g.works.map((w) => {
                const lv = w.isFeatured ? 'school' : isExhibitWork(w) ? 'class' : '';
                return (
                  <div className="myg-work" key={w.id}>
                    <div className="myg-thumb">
                      <Thumb spec={w.spec} cacheKey={specCacheKey(`my-${w.id}`, w.spec)} size={220} src={w.thumbnail} alt={w.title} />
                      <span className={`myg-badge ${lv}`}>{w.isFeatured ? '校级精选' : lv ? '入选班级展' : '已通过'}</span>
                    </div>
                    <div className="myg-info">
                      <b>{w.title}</b>
                      <span>{w.theme || w.assignmentTitle || '课堂作品'}{w.reviewedAt ? ` · ${fmtTime(w.reviewedAt, true)} 通过` : ''}</span>
                      {w.explanation && <em>“{w.explanation}”</em>}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="myg-empty"><p>还没有通过审核的作品。提交作品并由老师通过后，会自动收进这里；以后换班、升级，它们也会一直留着。</p></div>
          )}
          <div className="myg-note"><ShieldCheck size={14} /><span>这个展厅只读、不可下载，由你自己管理；同学和家人通过链接只能看到这里已通过的作品。关闭展厅后链接立即失效，再次开通会生成新链接。</span></div>
        </div>
      )}
    </Modal>
  );
}

// ---------------- 大厅：未开课 / 已结束 ----------------
function StudentLobby({ state, online, onRefresh, onOpenGallery }) {
  const a = state.assignment;
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => { setRefreshing(true); await onRefresh(); setRefreshing(false); };
  if (!a) {
    return (
      <div className="s-lobby">
        <div className="card s-lobby-card">
          <div className="s-lobby-icon"><BookOpen size={28} /></div>
          <h2>今天还没有启动的课堂</h2>
          <p>老师开始上课后，这里会自动变成你的创作台。可以先在下面看看 3D 可以造什么。</p>
          <div className="s-lobby-ideas">{INSPIRE.slice(0, 6).map((t) => <span key={t} className="chip static">{t}</span>)}</div>
          <div className="hstack g8 center mt16"><button type="button" className="btn primary" onClick={refresh} disabled={refreshing}>{refreshing ? <Spinner light size={15} /> : <RefreshCw size={15} />} 刷新看看</button><Link to="/" className="btn outline">回到首页</Link></div>
        </div>
      </div>
    );
  }
  if (a.status === 'ready') {
    return (
      <div className="s-lobby">
        <div className="card s-lobby-card">
          <div className="s-lobby-icon sun"><Clock size={28} /></div>
          <span className="tag sun">课堂待开始</span>
          <h2>《{a.title}》就要开始啦</h2>
          <p>{state.class.name} 的同学们准备好了吗？老师点击“开始上课”后，页面会自动进入课堂，不用刷新。</p>
          <div className="s-lobby-steps">
            {STEPS.map((s) => <div key={s.n}><i>{s.n}</i><b>{s.title}</b><span>{s.sub}</span></div>)}
          </div>
          <p className="hint">上课时要做的事情很简单：说一句 → 听系统复述确认 → 造一个、改一改 → 写一句设计说明并提交。</p>
          <button type="button" className="btn outline mt8" onClick={refresh} disabled={refreshing}>{refreshing ? <Spinner size={15} /> : <RefreshCw size={15} />} 刷新状态</button>
        </div>
      </div>
    );
  }
  // ended
  const w = state.work;
  const status = w?.status;
  return (
    <div className="s-lobby">
      <div className="card s-lobby-card">
        <div className={`s-lobby-icon ${status === 'approved' ? 'mint' : ''}`}>{status === 'approved' ? <Trophy size={28} /> : <Clock size={28} />}</div>
        <span className="tag gray">课堂已结束</span>
        <h2>《{a.title}》已经下课啦</h2>
        {!w || !w.spec ? (
          <p>这节课你没有提交作品。下次记得先说一句、再造一个——哪怕先套用兜底模板，也算完成了第一步。</p>
        ) : status === 'approved' ? (
          <>
            <p>你的作品《{w.title}》已经通过老师审核！</p>
            <div className="s-ended-work">
              <div className="s-ended-stage"><ModelStage spec={w.spec} autoRotate autoRotateSpeed={0.9} fitToken={`ended-${w.id}`} /></div>
              <div className="s-ended-info">
                {w.explanation && <div className="s-ended-quote">“{w.explanation}”</div>}
                {w.teacherComment && <div className="s-ended-comment"><Sparkles size={13} /> 老师评语：{w.teacherComment}</div>}
                {w.teacherScores && <div className="hstack g10 wrap">{['structure', 'iteration', 'expression'].map((k, i) => <span key={k} className="hstack g4 fs12">{['结构', '迭代', '表达'][i]} <Stars value={w.teacherScores[k]} size={14} /></span>)}</div>}
              </div>
            </div>
          </>
        ) : (
          <p>{status === 'rejected' ? `老师退回了作品：${w.reviewReason || '可以再改一改'}。` : '你的作品已经提交，正在等待老师审核。审核结果会在这里显示。'}</p>
        )}
        <div className="hstack g8 center mt12 wrap">
          <button type="button" className="btn outline" onClick={refresh}><RefreshCw size={15} /> 刷新</button>
          <button type="button" className="btn outline" onClick={onOpenGallery}><Images size={15} /> 我的展厅{status === 'approved' ? '（已收进）' : ''}</button>
          <Link to="/" className="btn ghost">回到首页</Link>
        </div>
      </div>
    </div>
  );
}

// =============================================================
// 创作台
// =============================================================
function Workbench({ state, student, klass, assignment, taskCard, initialWork, initialEvents, activeJob, online, sse, jobEvent, reviewPing, refreshSeq, lastNudge, onRefresh }) {
  const toast = useToast();
  const confirm = useConfirm();
  const sid = student.id, aid = assignment.id;
  const phase = assignment.phase;
  const cd = useCountdown(assignment);
  const EXTRA_KEY = `dtz_extras_${sid}_${aid}`;
  const [spec, setSpec] = useState(null);
  const [prompt, setPrompt] = useState('');
  const [title, setTitle] = useState('');
  const [explanation, setExplanation] = useState('');
  const [step, setStep] = useState(1);
  const [restate, setRestate] = useState(null);
  const [extras, setExtras] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(EXTRA_KEY) || '[]');
      return Array.isArray(raw) ? raw.filter((x) => x && EXTRA_CATALOG.some((d) => d.id === x.id)).slice(0, 8) : [];
    } catch { return []; }
  });
  useEffect(() => {
    try { if (extras.length) localStorage.setItem(EXTRA_KEY, JSON.stringify(extras)); else localStorage.removeItem(EXTRA_KEY); } catch { /* ignore */ }
  }, [extras, EXTRA_KEY]);
  const [intentBusy, setIntentBusy] = useState(false);
  const [moderationMsg, setModerationMsg] = useState(null);
  const [locked, setLocked] = useState(false);
  const [workStatus, setWorkStatus] = useState('draft');
  const [reviewReason, setReviewReason] = useState('');
  const [teacherComment, setTeacherComment] = useState('');
  const [teacherScores, setTeacherScores] = useState(null);
  const [galleryLevel, setGalleryLevel] = useState(null);
  const [submittedInfo, setSubmittedInfo] = useState(null);
  const [banner, setBanner] = useState(null);
  const [fitToken, setFitToken] = useState(0);
  const [selectedKey, setSelectedKey] = useState(null);
  const [inspectorTab, setInspectorTab] = useState('part');
  const [gen, setGen] = useState({ status: 'idle', jobId: null, job: null, error: '', position: 0, eta: null });
  const [draft, setDraft] = useState({ localAt: 0, serverAt: 0, saving: false, dirty: false });
  const [busySubmit, setBusySubmit] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpText, setHelpText] = useState('');
  const [explainMode, setExplainMode] = useState('builder'); // builder | free
  const [whatChanged, setWhatChanged] = useState('');
  const [because, setBecause] = useState('');
  const [looksMore, setLooksMore] = useState('');
  const [showRestore, setShowRestore] = useState(false);
  const [nudgeToast, setNudgeToast] = useState(null);

  const initRef = useRef(false);
  const undoRef = useRef([]);
  const redoRef = useRef([]);
  const [histInfo, setHistInfo] = useState({ u: 0, r: 0 });
  const genBaseRef = useRef(null);
  const eventsQ = useRef([]);
  const dirtyRef = useRef(false);
  const dataRef = useRef({});
  const genRef = useRef(gen);
  genRef.current = gen;
  const lockedRef = useRef(false);
  lockedRef.current = locked;
  const statusRef = useRef('draft');
  statusRef.current = workStatus;
  dataRef.current = { spec, prompt, title, explanation, step };
  const modsRef = useRef(0);
  const [modCount, setModCount] = useState(0);
  const [didReplace, setDidReplace] = useState(false);
  const [didColor, setDidColor] = useState(false);
  const [genFailCount, setGenFailCount] = useState(0);
  const lastStatusRef = useRef('draft');

  // ---------- 初始化草稿（本地优先于过期服务端草稿） ----------
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    const w = initialWork;
    const srvTs = w?.updatedAt || 0;
    let local = null;
    try { local = JSON.parse(localStorage.getItem(DRAFT_KEY(sid, aid)) || 'null'); } catch { local = null; }
    const useLocal = local && local.spec && (local.savedLocalAt || 0) > srvTs && (!w || w.status === 'draft' || w.status === 'rejected');
    const src = useLocal ? local : (w || {});
    if (src.spec) { const fixed = repairLegacyWingAnchor(src.spec); setSpec(fixed); genBaseRef.current = fixed; }
    setPrompt(src.prompt || ''); setTitle(src.title || ''); setExplanation(src.explanation || '');
    setWorkStatus(w?.status || 'draft'); setReviewReason(w?.reviewReason || ''); setTeacherComment(w?.teacherComment || '');
    setTeacherScores(w?.teacherScores || null); setGalleryLevel(w?.galleryLevel || null);
    const st = w?.status;
    const isLocked = ['submitted', 'pending_review', 'approved'].includes(st);
    setLocked(isLocked);
    if (isLocked && ['submitted', 'pending_review'].includes(st)) {
      setSubmittedInfo({ preReview: w.preReview, suggested: w.suggested, status: st, work: w });
    }
    if (src.spec) {
      if (isLocked) setStep(4);
      else if (st === 'rejected') setStep(useLocal ? Math.max(3, Math.min(4, src.step || 3)) : 3);
      else setStep(useLocal ? Math.max(3, Math.min(4, src.step || 3)) : (w?.step ? Math.max(3, Math.min(4, w.step)) : 3));
    } else if (isLocked) setStep(4);
    else setStep(src.prompt ? 2 : 1);
    if (st === 'rejected') setBanner({ type: 'rejected', text: `老师退回了作品，请根据评语改一改再提交：${w.reviewReason || ''}` });
    if (st === 'approved') setBanner({ type: 'approved', text: `老师已通过你的作品！${w.teacherComment ? '评语：' + w.teacherComment : ''}` });
    if (useLocal) { toast('已恢复你上次保存在本机的草稿', { type: 'info', duration: 3000 }); setDraft((d) => ({ ...d, localAt: local.savedLocalAt, dirty: true })); dirtyRef.current = true; }
    if (w?.suggested) { setDidReplace(!!(w.suggested.evidence?.replaceCount)); setDidColor(false); }
    setModCount((initialEvents || []).filter((e) => MOD_TYPES.includes(e.type)).length);
    // 恢复进行中的生成任务
    if (activeJob && (activeJob.status === 'queued' || activeJob.status === 'running')) {
      setGen({ status: activeJob.status, jobId: activeJob.jobId, job: activeJob, error: '', position: activeJob.position || 0, eta: null });
      setStep(3);
    }
    // 解析已有说明里的“改了什么/因为/更”（粗略）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 从兜底等外部刷新 work（仅当服务端状态变为 草稿被覆盖 / 退回 / 通过时处理）
  useEffect(() => {
    // reviewPing 到达
    if (!reviewPing) return;
    const w = reviewPing.work;
    if (!w) return;
    if (reviewPing.result === 'approved') {
      setWorkStatus('approved'); setLocked(true); setTeacherComment(w.teacherComment || ''); setTeacherScores(w.teacherScores || null); setGalleryLevel(w.galleryLevel || null);
      setBanner({ type: 'approved', text: `老师已通过你的作品！${w.teacherComment ? '评语：' + w.teacherComment : ''}` });
      setDraft((d) => ({ ...d, dirty: false })); dirtyRef.current = false;
    } else if (reviewPing.result === 'rejected') {
      setWorkStatus('rejected'); setLocked(false); setReviewReason(w.reviewReason || reviewPing.reason || ''); setTeacherComment('');
      setSubmittedInfo(null);
      setBanner({ type: 'rejected', text: `老师退回了作品，请改一改再重新提交：${w.reviewReason || reviewPing.reason || ''}` });
      setStep(3); setInspectorTab('part');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewPing?.seq]);

  // 老师推来的兜底模板
  useEffect(() => {
    const onFallback = (e) => {
      const w = e.detail?.work;
      if (!w?.spec || lockedRef.current) return;
      applyExternalSpec(w);
      toast('老师给你发来了兜底模板，先从这个开始改吧', { type: 'success', title: '兜底模板已就位' });
    };
    window.addEventListener('dtz-fallback', onFallback);
    return () => window.removeEventListener('dtz-fallback', onFallback);
  }, []);
  useEffect(() => {
    if (lastNudge && lastNudge.fresh && lastNudge.fresh > Date.now() - 2000) { setNudgeToast(lastNudge.message); const t = setTimeout(() => setNudgeToast(null), 7000); return () => clearTimeout(t); }
    return undefined;
  }, [lastNudge?.fresh]);

  const applyExternalSpec = (w) => {
    const sp = w.spec;
    setSpec(sp); genBaseRef.current = sp; setTitle(w.title || sp.title); setPrompt(w.prompt || sp.prompt || '');
    if (w.explanation) setExplanation(w.explanation);
    undoRef.current = []; redoRef.current = []; setHistInfo({ u: 0, r: 0 });
    setWorkStatus('draft'); setLocked(false); setReviewReason(''); setStep(3); setBanner(null); setSubmittedInfo(null);
    setFitToken((t) => t + 1); setSelectedKey(null); setInspectorTab('part');
    dirtyRef.current = true; setDraft((d) => ({ ...d, dirty: true }));
  };

  // ---------- 本地草稿：localStorage 即时写 ----------
  useEffect(() => {
    if (!initRef.current) return undefined;
    if (locked && ['submitted', 'pending_review', 'approved'].includes(workStatus) && !spec) return undefined;
    const t = setTimeout(() => {
      try {
        const payload = { spec, prompt, title, explanation, step, savedLocalAt: Date.now() };
        if (spec || prompt || explanation) localStorage.setItem(DRAFT_KEY(sid, aid), JSON.stringify(payload));
        setDraft((d) => ({ ...d, localAt: payload.savedLocalAt }));
      } catch { /* 存储满忽略 */ }
    }, 260);
    return () => clearTimeout(t);
  }, [spec, prompt, title, explanation, step]);

  const markDirty = () => { dirtyRef.current = true; setDraft((d) => (d.dirty ? d : { ...d, dirty: true })); };

  // ---------- 事件上送（节流合并） ----------
  const queueEvent = useCallback((type, payload = {}) => {
    eventsQ.current.push({ type, payload, at: Date.now() });
  }, []);
  const flushEvents = useCallback(async () => {
    if (!eventsQ.current.length) return;
    const batch = eventsQ.current.splice(0, 30);
    try { await post('/events', { studentId: sid, assignmentId: aid, events: batch }); }
    catch { eventsQ.current.unshift(...batch); }
  }, [sid, aid]);
  useEffect(() => {
    const t = setInterval(() => { flushEvents(); }, 1500);
    return () => { clearInterval(t); flushEvents(); };
  }, [flushEvents]);

  // ---------- 服务端自动保存（30 秒 + 关键节点） ----------
  const saveServer = useCallback(async (silent = true, over = null) => {
    // over：刚刚 set 了 state、本轮渲染还没把新值写进 dataRef 时，用 over 把最新字段带上，避免把旧值（比如 spec:null）存回服务器
    const d = over ? { ...dataRef.current, ...over } : dataRef.current;
    if (lockedRef.current && ['submitted', 'pending_review', 'approved'].includes(statusRef.current)) return true;
    if (!d.spec && !d.prompt && !d.explanation) return true;
    if (!navigator.onLine) return false;
    setDraft((s) => ({ ...s, saving: true }));
    try {
      const res = await post('/student/work', { studentId: sid, assignmentId: aid, spec: d.spec, prompt: d.prompt, title: d.title, explanation: d.explanation, step: d.step });
      if (res?.status === 'draft' || res?.status === 'rejected') { setWorkStatus(res.status); }
      dirtyRef.current = false;
      setDraft((s) => ({ ...s, serverAt: res.savedAt || Date.now(), saving: false, dirty: false }));
      if (!silent) toast('草稿已保存到服务器', { type: 'success', duration: 1600 });
      return true;
    } catch (e) {
      setDraft((s) => ({ ...s, saving: false }));
      if (e.code === 'LOCKED' || e.status === 409) { await onRefresh(); }
      return false;
    }
  }, [sid, aid, onRefresh, toast]);

  useEffect(() => {
    const t = setInterval(() => { if (dirtyRef.current && !lockedRef.current) saveServer(true); }, 30000);
    return () => clearInterval(t);
  }, [saveServer]);
  useEffect(() => {
    const handler = () => { try { localStorage.setItem(DRAFT_KEY(sid, aid), JSON.stringify({ ...dataRef.current, savedLocalAt: Date.now() })); } catch { /* ignore */ } };
    window.addEventListener('beforeunload', handler);
    return () => { window.removeEventListener('beforeunload', handler); saveServer(true); };
  }, [sid, aid, saveServer]);
  // 网络恢复：同步草稿 + 事件
  const wasOffline = useRef(!online);
  useEffect(() => {
    if (online && wasOffline.current) {
      wasOffline.current = false;
      toast('网络恢复了，正在同步草稿…', { type: 'info', duration: 2500 });
      if (dirtyRef.current && !lockedRef.current) saveServer(true);
      flushEvents();
      onRefresh();
    }
    if (!online) wasOffline.current = true;
  }, [online, saveServer, flushEvents, onRefresh, toast]);

  // ---------- 生成任务：SSE + 轮询 ----------
  const handleJob = useCallback((job) => {
    if (!job) return;
    const g = genRef.current;
    if (!g.jobId || job.jobId !== g.jobId) return;
    if (job.status === 'queued' || job.status === 'running') {
      setGen((prev) => (prev.jobId === job.jobId ? { ...prev, status: job.status, position: job.position || 0, job } : prev));
      return;
    }
    if (g.status === 'done' || g.status === 'failed') return;
    if (job.status === 'done' && job.result?.spec) {
      const sp = job.result.spec;
      setSpec(sp); genBaseRef.current = sp; setTitle(job.result.title || sp.title || '我的作品');
      undoRef.current = []; redoRef.current = []; setHistInfo({ u: 0, r: 0 });
      setSelectedKey(null); setInspectorTab('part'); setFitToken((t) => t + 1);
      setGen((prev) => ({ ...prev, status: 'done', job, position: 0 }));
      setStep(3); setLocked(false); setBanner(null);
      const failovers = job.result.failovers || job.failovers || [];
      queueEvent('generate_ok', { provider: job.result.provider, cached: !!job.result.cached, failovers: failovers.length });
      markDirty();
      if (failovers.length) toast('主引擎开小差了，系统已自动切换，作品照样造好', { type: 'success', title: '已自动切换', duration: 4000 });
      else if (job.result.cached || job.result.provider === 'cache') toast('同样的描述，秒出！', { type: 'success', title: '命中缓存', duration: 2400 });
      else toast(`造好啦！${job.result.parts || sp.parts.length} 个零件已就位，点部件试试换样式`, { type: 'success', title: '作品已生成', duration: 3400 });
      saveServer(true, { spec: sp, title: job.result.title || sp.title || '我的作品', step: 3 });
    } else if (job.status === 'failed') {
      setGen((prev) => ({ ...prev, status: 'failed', error: job.error || '生成失败', job }));
      setGenFailCount((c) => c + 1);
      queueEvent('generate_fail', { error: job.error || '' });
      flushEvents();
      if (genBaseRef.current) toast('这次没生成成功，已保留你原来的作品，可以继续改', { type: 'warn', duration: 3200 });
    }
  }, [queueEvent, flushEvents, saveServer, toast]);

  useEffect(() => {
    if (jobEvent?.job) handleJob(jobEvent.job);
  }, [jobEvent?.seq, handleJob]);

  const genActive = gen.status === 'queued' || gen.status === 'running';
  useEffect(() => {
    if (!genActive || !gen.jobId) return undefined;
    let stop = false;
    const poll = async () => {
      try {
        const d = await api(`/jobs/${gen.jobId}`);
        if (stop || !d?.job) return;
        if (d.queue?.positions) {
          const p = d.queue.positions.find((x) => x.jobId === gen.jobId);
          if (p) setGen((prev) => (prev.jobId === gen.jobId && prev.status === 'queued' ? { ...prev, position: p.pos } : prev));
        }
        handleJob(d.job);
      } catch { /* 轮询失败时等下一轮 */ }
    };
    const t = setInterval(poll, 900);
    poll();
    const guard = setTimeout(() => {
      if (stop) return;
      const g = genRef.current;
      if ((g.status === 'queued' || g.status === 'running') && g.jobId) {
        api(`/jobs/${g.jobId}`).then((d) => handleJob(d.job)).catch(() => {
          setGen((prev) => ({ ...prev, status: 'failed', error: '等得有点久，可能是网络波动了' }));
          setGenFailCount((c) => c + 1);
        });
      }
    }, 28000);
    return () => { stop = true; clearInterval(t); clearTimeout(guard); };
  }, [genActive, gen.jobId, handleJob]);

  // ---------- 生成动作 ----------
  const startGenerate = async () => {
    if (!online) { toast('现在断网了，草稿已存在本机；恢复网络后再点一次“开始造”', { type: 'warn' }); return; }
    const text = prompt.trim();
    if (text.length < 2) { setStep(1); toast('先说说你想造什么吧', { type: 'warn' }); return; }
    setRestate(null); setModerationMsg(null); setStep(3); setSelectedKey(null);
    setGen({ status: 'queued', jobId: null, job: null, error: '', position: 0, eta: null });
    try {
      const d = await post('/generate', { studentId: sid, assignmentId: aid, prompt: text, extras });
      if (d.job) {
        setGen({ status: d.job.status, jobId: d.job.jobId, job: d.job, error: '', position: d.job.position || 0, eta: null });
        queueEvent('generate_start', {});
      }
    } catch (e) {
      if (e.code === 'PHASE_LOCKED') {
        toast(e.message, { type: 'warn' }); setStep(1); await onRefresh();
      } else if (e.blocked) {
        setGen({ status: 'idle', jobId: null, job: null, error: '', position: 0, eta: null }); setStep(1); setModerationMsg(e.moderation || { reason: e.message });
      } else {
        setGen({ status: 'failed', jobId: null, job: null, error: e.message || '生成没有成功', position: 0, eta: null });
      }
    }
  };

  const retryGenerate = () => { startGenerate(); };

  const useFallbackSelf = async () => {
    if (!online) { toast('断网了，等网络恢复再用兜底模板', { type: 'warn' }); return; }
    try {
      const d = await post('/student/fallback', { studentId: sid, assignmentId: aid });
      applyExternalSpec(d.work);
      queueEvent('fallback_used', { by: 'self' });
      toast('已套用最接近的兜底模板，马上开始改吧', { type: 'success', title: '兜底模板已就位' });
    } catch (e) { toast(e.message, { type: 'error' }); }
  };

  // ---------- 撤销 / 重做 ----------
  const pushUndo = (prevSpec, type, payload) => {
    undoRef.current.push(prevSpec);
    if (undoRef.current.length > 50) undoRef.current.shift();
    redoRef.current = [];
    setHistInfo({ u: undoRef.current.length, r: 0 });
    if (MOD_TYPES.includes(type)) setModCount((c) => c + 1);
    if (type === 'replace' || type === 'duplicate') setDidReplace(true);
    if (type === 'recolor') setDidColor(true);
    queueEvent(type, payload);
    markDirty();
  };
  const mutate = (fn, type, payload) => {
    if (locked || (phase === 3 && spec && !locked && false)) return;
    const prev = spec;
    let next;
    try { next = fn(prev); } catch { return; }
    if (!next || next === prev) return;
    setSpec(next);
    setFitToken((t) => t); // 不重置镜头
    pushUndo(prev, type, payload);
    if (type === 'recolor' || type === 'replace') {
      // 让节奏更轻：不每次 toast
    }
  };
  const undo = () => {
    if (locked || !undoRef.current.length) return;
    const prev = undoRef.current.pop();
    redoRef.current.push(spec);
    setSpec(prev); setHistInfo({ u: undoRef.current.length, r: redoRef.current.length });
    queueEvent('undo', {}); markDirty();
  };
  const redo = () => {
    if (locked || !redoRef.current.length) return;
    const next = redoRef.current.pop();
    undoRef.current.push(spec);
    setSpec(next); setHistInfo({ u: undoRef.current.length, r: redoRef.current.length });
    queueEvent('redo', {}); markDirty();
  };
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || locked) return;
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [spec, locked]);

  // ---------- 分组 / 选中 ----------
  const bundles = useMemo(() => {
    if (!spec) return [];
    const map = new Map();
    for (const g of groupList(spec)) {
      const key = `${g.label}|${g.kind || 'base'}${g.replaceable ? '' : ':' + g.role}`;
      if (!map.has(key)) map.set(key, { key, label: g.label, kind: g.kind, role: g.role, replaceable: g.replaceable, variant: g.variant, groups: [], parts: 0, color: g.color, variantTitle: g.variantTitle });
      const b = map.get(key);
      b.groups.push(g.group);
      b.parts += g.parts.length;
      if (g.replaceable && !b.variant) b.variant = g.variant;
      b.replaceable = b.replaceable || g.replaceable;
      if (!b.variantTitle && g.variantTitle) b.variantTitle = g.variantTitle;
    }
    return [...map.values()];
  }, [spec]);
  const groupToBundle = useMemo(() => {
    const m = new Map();
    for (const b of bundles) for (const g of b.groups) m.set(g, b.key);
    return m;
  }, [bundles]);
  const selectedBundle = bundles.find((b) => b.key === selectedKey) || null;
  const selectedGroups = selectedBundle?.groups || [];
  const selColor = selectedBundle ? (spec.parts.find((p) => p.group === selectedBundle.groups[0] && !p.lc)?.c || selectedBundle.color) : '#F25A2B';

  const selectGroupFromStage = (gid) => {
    if (!gid) { setSelectedKey(null); return; }
    const key = groupToBundle.get(gid);
    if (key) { setSelectedKey(key); setInspectorTab('part'); }
  };
  const onStageMove = ({ groupId, dx, dz }) => {
    if (locked) return;
    const key = groupToBundle.get(groupId);
    const b = bundles.find((x) => x.key === key);
    if (!b) return;
    mutate((prev) => b.groups.reduce((acc, g) => moveGroupBy(acc, g, dx, 0, dz), prev), 'move', { label: b.label, dx, dz });
  };

  // 选中失效处理
  useEffect(() => { if (selectedKey && !bundles.some((b) => b.key === selectedKey)) setSelectedKey(null); }, [bundles, selectedKey]);

  // ---------- 各编辑操作 ----------
  const applyVariant = (variant) => {
    if (!selectedBundle || !selectedBundle.replaceable || locked) return;
    if (selectedBundle.variant === variant) return;
    mutate((prev) => selectedBundle.groups.reduce((acc, g) => swapGroupVariant(acc, g, variant), prev), 'replace', { label: selectedBundle.label, variant });
  };
  const applyColor = (hex) => {
    if (!selectedBundle || locked) return;
    if (selColor.toLowerCase() === hex.toLowerCase()) return;
    mutate((prev) => selectedBundle.groups.reduce((acc, g) => setGroupColor(acc, g, hex), prev), 'recolor', { label: selectedBundle.label, color: hex });
  };
  const applyScaleStep = (factor) => {
    if (!selectedBundle || locked) return;
    mutate((prev) => selectedBundle.groups.reduce((acc, g) => scaleGroupBy(acc, g, factor), prev), 'scale', { label: selectedBundle.label, factor });
  };
  const applyRotate = (deg) => {
    if (!selectedBundle || locked) return;
    mutate((prev) => selectedBundle.groups.reduce((acc, g) => rotateGroupBy(acc, g, deg), prev), 'rotate', { label: selectedBundle.label, deg });
  };
  const applyMoveBtn = (dx, dy, dz) => {
    if (!selectedBundle || locked) return;
    mutate((prev) => selectedBundle.groups.reduce((acc, g) => moveGroupBy(acc, g, dx, dy, dz), prev), 'move', { label: selectedBundle.label, dx, dy, dz });
  };
  const applyDuplicate = () => {
    if (!selectedBundle || locked) return;
    if (selectedBundle.groups.length !== 1 || !selectedBundle.replaceable) { toast('同一组只支持复制可换样式的单个部件（比如一个车窗）', { type: 'info' }); return; }
    const g = selectedBundle.groups[0];
    mutate((prev) => duplicateGroup(prev, g, [0.35, 0, 0.35]), 'duplicate', { label: selectedBundle.label });
    toast('已复制一个，可以继续给它换样式或挪位置', { type: 'success', duration: 2000 });
  };
  const applyResetSpec = () => {
    if (!genBaseRef.current || locked) return;
    const base = autoAlign(genBaseRef.current);
    mutate(() => autoAlign(JSON.parse(JSON.stringify(genBaseRef.current))), 'reset', {});
    setSelectedKey(null);
  };
  const applyWholeScale = (v) => { if (locked) return; setSpec((prev) => setWholeScale(prev, v)); markDirty(); };
  const applyWholeRotate = (v) => { if (locked) return; setSpec((prev) => setWholeRotation(prev, v)); markDirty(); };
  const applyAlign = () => { if (locked) return; const prev = spec; const next = autoAlign(prev); setSpec(next); pushUndo(prev, 'reset', { align: true }); toast('已摆正并居中，稳稳落地', { type: 'success', duration: 1600 }); };
  const applyTheme = (mode, name) => { if (locked) return; const prev = spec; const next = setWholePalette(prev, mode); if (next === prev) return; setSpec(next); pushUndo(prev, 'recolor', { theme: mode }); toast(`整体换成了「${name}」配色`, { type: 'success', duration: 1800 }); };

  // ---------- 步骤 1：说 ----------
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const recRef = useRef(null);
  const startVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast('当前浏览器不支持语音识别，直接打字或涂鸦也很好用', { type: 'info', duration: 3200 }); return; }
    if (listening) { try { recRef.current?.stop(); } catch { /* ignore */ } setListening(false); return; }
    try {
      const rec = new SR();
      rec.lang = 'zh-CN'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
      let finalText = '';
      rec.onresult = (ev) => {
        let it = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const t = ev.results[i][0].transcript;
          if (ev.results[i].isFinal) finalText += t; else it += t;
        }
        setInterim(it);
        if (finalText) setPrompt((p) => (p ? p.replace(/[，。,\s]*$/, '') + '，' + finalText : finalText).slice(0, 120));
      };
      rec.onerror = (ev) => {
        setListening(false); setInterim('');
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') toast('没有麦克风权限：可以直接打字，或在浏览器地址栏允许麦克风', { type: 'warn' });
        else if (ev.error === 'no-speech') toast('没听到声音，再按住说一次试试', { type: 'info' });
        else toast('语音识别没有成功，直接打字也一样的', { type: 'info' });
      };
      rec.onend = () => { setListening(false); setInterim(''); };
      recRef.current = rec; rec.start(); setListening(true);
    } catch { toast('语音识别暂时用不了，直接打字吧', { type: 'info' }); }
  };
  useEffect(() => { if (step !== 1 && listening) { try { recRef.current?.stop(); } catch { /* ignore */ } setListening(false); } }, [step, listening]);

  const submitIntent = async () => {
    const text = prompt.trim();
    if (text.length < 2) { toast('先用一句话说说你想造什么', { type: 'warn' }); return; }
    if (!online) { toast('断网了，草稿已存在本机；网络恢复后再点“下一步”', { type: 'warn' }); return; }
    setIntentBusy(true); setModerationMsg(null);
    try {
      const d = await post('/student/intent', { studentId: sid, assignmentId: aid, prompt: text });
      if (d.blocked) { setModerationMsg(d.moderation || { reason: '这句话里有不太合适的词，换一种说法再试试' }); return; }
      setRestate(d.restate); setTitle(d.restate.title || ''); setStep(2);
      saveServer(true, { prompt: text, title: d.restate?.title || '', step: 2 });
      flushEvents();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (d.moderation?.level === 'review') toast('这句话里有个词会被老师特别留意，提交时老师会看到', { type: 'info', duration: 3600 });
    } catch (e) { toast(e.message, { type: 'error' }); } finally { setIntentBusy(false); }
  };

  // 涂鸦
  const [sketchOpen, setSketchOpen] = useState(false);
  return (
    <div className="s-work">
      {/* 环节门：导入 / 拆解 */}
      {phase < 2 ? (
        <BriefingGate assignment={assignment} taskCard={taskCard} cd={cd} klass={klass} student={student} />
      ) : (
        <>
          {/* 步骤条 + 草稿状态 */}
          <div className="s-stepbar">
            <div className="s-steps">
              {STEPS.map((s, i) => {
                const stateCls = step === s.n ? 'now' : step > s.n ? 'done' : 'todo';
                const clickable = !locked && s.n !== 2 && (s.n <= 3 && initialWork?.status !== 'approved') && (s.n !== 2 || restate);
                return (
                  <React.Fragment key={s.n}>
                    <button type="button" className={`s-step ${stateCls} ${s.n === 2 && !restate ? 'muted-step' : ''}`} disabled={!clickable && step !== s.n} onClick={() => { if (locked) return; if (s.n === 2 && !restate) return; if (s.n === 3 && !spec) { setStep(1); return; } setStep(s.n); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                      <span className="ss-num">{stateCls === 'done' ? <Check size={14} /> : s.n}</span>
                      <span className="ss-text"><b>{s.title}</b><em>{s.sub}</em></span>
                    </button>
                    {i < 3 && <span className={`s-step-line ${step > s.n ? 'on' : ''}`} />}
                  </React.Fragment>
                );
              })}
            </div>
            <div className="s-draft-state">
              <span className={`s-save-pill ${draft.dirty ? 'dirty' : ''}`}>
                {draft.saving ? <Spinner size={12} /> : draft.dirty ? <CloudOff size={13} /> : <Check size={13} />}
                {draft.dirty ? (online ? '有修改未同步 · 已暂存本机' : '离线 · 已暂存本机') : `草稿已保存 ${fmtTime(draft.serverAt || Date.now())}`}
              </span>
              <button type="button" className="btn xs outline" onClick={async () => { const ok = await saveServer(false); if (!ok && navigator.onLine === false) toast('现在离线，已存在本机，联网后会自动同步', { type: 'info' }); }} disabled={draft.saving || locked}><Save size={13} /> 保存</button>
            </div>
          </div>

          {nudgeToast && <div className="s-nudge"><HandHelping size={15} /><div><b>老师提醒</b><span>{nudgeToast}</span></div><button type="button" onClick={() => setNudgeToast(null)} aria-label="关闭"><X size={14} /></button></div>}

          {/* 退回 / 通过 / 点评锁定 横幅 */}
          {banner?.type === 'rejected' && (
            <div className="s-banner rejected"><div className="sb-ic"><RotateCcw size={18} /></div><div className="grow"><b>老师退回了作品，改一改再提交吧</b><span>{banner.text}</span></div><button type="button" className="btn sm dark" onClick={() => { setBanner(null); setStep(3); }}><Pencil size={14} /> 去修改</button></div>
          )}
          {banner?.type === 'approved' && (
            <div className="s-banner approved"><div className="sb-ic"><Trophy size={18} /></div><div className="grow"><b>太棒了，老师通过了你的作品！</b><span>{banner.text}</span></div>{teacherScores && <div className="hstack g8 wrap">{['structure', 'iteration', 'expression'].map((k, i) => <span key={k} className="hstack g4 fs12"><em className="not-italic">{['结构', '迭代', '表达'][i]}</em><Stars value={teacherScores[k]} size={14} /></span>)}</div>}</div>
          )}
          {phase === 3 && !!spec && !locked && workStatus !== 'rejected' && (
            <div className="s-banner locked-note"><div className="sb-ic"><Lock size={18} /></div><div className="grow"><b>点评环节开始啦，作品已锁定</b><span>现在不能继续改作品了。补全设计说明，当堂提交；如果还没写完说明，可以先写完再交。</span></div><button type="button" className="btn sm primary" onClick={() => setStep(4)}>去写说明并提交<ChevronRight size={14} /></button></div>
          )}
          {genFailCount > 0 && gen.status !== 'failed' && spec && !locked && phase === 2 && (
            <div className="s-banner info"><div className="sb-ic"><ShieldCheck size={18} /></div><div className="grow"><b>刚才生成失败不用怕</b><span>作品已经用其他方式造好并保存了。如果还想再试，可以在左侧返回第 1 步重新描述。</span></div></div>
          )}

          {/* 步骤内容 */}
          {step === 1 && (
            <StepSay
              prompt={prompt} setPrompt={setPrompt} listening={listening} interim={interim} toggleVoice={startVoice}
              tips={taskCard?.tips || []} antiExamples={taskCard?.antiExamples || []} moderation={moderationMsg}
              busy={intentBusy} onNext={submitIntent} locked={false} online={online}
              sketchOpen={sketchOpen} setSketchOpen={setSketchOpen}
              onSketchApply={(phrase) => { setPrompt((p) => (p.trim() ? p.replace(/[，。,\s]*$/, '') + phrase : phrase.replace(/^，/, ''))); toast('涂鸦的颜色和形状已经加进描述里了', { type: 'success' }); }}
              canBackToWork={!!spec && step > 3 ? false : false}
            />
          )}
          {step === 2 && restate && (
            <StepConfirm
              restate={restate} extras={extras} setExtras={setExtras}
              onBack={() => { setStep(1); setTimeout(() => document.getElementById('s-prompt-input')?.focus(), 150); }}
              onSuggestion={(s) => { setPrompt((p) => p.replace(/[，。,\s]*$/, '') + '，' + s); setStep(1); setTimeout(() => document.getElementById('s-prompt-input')?.focus(), 150); }}
              onConfirm={startGenerate}
            />
          )}
          {step === 3 && (
            <>
              {gen.status === 'failed' && !spec ? (
                <GenFailed gen={gen} onRetry={retryGenerate} onFallback={useFallbackSelf} onBack={() => { setGen({ status: 'idle', jobId: null, job: null, error: '', position: 0, eta: null }); setStep(1); }} />
              ) : genActive && !spec ? (
                <GenLoading gen={gen} prompt={prompt} />
              ) : spec ? (
                <StepEditor
                  spec={spec} bundles={bundles} selectedKey={selectedKey} setSelectedKey={(k) => { setSelectedKey(k); if (k) setInspectorTab('part'); }}
                  selectedBundle={selectedBundle} selectedGroups={selectedGroups} selColor={selColor}
                  onStageSelect={selectGroupFromStage} onStageMove={onStageMove}
                  inspectorTab={inspectorTab} setInspectorTab={setInspectorTab}
                  fitToken={fitToken} locked={locked || (phase === 3 && !locked && workStatus !== 'rejected')}
                  undo={undo} redo={redo} histInfo={histInfo}
                  applyVariant={applyVariant} applyColor={applyColor} applyScaleStep={applyScaleStep} applyRotate={applyRotate} applyMoveBtn={applyMoveBtn}
                  applyDuplicate={applyDuplicate} applyResetSpec={applyResetSpec}
                  wholeXf={spec.xf || { s: 1, ry: 0, ox: 0, oy: 0, oz: 0 }}
                  applyWholeScale={applyWholeScale} applyWholeRotate={applyWholeRotate} applyAlign={applyAlign} applyTheme={applyTheme}
                  onRegen={() => { saveServer(true); setStep(1); toast('重新描述一次，会生成新的作品（旧作品会被替换）', { type: 'info', duration: 2600 }); }}
                  onNext={() => { setStep(4); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                  genRetrying={genActive}
                />
              ) : gen.status === 'failed' ? (
                <GenFailed gen={gen} onRetry={retryGenerate} onFallback={useFallbackSelf} onBack={() => { setGen({ status: 'idle', jobId: null, job: null, error: '', position: 0, eta: null }); setStep(1); }} />
              ) : (
                <div className="card s-nospec">
                  <div className="s-nospec-ic"><Sparkles size={30} /></div>
                  <h3>还差一步：先让系统把描述“造”出来</h3>
                  <p>你已经写好了描述，回到第 1 步确认后生成；或者把这次课堂的兜底模板先拿来改。</p>
                  <div className="hstack g8 center wrap">
                    <button type="button" className="btn primary lg" onClick={() => setStep(1)}><ChevronLeft size={16} /> 回到描述</button>
                    <button type="button" className="btn outline" onClick={useFallbackSelf}><ShieldCheck size={16} /> 直接套用兜底模板</button>
                  </div>
                </div>
              )}
            </>
          )}
          {step === 4 && (
            <StepSubmit
              spec={spec} title={title} setTitle={setTitle} prompt={prompt} explanation={explanation} setExplanation={setExplanation}
              explainMode={explainMode} setExplainMode={setExplainMode}
              whatChanged={whatChanged} setWhatChanged={setWhatChanged} because={because} setBecause={setBecause} looksMore={looksMore} setLooksMore={setLooksMore}
              taskCard={taskCard} phase={phase} locked={locked} workStatus={workStatus} reviewReason={reviewReason}
              teacherComment={teacherComment} teacherScores={teacherScores} submittedInfo={submittedInfo} galleryLevel={galleryLevel}
              modCount={modCount} didReplace={didReplace} didColor={didColor} histInfo={histInfo}
              busy={busySubmit} onSubmit={handleSubmit} onBack={() => setStep(3)} onEditAgain={() => setStep(3)}
              onRefresh={onRefresh} online={online}
              selectedGroups={selectedKey ? selectedGroups : []} onSelectGroup={selectGroupFromStage}
            />
          )}

          {/* 底部求助按钮 */}
          {!locked && phase >= 2 && (
            <button type="button" className="s-help-fab" onClick={() => setHelpOpen(true)}><HandHelping size={17} /> 找老师帮忙</button>
          )}
        </>
      )}

      {/* 找老师帮忙 */}
      <Modal open={helpOpen} onClose={() => setHelpOpen(false)} title="找老师帮忙" subtitle="老师看板上，你的卡片会亮起“举手求助”，并排到最前面" width={440}
        footer={<><button type="button" className="btn ghost" onClick={() => setHelpOpen(false)}>我再试试</button><button type="button" className="btn primary" onClick={async () => {
          try {
            await post('/student/help', { studentId: sid, assignmentId: aid, message: helpText.trim() || '老师，我这里需要帮忙' });
            toast('已经告诉老师了，稍等一下，老师会过来', { type: 'success' });
            setHelpOpen(false); setHelpText('');
          } catch (e) { toast(e.message, { type: 'error' }); }
        }}><HandHelping size={16} /> 举手求助</button></>}>
        <div className="s-help-opts">
          {['我不知道该说什么', '我点不动/找不到按钮', '作品生成失败了', '我不知道怎么改', '我的东西不见了'].map((t) => (
            <button type="button" key={t} className={`chip ${helpText === t ? 'active' : ''}`} onClick={() => setHelpText(t)}>{t}</button>
          ))}
        </div>
        <textarea className="textarea mt12" rows={2} value={helpText} onChange={(e) => setHelpText(e.target.value)} placeholder="也可以写一句想让老师帮什么…" maxLength={80} />
      </Modal>
    </div>
  );

  // ---------- 提交 ----------
  async function handleSubmit() {
    if (busySubmit) return;
    if (!online) { toast('现在断网了，草稿已存在本机；网络恢复后再提交', { type: 'warn' }); return; }
    const text = (explanation || '').trim();
    if (text.length < 2) { toast('还差一句设计说明：用“我改了___，因为___”写一句再提交吧', { type: 'warn' }); return; }
    if (workStatus === 'approved') { toast('作品已经通过老师审核，不能再改啦', { type: 'info' }); return; }
    setBusySubmit(true);
    try {
      await flushEvents();
      await saveServer(true);
      let thumb = null;
      try { thumb = renderSpecToDataURL(spec, 520); } catch { thumb = null; }
      if (thumb && thumb.length > 700 * 1024) thumb = null;
      const d = await post('/student/submit', { studentId: sid, assignmentId: aid, spec, explanation: text, title: title || spec.title || '我的作品', prompt, thumbnail: thumb });
      setSubmittedInfo({ preReview: d.preReview, suggested: d.suggested, status: d.status, work: d.work });
      setWorkStatus(d.status); setLocked(true);
      setDraft((s) => ({ ...s, dirty: false, serverAt: Date.now() })); dirtyRef.current = false;
      setBanner(null);
      try { localStorage.removeItem(DRAFT_KEY(sid, aid)); } catch { /* ignore */ }
      toast(d.status === 'pending_review' ? '已提交！作品里有需要老师复核的内容，老师会优先看' : '已当堂提交！老师通过后会收进你的私人展厅；优秀作品还会入选班级展厅', { type: 'success', title: '提交成功', duration: 4600 });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      if (e.code === 'EXPLANATION_REQUIRED') { toast(e.message, { type: 'warn' }); }
      else if (e.code === 'MODERATION_BLOCKED') { toast(e.message, { type: 'error', title: '提交前审核未通过', duration: 6000 }); }
      else if (e.status === 409) { toast(e.message, { type: 'warn' }); await onRefresh(); }
      else toast(e.message, { type: 'error' });
    } finally { setBusySubmit(false); }
  }
}
// =============================================================
// 环节门：情境导入 / 拆解范作
// =============================================================
function BriefingGate({ assignment, taskCard, cd, klass, student }) {
  const phase = assignment.phase;
  const [decompose, setDecompose] = useState(false);
  const [selected, setSelected] = useState([]);
  useEffect(() => { setSelected([]); }, [phase]);
  const sampleSpec = taskCard?.sampleSpec || null;
  const sampleGroups = useMemo(() => (sampleSpec ? groupList(sampleSpec) : []), [sampleSpec]);
  const picked = selected[0] ? sampleGroups.find((g) => g.group === selected[0]) || null : null;
  const pickedOpts = picked && picked.replaceable && picked.kind ? (VARIANT_OPTIONS[picked.kind]?.options?.length || 0) : 0;
  const steps = taskCard?.steps || [];
  const cur = steps[phase] || null;
  return (
    <div className="s-gate">
      <div className="s-gate-hero">
        <div className="s-gate-left">
          <span className="tag coral"><Clock size={13} /> 现在不用动手，先看清楚</span>
          <h1>{phase === 0 ? '等一等，先听老师抛问题' : '范作拆开了看，部件一目了然'}</h1>
          <p className="s-gate-guide">{assignment.guide}</p>
          <div className="s-phase-list">
            {assignment.phases.map((p, i) => (
              <div key={p.key} className={`s-phase-item ${i < phase ? 'done' : i === phase ? 'now' : ''}`}>
                <span className="spi-num">{i < phase ? <Check size={13} /> : i + 1}</span>
                <div><b>{p.name}</b><em>{p.minutes} 分钟</em></div>
              </div>
            ))}
          </div>
          {cur && (
            <div className="s-gate-now">
              <div className="sgn-title"><span>这一环节，你要做的</span><b>{cur.title}</b></div>
              <p>{cur.student}</p>
            </div>
          )}
          <div className="s-gate-timer">
            <div className={`sgt-num ${cd.urgent ? 'urgent' : ''}`}>{cd.text}</div>
            <div className="sgt-label">{assignment.paused ? '老师暂停了计时' : `距离进入下一环节 · 创作入口将在 ${phase === 0 ? '拆解范作之后' : '创作环节'} 自动开放`}</div>
          </div>
          <div className="s-gate-tip"><Lock size={14} /> 现在还不能创作——这是故意的：先看清楚“整体由部件构成”，等会儿造得更像。</div>
        </div>
        <div className="s-gate-right">
          {sampleSpec ? (
            <div className="s-gate-sample card">
              <div className="s-gate-sample-head">
                <span className="tag dark">范作 · {taskCard?.samplePrompt ? `“${taskCard.samplePrompt}”` : '老师的范作'}</span>
                <div className="hstack g6">
                  <button type="button" className={`tool-chip ${decompose ? 'on' : ''}`} onClick={() => { setDecompose((v) => !v); setSelected([]); }}><Layers size={14} /> {decompose ? '合起来' : '拆开看部件'}</button>
                </div>
              </div>
              <div className="s-gate-stage">
                <ModelStage spec={sampleSpec} selectedGroups={selected} onSelectGroup={(g) => setSelected(g ? [g] : [])} selectable decompose={decompose} autoRotate={!decompose && !selected.length} autoRotateSpeed={0.95} fitToken={`gate-${assignment.id}-${phase}-${decompose}`} />
                {picked && (
                  <div className="s-gate-picked" role="status" aria-live="polite">
                    <span className="sgp-ic"><Boxes size={13} /></span>
                    <span className="sgp-k">你点中的是</span>
                    <b>{picked.label}</b>
                    {pickedOpts > 0 ? <em>可换 {pickedOpts} 种样式</em> : <em>基础部件</em>}
                    <span className="sgp-n">{picked.parts.length} 个零件</span>
                  </div>
                )}
                <div className={`s-gate-stage-hint ${picked ? 'picked' : ''}`} aria-live="polite">
                  {picked ? '再点别的部件看看它叫什么；点作品周围的空白处取消选中'
                    : decompose ? '每个零件都“飘”开了：看看它由哪些部件组成、分别在哪里'
                    : '拖拽转一转，点一个部件，看看它叫什么'}
                </div>
              </div>
              {decompose && (
                <div className="s-gate-parts">
                  {[...new Map(sampleSpec.parts.map((p) => [p.group, p.label])).values()].slice(0, 18).map((l, i) => <span key={i} className="part-chip">{l}</span>)}
                  <span className="part-chip more">共 {sampleSpec.parts.length} 个零件</span>
                </div>
              )}
            </div>
          ) : (
            <div className="s-gate-sample card placeholder">
              <div className="sgp-glow" />
              <div className="s-gate-placeholder">
                <Sparkles size={30} />
                <b>{phase === 0 ? '老师正在抛出一个问题…' : '老师正在展示范作…'}</b>
                <span>{phase === 0 ? '范作在「拆解范作」环节推送到你的屏幕上' : '看老师的大屏：旋转、拆开、数一数部件'}</span>
              </div>
            </div>
          )}
        </div>
      </div>
      {/* 任务卡预览 */}
      {taskCard && (
        <div className="s-gate-card card">
          <div className="sgc-head">
            <div><div className="kicker">今天的任务卡</div><h2>{taskCard.title}</h2></div>
            <div className="hstack g6 wrap"><span className="tag">{taskCard.durationMin || 40} 分钟</span><span className="tag">五（3）班</span></div>
          </div>
          <div className="sgc-goal"><b>一句话目标</b><p>{taskCard.oneLineGoal}</p></div>
          <div className="sgc-driving"><Target size={16} /><div><b>驱动问题</b><p>{taskCard.drivingQuestion}</p></div></div>
          <div className="sgc-cols">
            <div>
              <b className="sgc-sub">三个反例 · 先别这样说</b>
              <ul className="sgc-anti">{taskCard.antiExamples?.map((t, i) => <li key={i}><X size={13} />{t}</li>)}</ul>
            </div>
            <div>
              <b className="sgc-sub">语言支架 · 说清楚这三件事</b>
              <div className="sgc-frame-list"><span>① 是什么？<em>比如：小汽车 / 小猫 / 小房子</em></span><span>② 什么颜色？<em>比如：红色 / 蓝色 / 彩虹色</em></span><span>③ 有什么特点？<em>比如：大尾翼 / 戴生日帽 / 有烟囱</em></span></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================
// 步骤 1：说
// =============================================================
function StepSay({ prompt, setPrompt, listening, interim, toggleVoice, tips, antiExamples, moderation, busy, onNext, online, sketchOpen, setSketchOpen, onSketchApply }) {
  const [inspireIdx, setInspireIdx] = useState(() => Math.floor(Math.random() * INSPIRE.length));
  const rotateInspire = () => setInspireIdx((i) => (i + 1 + Math.floor(Math.random() * 3)) % INSPIRE.length);
  const useInspire = () => { setPrompt(INSPIRE[inspireIdx]); toast2('已把灵感放进描述，可以再改几个字'); };
  const toast2 = (m) => { /* 静默，由视觉反馈 */ };
  return (
    <div className="s-say">
      <div className="card s-say-main">
        <div className="s-say-head">
          <div className="s-say-num">1</div>
          <div><h2>用一句话，说说你想造什么</h2><p>说清楚 <b>是什么 + 什么颜色 + 有什么特点</b>，系统就能听懂、复述给你确认。</p></div>
        </div>
        <div className={`s-prompt-box ${listening ? 'listening' : ''}`}>
          <textarea id="s-prompt-input" className="s-prompt-input" rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value.slice(0, 140))} placeholder="例如：一辆红色的小汽车，圆圆的，有四个轮子，还要一个大尾翼" disabled={listening} maxLength={140} />
          <div className="s-prompt-foot">
            <span className="s-prompt-count">{prompt.length}/140</span>
            <div className="hstack g8">
              {(prompt || listening) && !listening && <button type="button" className="btn ghost sm" onClick={() => setPrompt('')}>清空</button>}
              <button type="button" className={`s-mic-btn ${listening ? 'on' : ''}`} onClick={toggleVoice} title="点击说话（语音转文字）">
                {listening ? <span className="s-voice-bars"><i /><i /><i /><i /></span> : <Mic size={18} />}
                <span>{listening ? '正在听…点一下结束' : '点我说话'}</span>
              </button>
            </div>
          </div>
          {listening && <div className="s-interim">{interim ? `“${interim}”` : '请说出你的想法，比如：一辆红色的小汽车…'}</div>}
        </div>
        {moderation && (
          <div className="s-moderation"><div className="sm-ic"><CircleAlert size={18} /></div><div><b>这句话暂时不能通过</b><p>{moderation.reason || '换一种更积极、友善的说法再试试。'}</p>{moderation.suggestion && <span>{moderation.suggestion}</span>}</div></div>
        )}
        <div className="s-say-actions">
          <button type="button" className="btn primary lg s-next-btn" onClick={onNext} disabled={busy || !prompt.trim() || !online}>
            {busy ? <Spinner light size={17} /> : <Sparkles size={17} />} 下一步：让系统复述确认 <ChevronRight size={17} />
          </button>
          <span className="hint">{online ? '按 Enter 也可以（在输入框外点这个按钮）' : '当前离线：草稿已存在本机，联网后再继续'}</span>
        </div>
        <div className="s-inspire">
          <div className="s-inspire-title"><Lightbulb size={15} /> 没灵感？转一下灵感轮盘</div>
          <div className="s-inspire-roll"><span>“{INSPIRE[inspireIdx]}”</span></div>
          <div className="hstack g8 wrap">
            <button type="button" className="btn sm outline" onClick={rotateInspire}><RefreshCw size={14} /> 换一个灵感</button>
            <button type="button" className="btn sm dark" onClick={() => setPrompt(INSPIRE[inspireIdx])}><Check size={14} /> 就用这个</button>
            <span className="hint">抄过来还能改颜色、改特点——不是照抄，是起步。</span>
          </div>
        </div>
      </div>

      <div className="s-say-side">
        {antiExamples?.length > 0 && (
          <div className="card s-anti-card">
            <div className="s-side-title"><X size={15} /> 这样说，系统会听不懂</div>
            <ul>{antiExamples.map((t, i) => <li key={i}><span className="anti-x"><X size={12} /></span><p>{t}</p></li>)}</ul>
          </div>
        )}
        <div className={`card s-sketch-card ${sketchOpen ? 'open' : ''}`}>
          <div className="hstack between">
            <div className="s-side-title" style={{ margin: 0 }}><Pencil size={15} /> 涂鸦也能帮你找灵感</div>
            <button type="button" className="btn xs outline" onClick={() => setSketchOpen((v) => !v)}>{sketchOpen ? '收起画板' : '打开画板'}</button>
          </div>
          <p className="hint mt8">不会说？先随手画一画。系统会读出你用的<b>主色</b>和<b>大概形状</b>，帮你把感觉变成一句话。</p>
          {sketchOpen && <SketchPad onApply={onSketchApply} />}
        </div>
        {tips?.length > 0 && (
          <div className="card s-tips-card">
            <div className="s-side-title"><Lightbulb size={15} /> 提示锦囊</div>
            <div className="hstack g6 wrap">{tips.map((t, i) => <span key={i} className="chip static">{t}</span>)}</div>
          </div>
        )}
      </div>
    </div>
  );
}

// 涂鸦画板
function SketchPad({ onApply }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const lastRef = useRef(null);
  const [color, setColor] = useState(SKETCH_COLORS[0].hex);
  const [hasInk, setHasInk] = useState(false);
  const [analysis, setAnalysis] = useState(null);

  useEffect(() => {
    const c = canvasRef.current; if (!c) return;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#FFFDF9'; ctx.fillRect(0, 0, c.width, c.height);
  }, []);

  const pos = (e) => {
    const c = canvasRef.current, r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  };
  const down = (e) => {
    e.preventDefault();
    const c = canvasRef.current; c.setPointerCapture?.(e.pointerId);
    drawing.current = true; lastRef.current = pos(e);
    draw(e);
  };
  const draw = (e) => {
    if (!drawing.current) return;
    const c = canvasRef.current, ctx = c.getContext('2d'); const p = pos(e); const l = lastRef.current || p;
    ctx.strokeStyle = color; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    lastRef.current = p; setHasInk(true); setAnalysis(null);
  };
  const up = () => { drawing.current = false; lastRef.current = null; };
  const clear = () => {
    const c = canvasRef.current, ctx = c.getContext('2d');
    ctx.fillStyle = '#FFFDF9'; ctx.fillRect(0, 0, c.width, c.height);
    setHasInk(false); setAnalysis(null);
  };
  const readSketch = () => {
    const c = canvasRef.current, ctx = c.getContext('2d');
    const img = ctx.getImageData(0, 0, c.width, c.height).data;
    const counts = SKETCH_COLORS.map(() => 0);
    let minX = c.width, minY = c.height, maxX = 0, maxY = 0, ink = 0;
    const rgbs = SKETCH_COLORS.map((k) => [parseInt(k.hex.slice(1, 3), 16), parseInt(k.hex.slice(3, 5), 16), parseInt(k.hex.slice(5, 7), 16)]);
    for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) {
      const i = (y * c.width + x) * 4; const r = img[i], g = img[i + 1], b = img[i + 2];
      if (r > 246 && g > 240 && b > 232) continue; // 纸底
      ink++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      let best = 0, bd = Infinity;
      rgbs.forEach(([R, G, B], k) => { const d = (r - R) ** 2 + (g - G) ** 2 + (b - B) ** 2; if (d < bd) { bd = d; best = k; } });
      counts[best]++;
    }
    if (ink < 30) { setAnalysis({ empty: true }); return; }
    const bi = counts.indexOf(Math.max(...counts));
    const w = Math.max(1, maxX - minX), h = Math.max(1, maxY - minY);
    const ratio = w / h;
    const fill = ink * 4 / (w * h);
    let shapeWord = '圆圆的';
    if (fill < 0.28 || ratio > 1.7) shapeWord = '长长的';
    else if (ratio < 0.62) shapeWord = '高高的';
    else if (ratio > 1.28 && fill < 0.55) shapeWord = '扁扁的';
    else if (fill > 0.42) shapeWord = '圆滚滚的';
    setAnalysis({ colorName: SKETCH_COLORS[bi].name, colorHex: SKETCH_COLORS[bi].hex, shapeWord, ratio, fill });
  };
  const apply = () => {
    if (!analysis || analysis.empty) return;
    onApply(`，主色是${analysis.colorName}，看起来${analysis.shapeWord}`);
    setAnalysis({ ...analysis, applied: true });
  };
  return (
    <div className="sketch-wrap">
      <div className="sketch-palette">
        {SKETCH_COLORS.map((c) => <button type="button" key={c.hex} className={`swatch ${color === c.hex ? 'on' : ''}`} style={{ background: c.hex }} onClick={() => setColor(c.hex)} title={c.name} aria-label={c.name} />)}
        <button type="button" className="btn xs ghost" onClick={clear}><Eraser size={13} /> 清空</button>
      </div>
      <canvas ref={canvasRef} width={420} height={250} className="sketch-canvas" onPointerDown={down} onPointerMove={draw} onPointerUp={up} onPointerLeave={up} onPointerCancel={up} />
      <div className="hstack g8 wrap">
        <button type="button" className="btn sm dark" onClick={readSketch} disabled={!hasInk}><Sparkles size={14} /> 读一读我的涂鸦</button>
        <span className="hint">不用画得好看，颜色和轮廓就行</span>
      </div>
      {analysis && (analysis.empty
        ? <div className="sketch-result hint">画板上还没有内容，先画几笔吧。</div>
        : (
          <div className="sketch-result">
            <div className="sr-line"><span className="sr-dot" style={{ background: analysis.colorHex }} /> 我读到：主色是<b>{analysis.colorName}</b>，形状看起来<b>{analysis.shapeWord}</b></div>
            <div className="sr-phrase">会加进描述的一句：“主色是{analysis.colorName}，看起来{analysis.shapeWord}”</div>
            <button type="button" className="btn sm primary" onClick={apply} disabled={analysis.applied}>{analysis.applied ? '已加入描述 ✓' : '把这句话加进描述'}</button>
          </div>
        ))}
    </div>
  );
}

// =============================================================
// 步骤 2：确认
// =============================================================
function StepConfirm({ restate, extras = [], setExtras, onBack, onConfirm, onSuggestion }) {
  const [extraText, setExtraText] = useState('');
  const [extraMsg, setExtraMsg] = useState(null);
  const addExtraText = (raw) => {
    const text = String(raw ?? extraText).trim();
    if (!text) return;
    const { items, unknown } = parseExtrasInput(text);
    if (!items.length) {
      setExtraMsg({ type: 'warn', text: `没认出“${unknown || text}”。可以补：小翅膀、蝴蝶结、围巾、小背包、皇冠、眼镜、头顶小花、小星星、小帽子、小尾巴、小旗子、玩具飞机、羽毛球拍` });
      return;
    }
    const merged = [...extras];
    const added = [];
    for (const it of items) {
      if (!merged.some((x) => x.id === it.id)) { merged.push(it); added.push(it.name); }
    }
    setExtras(merged);
    setExtraText('');
    setExtraMsg(added.length
      ? { type: 'ok', text: `已加上 ${added.join('、')}${unknown ? `；“${unknown}”还没认出来，先没有加` : ''}。生成时会一起造出来，之后还能单独选中修改。` }
      : { type: 'warn', text: '这几个组件已经在补充清单里了。' });
  };
  const toggleQuick = (def) => {
    if (extras.some((x) => x.id === def.id)) { setExtras(extras.filter((x) => x.id !== def.id)); setExtraMsg(null); return; }
    setExtras([...extras, { id: def.id, name: def.name, color: def.tint || '#E8501F' }]);
    setExtraMsg({ type: 'ok', text: `已加上 ${def.name}，生成时会一起造出来。` });
  };
  const removeExtra = (id) => { setExtras(extras.filter((x) => x.id !== id)); setExtraMsg(null); };
  return (
    <div className="s-confirm">
      <div className="card s-confirm-main">
        <div className="s-confirm-head">
          <div className="s-confirm-ic"><MessageCircle size={24} /></div>
          <div>
            <div className="kicker">复述确认 · 这一步最关键</div>
            <h2>我听到的是这样，对吗？</h2>
            <p>机器会先“把听到的说回给你听”，避免会错意。不对的话，点“再改改”。</p>
          </div>
        </div>
        <div className="s-restate">
          <div className="s-restate-headline">{restate.headline}</div>
          <p className="s-restate-sentence">{restate.sentence}</p>
          {restate.warnings?.map((w, i) => (
            <div key={i} className={`s-restate-warn ${w.type}`}>{w.type === 'warn' ? <TriangleAlert size={15} /> : <Lightbulb size={15} />}<span>{w.text}</span></div>
          ))}
          <div className="s-restate-elements">
            {restate.elements.map((el, i) => (
              <div className="s-el" key={i}>
                <span className="s-el-label">{el.label}</span>
                <div className="s-el-value">
                  {el.swatches?.length > 0 && <span className="s-el-swatches">{el.swatches.map((c, j) => <i key={j} style={{ background: c }} title={restate.colorNames?.[j]} />)}</span>}
                  <b>{el.value}</b>
                </div>
              </div>
            ))}
          </div>
          <div className="s-plan">
            <div className="s-plan-title"><Boxes size={15} /> 我准备拆成这些部件来造 <span>共 {restate.totalGroups + extras.length} 组 · {restate.totalParts} 个零件 · {restate.replaceableGroups} 组可换样式{extras.length ? ` · 含补充 ${extras.length} 件` : ''}</span></div>
            <div className="s-plan-chips">
              {restate.plan.map((p, i) => <span key={i} className="plan-chip">{p.text}</span>)}
              {restate.planMore > 0 && <span className="plan-chip more">还有 {restate.planMore} 组…</span>}
              {extras.map((e) => <span key={`extra-${e.id}`} className="plan-chip extra"><i style={{ background: e.color }} />{e.name}<em>补充</em></span>)}
            </div>
          </div>
        </div>

        {/* 补充框：AI 没识别到的组件，学生自己加 */}
        <div className="s-extra" id="s-extra-box">
          <div className="s-extra-head">
            <span className="s-extra-ic"><Sparkles size={17} /></span>
            <div>
              <b>AI 没识别到的组件？在这里自己补上</b>
              <p>比如手里拿的玩具、头上的装饰、身上的配件。补上后会和你说的主体一起造进作品，生成后还能单独选中、换颜色、调大小。</p>
            </div>
          </div>
          <form className="s-extra-form" onSubmit={(e) => { e.preventDefault(); addExtraText(); }}>
            <input
              className="input s-extra-input" id="s-extra-input" value={extraText} maxLength={60}
              onChange={(e) => { setExtraText(e.target.value); setExtraMsg(null); }}
              placeholder="例如：一对粉色小翅膀，再戴一副眼镜，手里拿着玩具飞机" aria-label="补充 AI 没识别到的组件"
            />
            <button type="submit" className="btn dark s-extra-add" disabled={!extraText.trim()}><Plus size={15} /> 加入组件</button>
          </form>
          <div className="s-extra-quick">
            <span className="s-extra-quick-k">点一下快速加：</span>
            {EXTRA_CATALOG.map((d) => {
              const on = extras.some((x) => x.id === d.id);
              return (
                <button type="button" key={d.id} className={`s-extra-pick ${on ? 'on' : ''}`} onClick={() => toggleQuick(d)} aria-pressed={on}>
                  {on ? <Check size={12} /> : <Plus size={12} />} {d.name}
                </button>
              );
            })}
          </div>
          {extras.length > 0 && (
            <div className="s-extra-list" aria-live="polite">
              <span className="s-extra-list-k">已补充 {extras.length} 个：</span>
              {extras.map((e) => (
                <span className="s-extra-chip" key={e.id}>
                  <i style={{ background: e.color }} /> {e.name}
                  <button type="button" onClick={() => removeExtra(e.id)} aria-label={`移除${e.name}`}><X size={12} /></button>
                </span>
              ))}
              <button type="button" className="s-extra-clear" onClick={() => { setExtras([]); setExtraMsg(null); }}>清空</button>
            </div>
          )}
          {extraMsg && (
            <div className={`s-extra-msg ${extraMsg.type}`} role="status">
              {extraMsg.type === 'ok' ? <Check size={14} /> : <TriangleAlert size={14} />}<span>{extraMsg.text}</span>
            </div>
          )}
        </div>

        <div className="s-confirm-actions">
          <button type="button" className="btn outline lg" onClick={onBack}><Pencil size={16} /> 再改改描述</button>
          <button type="button" className="btn primary lg" onClick={onConfirm}><Check size={18} /> 对，就是这样，开始造！</button>
        </div>
        <div className="s-confirm-note"><ShieldCheck size={13} /> 确认后进入生成队列，通常几秒内就能看到你的 3D 作品；不满意可以随时回来改描述重新造。</div>
      </div>
      <aside className="s-confirm-side">
        {restate.suggestions?.length > 0 && (
          <div className="card">
            <div className="s-side-title"><Sparkles size={15} /> 想让作品更特别？补一句试试</div>
            <p className="hint mb8">点一下，会把这句话加到描述末尾，再让你确认。</p>
            <div className="vstack g6">{restate.suggestions.map((s) => <button type="button" key={s} className="s-sug-btn" onClick={() => onSuggestion(s)}><Plus size={14} /> {s}</button>)}</div>
          </div>
        )}
        {!restate.matched && restate.examples?.length > 0 && (
          <div className="card">
            <div className="s-side-title"><Lightbulb size={15} /> 可以这样描述</div>
            <div className="vstack g6">{restate.examples.map((s, i) => <button type="button" key={i} className="s-sug-btn" onClick={() => onSuggestion('')}>{s}</button>)}</div>
          </div>
        )}
        <div className="card s-confirm-tip">
          <b>为什么先确认？</b>
          <p>系统听错一个颜色，作品就会“不是你想的”。先看一眼部件清单，比造完再返工快得多——这也是设计师的真实习惯。</p>
        </div>
      </aside>
    </div>
  );
}

// =============================================================
// 生成中 / 生成失败
// =============================================================
const GEN_STEPS = ['理解你的描述', '搭出部件骨架', '装配零件与材质', '打磨细节，准备交付'];
function GenLoading({ gen, prompt }) {
  const [tick, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick((x) => (x + 1) % GEN_STEPS.length), 800); return () => clearInterval(t); }, []);
  const queued = gen.status === 'queued';
  return (
    <div className="card s-gen">
      <div className="s-gen-art">
        <div className="s-gen-orb"><Sparkles size={30} /></div>
        <span className="s-gen-c1" /><span className="s-gen-c2" /><span className="s-gen-c3" />
      </div>
      <div className="s-gen-title">{queued ? '正在排队，马上轮到你' : '正在把你的想法，造成 3D 作品…'}</div>
      <div className="s-gen-prompt">“{prompt}”</div>
      {queued ? (
        <div className="s-gen-queue">
          <div className="sgq-num">前面还有 <b>{Math.max(0, (gen.position || 1) - 1)}</b> 位同学</div>
          <div className="sgq-sub">{gen.position ? `你的位置：第 ${gen.position} 位` : '已进入队列'} · 全班一起生成时按先来后到，不会卡住</div>
        </div>
      ) : (
        <div className="s-gen-steps">
          {GEN_STEPS.map((s, i) => <span key={s} className={i < tick ? 'done' : i === tick ? 'now' : ''}>{i < tick ? <Check size={13} /> : i === tick ? <Spinner size={13} /> : <em>{i + 1}</em>}{s}</span>)}
        </div>
      )}
      <div className="s-gen-foot"><ShieldCheck size={13} /> 生成期间可以离开页面吗？最好不要——留在这里，完成后会立刻给你可修改的作品。</div>
    </div>
  );
}

function GenFailed({ gen, onRetry, onFallback, onBack }) {
  return (
    <div className="card s-genfail">
      <div className="s-genfail-ic"><ShieldCheck size={32} /></div>
      <h2>这次没造出来，别担心——作品不会开天窗</h2>
      <p className="s-genfail-err">{gen.error || '生成引擎刚才走神了一下'}</p>
      <p>你可以选择：<b>再试一次</b>，或者先用<b>最接近的兜底模板</b>开始改——它同样是一件完整、可编辑的作品，也能交、能评。</p>
      <div className="s-genfail-actions">
        <button type="button" className="btn primary lg" onClick={onFallback}><ShieldCheck size={17} /> 用兜底模板继续（推荐）</button>
        <button type="button" className="btn outline lg" onClick={onRetry}><RefreshCw size={16} /> 再试一次</button>
        <button type="button" className="btn ghost" onClick={onBack}>回去改描述</button>
      </div>
      <div className="s-genfail-note">老师看板会看到你的状态；你也可以点右下角「找老师帮忙」。</div>
    </div>
  );
}

// =============================================================
// 步骤 3：造与改
// =============================================================
function StepEditor(props) {
  const {
    spec, bundles, selectedKey, setSelectedKey, selectedBundle, selectedGroups, selColor, onStageSelect, onStageMove,
    inspectorTab, setInspectorTab, fitToken, locked, undo, redo, histInfo, applyVariant, applyColor, applyScaleStep,
    applyRotate, applyMoveBtn, applyDuplicate, applyResetSpec, wholeXf, applyWholeScale, applyWholeRotate, applyAlign, applyTheme, onRegen, onNext, genRetrying,
  } = props;
  const [themeOpen, setThemeOpen] = useState(false);
  const scrollRef = useRef(null);
  // 当选中部件时，自动让对应清单项滚入视野
  useEffect(() => { if (selectedKey) { const el = scrollRef.current?.querySelector(`[data-key="${CSS.escape(selectedKey)}"]`); el?.scrollIntoView({ block: 'nearest' }); } }, [selectedKey]);
  return (
    <div className="s-editor">
      {/* 左侧：部件清单 */}
      <aside className="s-parts card">
        <div className="s-panel-head">
          <div><b>部件清单</b><span>{bundles.length} 组 · {spec.parts.length} 个零件</span></div>
          <Layers size={16} />
        </div>
        <div className="s-parts-list" ref={scrollRef}>
          {bundles.map((b) => (
            <button type="button" key={b.key} data-key={b.key} className={`s-part-item ${selectedKey === b.key ? 'on' : ''}`} onClick={() => { setSelectedKey(selectedKey === b.key ? null : b.key); }}>
              <span className="sp-color" style={{ background: spec.parts.find((p) => p.group === b.groups[0] && !p.lc)?.c || b.color }} />
              <span className="sp-name">{b.label}{b.groups.length > 1 && <em>×{b.groups.length}</em>}</span>
              {b.replaceable && <span className="sp-can" title="可以换样式"><RefreshCw size={12} /></span>}
            </button>
          ))}
        </div>
        <div className="s-parts-foot">
          <span><RefreshCw size={12} /> 带标记的部件可换样式</span>
          <span className="hint">点清单或直接点作品上的部件</span>
        </div>
      </aside>

      {/* 中间：舞台 */}
      <div className="s-stage-wrap card">
        <div className="s-stage-top">
          <div className="hstack g6 wrap">
            <span className="tag dark">{locked ? <><Lock size={12} /> 已锁定</> : <><Pencil size={12} /> 改一改</>}</span>
            <span className="s-stage-name">《{spec.title || '我的作品'}》</span>
          </div>
          <div className="hstack g6">
            <button type="button" className="icon-btn sm" onClick={undo} disabled={!histInfo.u || locked} title="撤销 (Ctrl+Z)" aria-label="撤销"><Undo2 size={16} /></button>
            <button type="button" className="icon-btn sm" onClick={redo} disabled={!histInfo.r || locked} title="重做 (Ctrl+Y)" aria-label="重做"><Redo2 size={16} /></button>
            <button type="button" className={`btn xs outline ${inspectorTab === 'whole' ? 'on-dark' : ''}`} onClick={() => setInspectorTab(inspectorTab === 'whole' ? 'part' : 'whole')}><Maximize2 size={13} /> 整体</button>
          </div>
        </div>
        <div className="s-stage-main">
          <ModelStage
            spec={spec} selectedGroups={selectedGroups} onSelectGroup={onStageSelect} onMoveGroup={onStageMove}
            editable={!locked} orbit autoRotate={false} fitToken={fitToken} pad={1.02}
          />
          <div className="s-stage-hint">
            {locked ? <span><Lock size={13} /> 点评环节已锁定作品，去补全说明并提交吧</span>
              : selectedBundle ? <span><span className="sh-dot" /> 已选中「{selectedBundle.label}」：在作品上拖动它，或在右侧换样式、改颜色</span>
                : <span><Eye size={13} /> 拖空白处旋转 · 点部件选中 · 选中后可拖动挪位置</span>}
          </div>
          {genRetrying && <div className="s-stage-veil"><Spinner light size={22} /><span>重新生成中…</span></div>}
        </div>
        <div className="s-stage-foot">
          <div className="hstack g8 wrap">
            <button type="button" className="btn sm outline" onClick={onRegen} disabled={locked}><Pencil size={14} /> 重新描述</button>
            <button type="button" className="btn sm outline" onClick={applyResetSpec} disabled={locked || !histInfo.u}><RotateCcw size={14} /> 回到刚生成的样子</button>
            {!locked && <span className="hint">已修改 {histInfo.u + (locked ? 0 : 0)} 步操作 · 随时可撤销</span>}
          </div>
          <button type="button" className="btn primary s-to-submit" onClick={() => { if (!locked) onNext(); else onNext(); setInspectorTab('whole'); }}>
            {locked ? '去写说明并提交' : '改好了，去写说明'} <ChevronRight size={17} />
          </button>
        </div>
      </div>

      {/* 右侧：检查器 */}
      <aside className="s-inspector card">
        <div className="s-insp-tabs">
          <button type="button" className={inspectorTab === 'part' ? 'on' : ''} onClick={() => setInspectorTab('part')} disabled={!selectedBundle}>选中的部件</button>
          <button type="button" className={inspectorTab === 'whole' ? 'on' : ''} onClick={() => setInspectorTab('whole')}>整体作品</button>
        </div>
        {inspectorTab === 'part' && (selectedBundle ? (
          <div className="s-insp-body">
            <div className="s-insp-title">
              <span className="si-swatch" style={{ background: selColor }} />
              <div><b>{selectedBundle.label}{selectedBundle.groups.length > 1 ? ` ×${selectedBundle.groups.length}` : ''}</b><span>{selectedBundle.replaceable ? `${VARIANT_OPTIONS[selectedBundle.kind]?.title || '样式'}可换 · ${selectedBundle.parts} 个零件` : `基础部件 · ${selectedBundle.parts} 个零件`}</span></div>
            </div>
            {selectedBundle.replaceable && VARIANT_OPTIONS[selectedBundle.kind] && (
              <div className="s-insp-sec">
                <div className="s-insp-label"><RefreshCw size={14} /> {VARIANT_OPTIONS[selectedBundle.kind].title} <em>换一个，马上不一样</em></div>
                <div className="s-variants">
                  {VARIANT_OPTIONS[selectedBundle.kind].options.map((o) => (
                    <button type="button" key={o.id} className={`s-variant ${selectedBundle.variant === o.id ? 'on' : ''}`} onClick={() => applyVariant(o.id)} disabled={locked}>
                      <span className="sv-radio">{selectedBundle.variant === o.id && <Check size={12} />}</span>
                      <span className="sv-text"><b>{o.name}</b><em>{o.desc}</em></span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="s-insp-sec">
              <div className="s-insp-label"><Palette size={14} /> 换颜色</div>
              <div className="s-swatches">
                {QUICK_SWATCHES.map((c) => <button type="button" key={c} className={`swatch ${selColor.toLowerCase() === c.toLowerCase() ? 'on' : ''}`} style={{ background: c }} onClick={() => applyColor(c)} disabled={locked} aria-label={c} />)}
                <label className={`swatch custom ${!QUICK_SWATCHES.some((q) => q.toLowerCase() === selColor.toLowerCase()) ? 'on' : ''}`} title="自定义颜色">
                  <input type="color" value={selColor} onChange={(e) => applyColor(e.target.value)} disabled={locked} />
                  <Plus size={13} />
                </label>
              </div>
            </div>
            <div className="s-insp-sec">
              <div className="s-insp-label"><Maximize2 size={14} /> 大小</div>
              <div className="s-size-row">
                <button type="button" className="btn sm outline" onClick={() => applyScaleStep(0.88)} disabled={locked}><Minus size={14} /> 小一点</button>
                <button type="button" className="btn sm outline" onClick={() => applyScaleStep(1.14)} disabled={locked}><Plus size={14} /> 大一点</button>
              </div>
              <div className="hint">保持比例放大缩小，位置不变；太大会被“挪回来”哦。</div>
            </div>
            <div className="s-insp-sec">
              <div className="s-insp-label"><RotateCcw size={14} /> 挪一挪 / 转一转 <em>也可以直接在作品上拖</em></div>
              <div className="s-nudge-grid">
                <button type="button" className="btn sm outline" onClick={() => applyMoveBtn(0.15, 0, 0)} disabled={locked}>→ 右移</button>
                <button type="button" className="btn sm outline" onClick={() => applyMoveBtn(-0.15, 0, 0)} disabled={locked}>← 左移</button>
                <button type="button" className="btn sm outline" onClick={() => applyMoveBtn(0, 0.15, 0)} disabled={locked}>↑ 上移</button>
                <button type="button" className="btn sm outline" onClick={() => applyMoveBtn(0, -0.15, 0)} disabled={locked}>↓ 下移</button>
                <button type="button" className="btn sm outline" onClick={() => applyRotate(-15)} disabled={locked}>↺ 左转 15°</button>
                <button type="button" className="btn sm outline" onClick={() => applyRotate(15)} disabled={locked}>↻ 右转 15°</button>
                <button type="button" className="btn sm outline rot90" onClick={() => applyRotate(-90)} disabled={locked}>↺ 左转 90°</button>
                <button type="button" className="btn sm outline rot90" onClick={() => applyRotate(90)} disabled={locked}>↻ 右转 90°</button>
              </div>
            </div>
            <div className="s-insp-sec">
              <button type="button" className="btn sm dark block" onClick={applyDuplicate} disabled={locked || selectedBundle.groups.length !== 1 || !selectedBundle.replaceable}><Copy size={14} /> 复制一个同款部件</button>
              <div className="hint mt4">先选中一个单独的“可换样式部件”（比如一扇车窗），就能复制它做一对。</div>
            </div>
            <button type="button" className="btn ghost sm block" onClick={() => setSelectedKey(null)}>取消选中，看看整体</button>
          </div>
        ) : (
          <div className="s-insp-body">
            <div className="s-insp-empty">
              <div className="sie-ic"><Layers size={24} /></div>
              <b>{selectedBundle ? '先选一个部件吧' : '现在看的是整体作品'}</b>
              <p>点左边清单里任意一个部件，或直接点作品上的部件，就可以换样式、改颜色、调大小。</p>
              <div className="hstack g6 wrap center">
                {bundles.filter((b) => b.replaceable).slice(0, 5).map((b) => <button type="button" key={b.key} className="chip" onClick={() => { setSelectedKey(b.key); }}>{b.label}</button>)}
              </div>
            </div>
          </div>
        ))}
        {/* 整体变换 */}
        {inspectorTab === 'whole' && (
          <div className="s-insp-body">
            <div className="s-insp-sec">
              <div className="s-insp-label"><Maximize2 size={14} /> 整体缩放 <em>×{(wholeXf.s || 1).toFixed(2)}</em></div>
              <input type="range" className="s-range" min="0.6" max="1.5" step="0.01" value={wholeXf.s || 1} onChange={(e) => applyWholeScale(Number(e.target.value))} disabled={locked} />
              <div className="s-range-ends"><span>小 0.6×</span><span>原大 1.0×</span><span>大 1.5×</span></div>
            </div>
            <div className="s-insp-sec">
              <div className="s-insp-label"><RotateCcw size={14} /> 水平旋转 <em>{Math.round(wholeXf.ry || 0)}°</em></div>
              <input type="range" className="s-range" min="0" max="360" step="5" value={wholeXf.ry || 0} onChange={(e) => applyWholeRotate(Number(e.target.value))} disabled={locked} />
              <div className="s-range-ends"><span>0°</span><span>180°</span><span>360°</span></div>
              <div className="s-whole-rot-btns">
                <button type="button" className="btn sm outline rot90" onClick={() => applyWholeRotate(((Math.round((wholeXf.ry || 0) / 90) * 90 + 270) % 360))} disabled={locked}>↺ 左转 90°</button>
                <button type="button" className="btn sm outline rot90" onClick={() => applyWholeRotate(((Math.round((wholeXf.ry || 0) / 90) * 90 + 90) % 360))} disabled={locked}>↻ 右转 90°</button>
              </div>
            </div>
            <div className="s-insp-sec">
              <button type="button" className="btn dark block" onClick={applyAlign} disabled={locked}><Target size={15} /> 一键摆正（落地 + 居中）</button>
              <div className="hint mt4">如果拖歪了、飘起来了，点它就能稳稳落回底座中央。</div>
            </div>
            <div className="s-insp-sec">
              <div className="s-insp-label"><Palette size={14} /> 整体换一套配色</div>
              <div className="s-theme-grid">
                {[['candy', '糖果'], ['ocean', '海洋'], ['forest', '森林'], ['sunset', '落日'], ['ink', '水墨']].map(([k, name]) => (
                  <button type="button" key={k} className="s-theme-btn" onClick={() => applyTheme(k, name)} disabled={locked}>
                    <span className={`sth-dots sth-${k}`} />{name}
                  </button>
                ))}
              </div>
            </div>
            <div className="s-insp-sec">
              <button type="button" className="btn sm outline block" onClick={onRegen} disabled={locked}><Pencil size={14} /> 换个描述，重新造一个</button>
              <button type="button" className="btn sm ghost block mt8" onClick={applyResetSpec} disabled={locked || !histInfo.u}><RotateCcw size={14} /> 回到刚生成的样子</button>
            </div>
            <div className="s-insp-tip"><ShieldCheck size={13} /> 所有修改都会记录成学习过程：改了几次、换了什么样式，都会帮助老师按量规点评。</div>
          </div>
        )}
      </aside>
    </div>
  );
}

// =============================================================
// 步骤 4：交与说
// =============================================================
function StepSubmit(props) {
  const {
    spec, title, setTitle, prompt, explanation, setExplanation, explainMode, setExplainMode,
    whatChanged, setWhatChanged, because, setBecause, looksMore, setLooksMore, taskCard, phase, locked, workStatus, reviewReason,
    teacherComment, teacherScores, submittedInfo, galleryLevel, modCount, didReplace, didColor, histInfo, busy, onSubmit, onBack, onEditAgain, onRefresh, online,
    selectedGroups, onSelectGroup,
  } = props;
  const refs = useRef({});
  const [expBusy, setExpBusy] = useState('');
  const doExport = async (fmt) => {
    setExpBusy(fmt);
    try { const r = await exportSpec(fmt, spec, title || spec.title || '我的作品'); toast(`已导出 ${r.filename}（${Math.max(1, Math.round(r.size / 1024))} KB）`, { type: 'success' }); }
    catch (e) { toast(e.message || '导出失败', { type: 'error' }); } finally { setExpBusy(''); }
  };
  const syncExplanation = (w, b, l) => {
    const parts = [];
    if (w.trim()) parts.push(`我改了${w.trim().replace(/^我(改|换)了?/, '')}`);
    if (b.trim()) parts.push(`因为${b.trim().replace(/^因为/, '')}`);
    if (l.trim()) parts.push(`这样看起来更${l.trim().replace(/^更/, '')}`);
    setExplanation(parts.length ? parts.join('，') + '。' : '');
  };
  const setW = (v) => { setWhatChanged(v); syncExplanation(v, because, looksMore); };
  const setB = (v) => { setBecause(v); syncExplanation(whatChanged, v, looksMore); };
  const setL = (v) => { setLooksMore(v); syncExplanation(whatChanged, because, v); };
  const fillFromExplanation = () => {
    // 尝试从已有说明里拆出三段，方便继续用句式编辑
    const t = explanation || '';
    const m = t.match(/我(?:改|换)了?(.+?)[，,]\s*因为(.+?)(?:[，,]\s*(?:这样)?看起来更(.+?))?[。.]?$/);
    if (m) { setWhatChanged(m[1] || ''); setBecause(m[2] || ''); setLooksMore((m[3] || '').replace(/[。.]$/, '')); toast2(); }
  };
  const toast2 = () => {};
  const text = explanation.trim();
  const expOk = text.length >= 2;
  const hasReason = /(因为|所以|让|为了|这样|看起来|更)/.test(text);
  const hasChange = /(改|换|加|调|去掉|挪|转|复制|变|装)/.test(text);
  const canSubmit = expOk && online && !busy && workStatus !== 'approved';
  const isLockedStatus = ['submitted', 'pending_review', 'approved'].includes(workStatus);
  const wStatusLabel = workStatus === 'approved' ? '老师已通过' : workStatus === 'rejected' ? '老师已退回，修改后可重新提交' : workStatus === 'pending_review' ? '已提交 · 待老师复核' : workStatus === 'submitted' ? '已提交 · 等老师审核' : '';
  const replaceables = spec && taskCard ? null : null;

  return (
    <div className="s-submit">
      {/* 左：作品预览 */}
      <div className="s-sub-preview card">
        <div className="s-sub-stage">
          <ModelStage spec={spec} selectedGroups={selectedGroups} onSelectGroup={onSelectGroup} selectable orbit autoRotate autoRotateSpeed={0.85} fitToken={`submit-${spec.seed}-${spec.parts.length}`} />
        </div>
        <div className="s-sub-preview-info">
          <div className="hstack g6 wrap">
            {workStatus === 'approved' ? <span className="tag mint"><Check size={12} /> 已通过老师审核</span> : workStatus === 'rejected' ? <span className="tag red"><RotateCcw size={12} /> 已退回</span> : isLockedStatus ? <span className="tag blue"><Send size={12} /> {wStatusLabel}</span> : <span className="tag dark">我的作品</span>}
            <span className="tag">{spec.parts.length} 个零件</span>
            {didReplace && <span className="tag violet">换过样式</span>}
            {didColor && <span className="tag coral">改过颜色</span>}
          </div>
          {isLockedStatus ? (
            <div className="s-sub-title-static">{title || spec.title}</div>
          ) : (
            <input className="s-sub-title-input" value={title} onChange={(e) => setTitle(e.target.value.slice(0, 24))} placeholder="给作品起个名字" maxLength={24} />
          )}
          <div className="s-sub-prompt">“{prompt || spec.prompt}”</div>
          {teacherComment && <div className="s-sub-comment"><Sparkles size={13} /> 老师评语：{teacherComment}</div>}
          {teacherScores && (
            <div className="s-sub-scores">
              {[['structure', '结构完整度'], ['iteration', '迭代质量'], ['expression', '表达质量']].map(([k, lb]) => (
                <div key={k}><span>{lb}</span><Stars value={teacherScores[k]} size={15} /></div>
              ))}
            </div>
          )}
          <div className="s-export-row">
            <span>带走我的作品：</span>
            {['glb', 'obj', '3mf', 'stl'].map((f) => <button type="button" key={f} className="btn xs outline" onClick={() => doExport(f)} disabled={!!expBusy}>{expBusy === f ? <Spinner size={12} /> : null} {f.toUpperCase()}</button>)}
          </div>
          {!isLockedStatus && <button type="button" className="btn ghost sm" onClick={onEditAgain} disabled={phase === 3 && locked}><ChevronLeft size={14} /> 返回再改一改作品</button>}
        </div>
      </div>

      {/* 右：设计说明 + 提交 */}
      <div className="s-sub-main card">
        {workStatus === 'approved' && (
          <div className="s-sub-done approved">
            <div className="sdd-ic"><Trophy size={34} /></div>
            <h2>已通过老师审核！</h2>
            <p>{galleryLevel === 'school'
              ? '你的作品已收进自己的私人展厅，还被老师选为「校级精选」，同时出现在班级展厅和校园展厅里，真棒！'
              : galleryLevel === 'class'
                ? '你的作品已收进自己的私人展厅，还被老师选入了班级展厅，真棒！'
                : '你的作品已经收进自己的私人展厅，真棒！被老师选中的优秀作品还会出现在班级展厅里。'}</p>
            {teacherComment && <p>老师的评语：“{teacherComment}”</p>}
            <div className="sdd-actions"><Link to="/" className="btn dark">回到首页</Link><button type="button" className="btn outline" onClick={onRefresh}>刷新看看</button></div>
          </div>
        )}
        {['submitted', 'pending_review'].includes(workStatus) && submittedInfo && (
          <div className="s-sub-done">
            <div className="sdd-ic mint"><Send size={30} /></div>
            <h2>{workStatus === 'pending_review' || submittedInfo.status === 'pending_review' ? '已提交，老师会优先复核' : '已当堂提交！'}</h2>
            <p>{workStatus === 'pending_review' || submittedInfo.status === 'pending_review' ? '作品里有需要老师确认的内容，已经安全送达审核队列，不会公开展示。' : '作品已经进入审核队列。老师通过后会先收进你的私人展厅；如果被老师选为优秀作品，还会出现在班级展厅里。'}</p>
            <div className="sdd-chain">
              <span className="on"><Check size={13} /> 机器预审</span><ChevronRight size={14} /><span className="now">老师终审</span><ChevronRight size={14} /><span>收进我的展厅</span>
            </div>
            {submittedInfo.preReview && (
              <div className="sdd-layers">
                {submittedInfo.preReview.layers.map((l, i) => <span key={i} className={`layer-chip ${l.level}`}>{l.layer} · {l.target}：{l.level === 'pass' ? '通过' : l.level === 'review' ? '待复核' : '未通过'}</span>)}
              </div>
            )}
            {submittedInfo.suggested && (
              <div className="sdd-suggest">
                <div className="sdd-suggest-head"><Sparkles size={15} /> 系统给你的量规建议分（老师确认后才算最终成绩）</div>
                <div className="sdd-dims">
                  {[['structure', '结构完整度'], ['iteration', '迭代质量'], ['expression', '表达质量']].map(([k, lb]) => (
                    <div key={k}><span>{lb}</span><Stars value={submittedInfo.suggested.scores[k]} size={16} /><b>{submittedInfo.suggested.scores[k]} 分</b></div>
                  ))}
                </div>
                <div className="sdd-total">建议总分 <b>{submittedInfo.suggested.total}/9</b> · {submittedInfo.suggested.level}</div>
                <p className="sdd-reason">{submittedInfo.suggested.reasons.iteration}</p>
              </div>
            )}
            <div className="sdd-actions"><button type="button" className="btn outline" onClick={() => { try { onRefresh(); } catch { /* ignore */ } }}><RefreshCw size={15} /> 刷新审核状态</button></div>
            <div className="hint">老师通过或退回后，这个页面会自动更新；如果被退回，你可以修改后重新提交。</div>
          </div>
        )}
        {workStatus === 'rejected' && (
          <div className="s-sub-reject">
            <div className="sdd-ic red"><RotateCcw size={26} /></div>
            <b>老师退回了作品，修改后可以重新提交</b>
            <p>{reviewReason || '根据老师的评语改一改作品或说明，再提交一次。'}</p>
            <button type="button" className="btn dark sm" onClick={onEditAgain}><Pencil size={14} /> 去修改作品</button>
          </div>
        )}

        {!isLockedStatus && (
          <>
            <div className="s-sub-head">
              <div className="s-say-num">4</div>
              <div><h2>写一句设计说明，当堂提交</h2><p>不用写长，写清 <b>改了什么 + 为什么</b> 就够了。这是量规里“表达质量”和“迭代质量”的证据。</p></div>
            </div>
            <div className="s-sub-mode">
              <div className="seg sm">
                <button className={explainMode === 'builder' ? 'on' : ''} onClick={() => setExplainMode('builder')}>用句式填空（推荐）</button>
                <button className={explainMode === 'free' ? 'on' : ''} onClick={() => { if (explanation && !whatChanged && !because && !looksMore) fillFromExplanation(); setExplainMode('free'); }}>自己写</button>
              </div>
              <span className="hint">句式：{taskCard?.sentenceFrame || '我改了 ____，因为 ____，这样看起来更 ____。'}</span>
            </div>
            {explainMode === 'builder' ? (
              <div className="s-frame">
                <div className="s-frame-row"><span className="sfr-word">我改了</span>
                  <input ref={(el) => { refs.current.w = el; }} className="input" value={whatChanged} onChange={(e) => setW(e.target.value)} placeholder="写清楚你改了哪个部件、怎么改的" maxLength={40} />
                </div>
                <div className="s-frame-row"><span className="sfr-word">因为</span>
                  <input className="input" value={because} onChange={(e) => setB(e.target.value)} placeholder="写清楚你为什么这样改" maxLength={40} />
                </div>
                <div className="s-frame-row"><span className="sfr-word">这样看起来更</span>
                  <input className="input" value={looksMore} onChange={(e) => setL(e.target.value)} placeholder="写一个词，形容改完的感觉" maxLength={20} />
                  <span className="sfr-dot">。</span>
                </div>
              </div>
            ) : (
              <textarea className="textarea s-free-explain" rows={4} value={explanation} onChange={(e) => setExplanation(e.target.value.slice(0, 200))} placeholder="我改了……，因为……，这样看起来更……。" maxLength={200} />
            )}
            <div className="s-compose-preview">
              <div className="scp-label"><MessageCircle size={14} /> 你的设计说明</div>
              <p className={text ? '' : 'placeholder'}>{text || '写完后，你的设计说明会显示在这里；老师评语和家长只读链接里也会看到它。'}</p>
              <div className="scp-count">{explanation.length}/200 字</div>
            </div>
            <div className="s-selfcheck">
              <div className="ssch-title"><ShieldCheck size={15} /> 交之前，对照量规自查一下</div>
              <div className="ssch-grid">
                <div className={spec.parts.length >= 6 ? 'ok' : 'warn'}>{spec.parts.length >= 6 ? <Check size={14} /> : <CircleAlert size={14} />}<div><b>结构完整度</b><span>{spec.parts.length} 个零件、{new Set(spec.parts.map((p) => p.group)).size} 组部件{didReplace || modCount > 0 ? '，结构有调整' : '，还没改过结构'}</span></div></div>
                <div className={modCount >= 2 && (didReplace || histInfo.u > 0) ? 'ok' : 'warn'}>{modCount >= 2 ? <Check size={14} /> : <CircleAlert size={14} />}<div><b>迭代质量</b><span>{modCount >= 2 ? `已做 ${modCount} 次修改${didReplace ? '，含换样式等定向修改' : ''}${didColor ? '、改颜色' : ''}` : `目前改了 ${modCount} 次；再做 1 次“换样式/调大小”会更稳`}</span></div></div>
                <div className={expOk && hasChange && hasReason ? 'ok' : 'warn'}>{expOk && hasChange && hasReason ? <Check size={14} /> : <CircleAlert size={14} />}<div><b>表达质量</b><span>{!expOk ? '还没写设计说明' : hasChange && hasReason ? '说清了“改了什么、为什么”' : '再补一句“因为/让”，把理由写出来'}</span></div></div>
              </div>
            </div>
            {!online && <div className="form-err mt12"><WifiOff size={14} /> 现在离线，草稿已存在本机；网络恢复后就可以提交。</div>}
            <div className="s-sub-actions">
              <button type="button" className="btn outline lg" onClick={onEditAgain}><ChevronLeft size={16} /> 返回修改作品</button>
              <button type="button" className="btn primary lg s-submit-btn" onClick={onSubmit} disabled={!canSubmit}>
                {busy ? <Spinner light size={17} /> : <Send size={17} />} {busy ? '正在提交…' : '当堂提交'}
              </button>
            </div>
            <div className="s-sub-note"><ShieldCheck size={13} /> 提交后会经过文字 / 图片 / 模型三层机器预审，再由老师终审；通过后会收进你的私人展厅，优秀作品还会入选班级展厅。{phase === 3 ? '' : '提交后老师审核前不能修改。'}</div>
          </>
        )}
      </div>
    </div>
  );
}
