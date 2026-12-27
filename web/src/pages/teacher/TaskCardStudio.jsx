import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import {
  Wand2, Sparkles, Save, Send, Trash2, ChevronRight, Eye, Layers, RefreshCw, Clock, GraduationCap, Check, Plus,
  BookOpen, Target, Lightbulb, X, Users, Play, Pencil, ArrowRight, ShieldCheck, FileText,
} from 'lucide-react';
import { Modal, Spinner, useConfirm, useToast } from '../../components/ui.jsx';
import { api, post, put, del, fmtTime } from '../../lib/api.js';
import ModelStage from '../../three/ModelStage.jsx';
import { generateSpec } from '../../core/build/generator.js';
import { parseIntent } from '../../core/nlu.js';
import { groupList } from '../../core/specOps.js';

const EXAMPLES = [
  { text: '设计一辆会跑的小汽车', tag: '信息科技 · 五年级', hot: true },
  { text: '设计一座梦想小屋', tag: '劳动 · 五年级' },
  { text: '设计一只你喜欢的动物', tag: '美术 · 四年级' },
  { text: '设计一个班级服务机器人', tag: '信息科技 · 六年级' },
  { text: '做一个三层生日蛋糕', tag: '劳动 · 三年级' },
];
const GRADES = ['小学低年级', '小学高年级', '初中'];
const SUBJECTS = ['信息科技', '劳动', '科学', '美术', '数学'];
const DURATIONS = [40, 45, 30, 60];

const ARCH_BASE = {
  vehicle: '圆润的车身，四个轮子', aircraft: '宽宽的机翼，圆圆的舷窗', water: '圆圆的舷窗，船头有个笑脸',
  animal: '圆滚滚的，大眼睛', robot: '方方的脑袋，胸口有按钮', astronaut: '站在月球上，旁边有小星星',
  building: '尖尖的屋顶，门口有小花园', stationery: '上面有笑脸', food: '带一个笑脸', furniture: '带一点小星星装饰',
  nature: '带一个笑脸', space: '带着星环', misc: '带一个笑脸', abstract: '带一点小星星装饰',
};
const ALT_COLORS = ['红色', '蓝色', '黄色', '粉色', '绿色', '橙色', '紫色'];
const ALT_SUFFIX = ['一顶小帽子', '一对小翅膀', '一点星星装饰', '彩虹配色', '一个黄色的小星星', '一点小斑点'];

const LOADING_TEXTS = ['正在拆解教学目标…', '匹配学段与课标关键词…', '切分 40 分钟课堂环节…', '撰写三维量规与反例…', '生成范作与兜底模板…'];

export default function TaskCardStudio() {
  const { overview, refreshOverview } = useOutletContext();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [sentence, setSentence] = useState('');
  const [grade, setGrade] = useState('小学高年级');
  const [subject, setSubject] = useState('信息科技');
  const [duration, setDuration] = useState(40);
  const [genBusy, setGenBusy] = useState(false);
  const [loadStep, setLoadStep] = useState(0);
  const [card, setCard] = useState(null);        // 当前正在编辑的任务卡数据
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [library, setLibrary] = useState([]);
  const [sampleView, setSampleView] = useState('sample');   // sample | fallback
  const [decompose, setDecompose] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [fitToken, setFitToken] = useState(0);
  const [variantIdx, setVariantIdx] = useState(0);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignCard, setAssignCard] = useState(null);
  const [selectedGroups, setSelectedGroups] = useState([]);
  const inputRef = useRef(null);

  const loadLibrary = useCallback(async () => {
    try { const d = await api('/taskcards'); setLibrary(d.taskCards || []); } catch { /* ignore */ }
  }, []);
  useEffect(() => { loadLibrary(); }, [loadLibrary]);

  // 从 URL 打开已保存的任务卡 / 新建
  useEffect(() => {
    const id = params.get('id');
    if (id) {
      api(`/taskcards/${id}`).then((d) => {
        setCard(d.taskCard); setDirty(false); setSentence(d.taskCard.rawObjective || ''); setSampleView('sample'); setSelectedGroups([]); setFitToken((t) => t + 1);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }).catch((e) => toast(e.message, { type: 'error' }));
    }
    if (params.get('new')) { setTimeout(() => inputRef.current?.focus(), 200); }
  }, [params]);

  // 生成过程的文案轮播
  useEffect(() => {
    if (!genBusy) { setLoadStep(0); return undefined; }
    const t = setInterval(() => setLoadStep((s) => (s + 1) % LOADING_TEXTS.length), 900);
    return () => clearInterval(t);
  }, [genBusy]);

  const patch = (p) => { setCard((c) => (c ? { ...c, ...p } : c)); setDirty(true); };
  const patchGoal = (k, v) => { setCard((c) => ({ ...c, goals: { ...c.goals, [k]: v } })); setDirty(true); };
  const patchStep = (i, k, v) => { setCard((c) => ({ ...c, steps: c.steps.map((s, idx) => (idx === i ? { ...s, [k]: v } : s)) })); setDirty(true); };
  const patchRubric = (ri, li, v) => {
    setCard((c) => ({ ...c, rubric: c.rubric.map((r, idx) => (idx === ri ? { ...r, levels: r.levels.map((l, j) => (j === li ? v : l)) } : r)) }));
    setDirty(true);
  };

  const doGenerate = async (text) => {
    const s = (text ?? sentence).trim();
    if (s.length < 2) { toast('先用一句话说清这节课要做什么，比如“设计一辆会跑的小汽车”', { type: 'warn' }); inputRef.current?.focus(); return; }
    setGenBusy(true);
    try {
      const d = await post('/taskcards/draft', { sentence: s, grade, subject, duration });
      setCard({ ...d.card, durationMin: duration });
      setDirty(true); setSampleView('sample'); setDecompose(false); setSelectedGroups([]); setVariantIdx(0);
      setFitToken((t) => t + 1);
      if (d.moderation?.level === 'review') toast('这句话里有需要留意的词，建议再看看任务卡表述', { type: 'warn' });
      else toast('任务卡已生成，可以直接改字、换范作、布置到班级', { type: 'success' });
      params.delete('new'); setParams(params, { replace: true });
      setTimeout(() => document.getElementById('tc-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    } catch (e) { toast(e.message, { type: 'error' }); } finally { setGenBusy(false); }
  };

  const saveCard = async ({ silent = false } = {}) => {
    if (!card) return null;
    setSaving(true);
    try {
      let saved;
      const payload = { ...card, durationMin: duration };
      if (card.id) saved = await put(`/taskcards/${card.id}`, { data: payload });
      else saved = await post('/taskcards', { data: payload, rawObjective: card.rawObjective, grade, subject, duration, source: card.id ? 'edited' : 'generated' });
      const tc = saved.taskCard;
      setCard(tc); setDirty(false);
      loadLibrary(); refreshOverview();
      if (!silent) toast('任务卡已保存到任务卡库', { type: 'success' });
      return tc;
    } catch (e) { toast(e.message, { type: 'error' }); return null; } finally { setSaving(false); }
  };

  const removeCard = async (id, e) => {
    e?.stopPropagation();
    const ok = await confirm({ title: '删除这张任务卡？', text: '已经布置过课堂的任务卡会被保留，不能删除。删除后不可恢复。', danger: true, okText: '删除' });
    if (!ok) return;
    try { await del(`/taskcards/${id}`); toast('任务卡已删除', { type: 'info' }); if (card?.id === id) { setCard(null); setDirty(false); } loadLibrary(); refreshOverview(); } catch (e2) { toast(e2.message, { type: 'error' }); }
  };

  const changeSample = () => {
    if (!card) return;
    const next = variantIdx + 1;
    setVariantIdx(next);
    const color = ALT_COLORS[next % ALT_COLORS.length];
    const base = ARCH_BASE[card.archetype] || '带一个笑脸';
    const suffix = ALT_SUFFIX[next % ALT_SUFFIX.length];
    const subj = card.sampleSpec?.subject || '作品';
    const prompt = `${color}的${subj}，${base}，${suffix}`;
    const spec = generateSpec(parseIntent(prompt));
    patch({ samplePrompt: prompt, sampleSpec: spec, replaceables: [...new Set(groupList(spec).filter((g) => g.replaceable).map((g) => g.label))].slice(0, 4) });
    setSampleView('sample'); setFitToken((t) => t + 1); setDecompose(false);
    toast(`换了一个范作：${color}的${subj} · ${suffix}`, { type: 'info', duration: 2200 });
  };

  const regenFromPrompt = () => {
    if (!card) return;
    const text = (card.samplePrompt || '').trim();
    if (text.length < 2) { toast('先写一句范作描述', { type: 'warn' }); return; }
    try {
      const spec = generateSpec(parseIntent(text));
      patch({ sampleSpec: spec, replaceables: [...new Set(groupList(spec).filter((g) => g.replaceable).map((g) => g.label))].slice(0, 4) });
      setSampleView('sample'); setFitToken((t) => t + 1);
      toast('已按你的描述重新生成范作', { type: 'success' });
    } catch { toast('范作描述没太看懂，换个说法试试', { type: 'warn' }); }
  };

  const previewSpec = card ? (sampleView === 'fallback' ? card.fallbackSpec : card.sampleSpec) : null;
  const previewGroups = useMemo(() => (previewSpec ? groupList(previewSpec) : []), [previewSpec]);
  const sampleStats = useMemo(() => {
    if (!card?.sampleSpec) return null;
    const gl = groupList(card.sampleSpec);
    return { groups: gl.length, parts: card.sampleSpec.parts.length, replaceable: gl.filter((g) => g.replaceable).length };
  }, [card?.sampleSpec]);

  const onAssignDone = async (assignmentId, startNow) => {
    setAssignOpen(false);
    refreshOverview();
    nav(`/teacher/board/${assignmentId}`);
  };
  const openAssignCurrent = async () => {
    if (!card) return;
    let c = card;
    if (!c.id || dirty) { c = await saveCard({ silent: true }); if (!c) return; }
    setAssignCard(c); setAssignOpen(true);
  };
  const openAssignLibrary = async (libCard) => {
    try {
      const d = await api(`/taskcards/${libCard.id}`);
      setAssignCard(d.taskCard); setAssignOpen(true);
    } catch (e) { toast(e.message, { type: 'error' }); }
  };

  return (
    <div className="page-fade">
      <div className="page-head">
        <div>
          <div className="eyebrow-line"><span className="pulse-dot" /> T05 · 一句话任务卡</div>
          <h1 className="page-title">把教学目标，交给一句话。<span className="title-soft">剩下的，当堂造来写。</span></h1>
          <p className="page-sub">输入的句子越具体，任务卡越贴课。生成后每一处都能改——改两个字就能用，不用从零写教案。</p>
        </div>
      </div>

      {/* 生成输入区 */}
      <div className="tc-compose card">
        <div className="tc-compose-glow" />
        <div className="tc-compose-head">
          <div className="tc-compose-icon"><Wand2 size={22} /></div>
          <div>
            <div className="tc-compose-title">用一句话说清：这节课想让学生做出什么？</div>
            <div className="tc-compose-sub">系统会拆出：一句话目标 · 驱动问题 · 三维目标 · 40 分钟环节 · 三维量规 · 三个反例 · 范作与兜底模板</div>
          </div>
        </div>
        <div className="tc-input-row">
          <input
            ref={inputRef}
            className="tc-input"
            placeholder="例如：设计一辆会跑的小汽车"
            value={sentence}
            maxLength={60}
            onChange={(e) => setSentence(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !genBusy) doGenerate(); }}
          />
          <button type="button" className="btn primary lg tc-gen-btn" onClick={() => doGenerate()} disabled={genBusy}>
            {genBusy ? <><Spinner light size={17} /> {LOADING_TEXTS[loadStep]}</> : <><Sparkles size={18} /> 生成任务卡</>}
          </button>
        </div>
        <div className="tc-opts">
          <label className="tc-opt"><span>学段</span>
            <select className="select sm" value={grade} onChange={(e) => setGrade(e.target.value)}>{GRADES.map((g) => <option key={g}>{g}</option>)}</select>
          </label>
          <label className="tc-opt"><span>学科</span>
            <select className="select sm" value={subject} onChange={(e) => setSubject(e.target.value)}>{SUBJECTS.map((g) => <option key={g}>{g}</option>)}</select>
          </label>
          <label className="tc-opt"><span>课时</span>
            <select className="select sm" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>{DURATIONS.map((g) => <option key={g} value={g}>{g} 分钟</option>)}</select>
          </label>
          <div className="tc-examples">
            <span className="tc-ex-label">试试：</span>
            {EXAMPLES.map((ex) => (
              <button type="button" key={ex.text} className="chip" onClick={() => { setSentence(ex.text); doGenerate(ex.text); }}>
                {ex.hot && <span className="hot-dot" />}{ex.text}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 编辑器 */}
      {card && (
        <div id="tc-editor" className="tc-editor-wrap">
          <div className="tc-paper card">
            {/* 抬头 */}
            <div className="tc-paper-top">
              <div className="tc-paper-brand"><span className="tcb-mark">当堂造</span><span>课堂任务卡 · 教师用</span></div>
              <div className="hstack g8 wrap">
                <span className="tag mint"><Check size={12} /> AI 生成 · 每处可改</span>
                {dirty ? <span className="tag sun">有未保存的修改</span> : <span className="tag">已保存</span>}
                <button type="button" className="btn sm outline" onClick={() => { setCard(null); setDirty(false); params.delete('id'); setParams(params, { replace: true }); }}>收起</button>
              </div>
            </div>

            <div className="tc-title-row">
              <div className="tc-title-field">
                <div className="tc-kicker">任务卡标题</div>
                <input className="tc-title-input" value={card.title} onChange={(e) => patch({ title: e.target.value })} placeholder="给这节课起个名字" />
              </div>
              <div className="tc-meta-box">
                <div className="tc-meta-item"><span>学段</span><select className="select sm" value={card.grade} onChange={(e) => patch({ grade: e.target.value })}>{GRADES.map((g) => <option key={g}>{g}</option>)}</select></div>
                <div className="tc-meta-item"><span>学科</span><select className="select sm" value={card.subject} onChange={(e) => patch({ subject: e.target.value })}>{SUBJECTS.map((g) => <option key={g}>{g}</option>)}</select></div>
                <div className="tc-meta-item"><span>时长</span><select className="select sm" value={duration} onChange={(e) => { const v = Number(e.target.value); setDuration(v); patch({ durationMin: v }); }}>{DURATIONS.map((g) => <option key={g} value={g}>{g} 分钟</option>)}</select></div>
              </div>
            </div>

            <div className="tc-obj-row">
              <div className="tc-obj-card">
                <div className="tc-kicker"><Target size={14} /> 一句话目标</div>
                <textarea className="tc-edit-area" rows={2} value={card.oneLineGoal} onChange={(e) => patch({ oneLineGoal: e.target.value })} />
              </div>
              <div className="tc-obj-card alt">
                <div className="tc-kicker"><Lightbulb size={14} /> 驱动问题（板书 / 开场抛给学生）</div>
                <textarea className="tc-edit-area" rows={2} value={card.drivingQuestion} onChange={(e) => patch({ drivingQuestion: e.target.value })} />
              </div>
            </div>

            {/* 三维目标 */}
            <div className="tc-block">
              <div className="tc-block-head"><span className="tc-block-num">01</span><h3>学习目标 · 三层</h3><span className="tc-block-hint">点击即可修改，改完就是你的版本</span></div>
              <div className="tc-goals">
                {[['knowledge', '知识与理解', '知识'], ['ability', '能力与方法', '能力'], ['literacy', '素养与表达', '素养']].map(([k, name, short], i) => (
                  <div className="tc-goal" key={k}>
                    <div className="tc-goal-badge">{[<BookOpen size={16} />, <Layers size={16} />, <Lightbulb size={16} />][i]}</div>
                    <div className="tc-goal-body">
                      <div className="tc-goal-name">{name} <em>{short}</em></div>
                      <textarea className="tc-goal-text" rows={4} value={card.goals[k]} onChange={(e) => patchGoal(k, e.target.value)} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 40 分钟环节 */}
            <div className="tc-block">
              <div className="tc-block-head"><span className="tc-block-num">02</span><h3>课堂环节 · {duration} 分钟</h3><span className="tc-block-hint">时间按课时自动切分；点数字可微调</span></div>
              <div className="tc-steps">
                {card.steps.map((s, i) => (
                  <div className="tc-step" key={s.key}>
                    <div className="tc-step-top">
                      <span className="tc-step-idx">{i + 1}</span>
                      <input className="tc-step-title" value={s.title} onChange={(e) => patchStep(i, 'title', e.target.value)} />
                      <span className="tc-min"><input type="number" min={1} max={60} value={s.minutes} onChange={(e) => patchStep(i, 'minutes', Math.max(1, Math.min(60, Number(e.target.value) || 1)))} /><em>分钟</em></span>
                    </div>
                    <div className="tc-step-lane"><i className="dot teacher" /><label>教师</label><textarea rows={3} value={s.teacher} onChange={(e) => patchStep(i, 'teacher', e.target.value)} /></div>
                    <div className="tc-step-lane"><i className="dot student" /><label>学生</label><textarea rows={3} value={s.student} onChange={(e) => patchStep(i, 'student', e.target.value)} /></div>
                    <div className="tc-step-lane"><i className="dot sys" /><label>系统</label><textarea rows={2} value={s.system} onChange={(e) => patchStep(i, 'system', e.target.value)} /></div>
                  </div>
                ))}
              </div>
            </div>

            {/* 范作 */}
            <div className="tc-block">
              <div className="tc-block-head"><span className="tc-block-num">03</span><h3>范作 · 可旋转、可拆解</h3><span className="tc-block-hint">课上用它带学生数部件：“整体由部件构成”</span></div>
              <div className="tc-sample-grid">
                <div className="tc-sample-stage card flat">
                  <ModelStage
                    spec={previewSpec}
                    selectedGroups={selectedGroups}
                    onSelectGroup={(g) => setSelectedGroups(g ? [g] : [])}
                    selectable
                    autoRotate={autoRotate && !decompose}
                    autoRotateSpeed={0.9}
                    decompose={decompose}
                    fitToken={`tc-${fitToken}-${sampleView}`}
                    pad={1.0}
                  />
                  <div className="tc-stage-tools">
                    <button type="button" className={`tool-chip ${autoRotate && !decompose ? 'on' : ''}`} onClick={() => setAutoRotate((v) => !v)}><RefreshCw size={14} /> 自动旋转</button>
                    <button type="button" className={`tool-chip ${decompose ? 'on' : ''}`} onClick={() => setDecompose((v) => !v)}><Layers size={14} /> {decompose ? '合起来' : '拆开看部件'}</button>
                    <span className="tool-hint" aria-live="polite">{selectedGroups[0] ? `已选中：${previewGroups.find((g) => g.group === selectedGroups[0])?.label || '部件'}（点空白处取消）` : '点部件可选中，拖拽旋转'}</span>
                  </div>
                </div>
                <div className="tc-sample-side">
                  <div className="seg sm">
                    <button className={sampleView === 'sample' ? 'on' : ''} onClick={() => { setSampleView('sample'); setFitToken((t) => t + 1); }}>范作</button>
                    <button className={sampleView === 'fallback' ? 'on' : ''} onClick={() => { setSampleView('fallback'); setDecompose(false); setFitToken((t) => t + 1); }}>兜底模板</button>
                  </div>
                  {sampleView === 'sample' ? (
                    <>
                      <div className="tc-kicker">范作描述（学生看到的就是这类句子）</div>
                      <textarea className="tc-edit-area" rows={2} value={card.samplePrompt} onChange={(e) => patch({ samplePrompt: e.target.value })} />
                      <div className="hstack g8 wrap">
                        <button type="button" className="btn sm dark" onClick={regenFromPrompt}><RefreshCw size={14} /> 按这句重新生成</button>
                        <button type="button" className="btn sm outline" onClick={changeSample}><Sparkles size={14} /> 换一个范作</button>
                      </div>
                      {sampleStats && (
                        <div className="tc-sample-stats">
                          <div><b>{sampleStats.parts}</b><span>个零件</span></div>
                          <div><b>{sampleStats.groups}</b><span>组部件</span></div>
                          <div><b>{sampleStats.replaceable}</b><span>组可换样式</span></div>
                        </div>
                      )}
                      <div className="tc-sample-parts">{previewGroups.slice(0, 12).map((g) => <span key={g.group} className={`part-chip ${g.replaceable ? 'can' : ''}`}>{g.label}{g.replaceable ? ' ↻' : ''}</span>)}{previewGroups.length > 12 && <span className="part-chip more">+{previewGroups.length - 12}</span>}</div>
                      <div className="hint">带 ↻ 的部件，学生在课堂里可以一键换样式（档位②：预置部件替换）。</div>
                    </>
                  ) : (
                    <>
                      <div className="tc-kicker">兜底模板（S14）</div>
                      <div className="tc-fallback-text">“{card.fallbackPrompt}”</div>
                      <p className="hint">生成失败、说不清、时间不够时，学生一键套用这个最接近的基础款，至少能交出可评价的作品。兜底模板沿用同一套部件结构，套用后仍可换样式与颜色。</p>
                      <div className="tc-sample-stats">
                        <div><b>{card.fallbackSpec?.parts?.length || 0}</b><span>个零件</span></div>
                        <div><b>{groupList(card.fallbackSpec || { parts: [] }).length}</b><span>组部件</span></div>
                        <div><b>{groupList(card.fallbackSpec || { parts: [] }).filter((g) => g.replaceable).length}</b><span>组可换样式</span></div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* 量规 */}
            <div className="tc-block">
              <div className="tc-block-head"><span className="tc-block-num">04</span><h3>评价量规 · 三个维度 × 三级水平</h3><span className="tc-block-hint">系统自动采集证据，课后按量规抽 3–5 件点评</span></div>
              <div className="tc-rubric">
                <div className="tc-rubric-row head">
                  <div className="tc-r-cell dim">维度</div>
                  <div className="tc-r-cell lv1">1 分 · 待提升</div>
                  <div className="tc-r-cell lv2">2 分 · 合格</div>
                  <div className="tc-r-cell lv3">3 分 · 优秀</div>
                  <div className="tc-r-cell ev">自动采集证据</div>
                </div>
                {card.rubric.map((r, ri) => (
                  <div className="tc-rubric-row" key={r.key || ri}>
                    <div className="tc-r-cell dim"><b>{r.name}</b><span>{r.dim}</span></div>
                    {r.levels.map((lv, li) => (
                      <div className={`tc-r-cell lv${li + 1}`} key={li}><textarea rows={3} value={lv} onChange={(e) => patchRubric(ri, li, e.target.value)} /></div>
                    ))}
                    <div className="tc-r-cell ev"><span>{r.evidence}</span></div>
                  </div>
                ))}
              </div>
            </div>

            {/* 学生路径 & 反例 */}
            <div className="tc-two">
              <div className="tc-block">
                <div className="tc-block-head"><span className="tc-block-num">05</span><h3>学生认知路径 · 四步</h3></div>
                <div className="tc-cog">
                  {card.cognitive.map((c) => (
                    <div className="tc-cog-item" key={c.step}><b>{c.step}</b><span>{c.action}</span><em>{c.support}</em></div>
                  ))}
                </div>
                <div className="tc-frame"><span>给说不清的学生一个句式</span><code>{card.sentenceFrame}</code></div>
              </div>
              <div className="tc-block">
                <div className="tc-block-head"><span className="tc-block-num">06</span><h3>三个反例 · 先帮学生把话“说清楚”</h3></div>
                <ul className="tc-anti">
                  {card.antiExamples.map((a, i) => <li key={i}><span className="anti-x"><X size={13} /></span><p>{a}</p></li>)}
                </ul>
                <div className="tc-tips">
                  <div className="tc-kicker"><Lightbulb size={14} /> 提示锦囊 / 关键词</div>
                  <div className="hstack g6 wrap">{card.tips.slice(0, 5).map((t, i) => <span key={i} className="chip static">{t}</span>)}</div>
                  <div className="hstack g6 wrap mt8">{card.keywords.map((k) => <span key={k} className="kw-tag">#{k}</span>)}</div>
                </div>
              </div>
            </div>

            {/* 底部操作 */}
            <div className="tc-paper-foot">
              <div className="tc-foot-note"><ShieldCheck size={15} /> 布置后，学生会看到任务卡、倒计时与“说→确认→造与改→交”的引导</div>
              <div className="hstack g8 wrap">
                {card.id && <button type="button" className="btn ghost sm" onClick={(e) => removeCard(card.id, e)}><Trash2 size={15} /> 删除</button>}
                <button type="button" className="btn outline" onClick={() => saveCard()} disabled={saving}>{saving ? <Spinner size={15} /> : <Save size={16} />} 保存任务卡</button>
                <button type="button" className="btn primary" onClick={openAssignCurrent}><Send size={16} /> 布置到班级</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 任务卡库 */}
      <div className="tc-lib">
        <div className="sec-head">
          <div><h2 className="sec-title">任务卡库</h2><p className="sec-sub">保存过的任务卡都在这里，可复用、可改、可再次布置。</p></div>
          <button type="button" className="btn sm outline" onClick={() => { setCard(null); setSentence(''); setDirty(false); window.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => inputRef.current?.focus(), 300); }}><Plus size={15} /> 新建任务卡</button>
        </div>
        <div className="tc-lib-grid">
          {library.map((c) => (
            <div key={c.id} className={`tc-lib-card card hoverable ${card?.id === c.id ? 'current' : ''}`} onClick={() => { params.set('id', c.id); setParams(params); }}>
              <div className="hstack g6 wrap mb8">
                <span className="tag coral">{c.grade}</span><span className="tag">{c.subject}</span><span className="tag">{c.durationMin} 分钟</span>
                {c.assignments > 0 && <span className="tag mint">已布置 {c.assignments} 次</span>}
              </div>
              <div className="tc-lib-title">{c.title}</div>
              <div className="tc-lib-obj">“{c.rawObjective}”</div>
              <div className="tc-lib-foot">
                <span>更新于 {fmtTime(c.updatedAt, true)}</span>
                <span className="hstack g6">
                  <button type="button" className="btn xs outline" onClick={(e) => { e.stopPropagation(); openAssignLibrary(c); }}><Send size={13} /> 布置</button>
                  <button type="button" className="btn xs ghost" onClick={(e) => removeCard(c.id, e)}><Trash2 size={13} /></button>
                </span>
              </div>
            </div>
          ))}
          {!library.length && <div className="hint">还没有保存过任务卡。上面生成一张，点“保存任务卡”就会出现在这里。</div>}
        </div>
      </div>

      {assignOpen && assignCard && (
        <AssignModal
          card={assignCard}
          classes={overview?.classes || []}
          onClose={() => setAssignOpen(false)}
          onDone={onAssignDone}
        />
      )}
    </div>
  );
}

function AssignModal({ card, classes, onClose, onDone }) {
  const toast = useToast();
  const [classId, setClassId] = useState(classes[0]?.id || 1);
  const [startNow, setStartNow] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const d = await post(`/taskcards/${card.id}/assign`, { classId: Number(classId), startNow });
      toast(startNow ? '课堂已开始，正在进入看板…' : '已布置到班级，可随时开始', { type: 'success' });
      onDone(d.assignment.id, startNow);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const mins = (card.steps || []).map((s) => s.minutes).join(' + ');
  return (
    <Modal open onClose={onClose} title="布置到班级" subtitle={`《${card.title}》 · ${card.grade} · ${card.durationMin || 40} 分钟`} width={520}
      footer={<><button type="button" className="btn ghost" onClick={onClose}>取消</button><button type="button" className="btn primary lg" onClick={submit} disabled={busy || !classes.length}>{busy ? <Spinner light size={16} /> : <Play size={16} />} {startNow ? '保存并开始上课' : '布置到班级'}</button></>}>
      <div className="field">
        <label>选择班级</label>
        <div className="assign-classes">
          {classes.map((c) => (
            <button type="button" key={c.id} className={`assign-class ${classId === c.id ? 'on' : ''}`} onClick={() => setClassId(c.id)}>
              <span className="ac-radio">{classId === c.id && <Check size={13} />}</span>
              <div><b>{c.name}</b><span>{c.grade} · {c.subject} · {c.studentCount} 人 · 班级码 {c.code}</span></div>
            </button>
          ))}
          {!classes.length && <div className="hint">还没有班级，请先到「班级管理」新建。</div>}
        </div>
      </div>
      <div className="field mt16">
        <label>上课方式</label>
        <div className="assign-modes">
          <button type="button" className={`assign-mode ${startNow ? 'on' : ''}`} onClick={() => setStartNow(true)}>
            <b><Play size={15} /> 立即开始课堂</b>
            <span>计时从「情境导入」起跑：{mins || '5 + 10 + 20 + 5'} 分钟，四环节自动推进，学生端立刻解锁。</span>
          </button>
          <button type="button" className={`assign-mode ${!startNow ? 'on' : ''}`} onClick={() => setStartNow(false)}>
            <b><Clock size={15} /> 先布置，稍后开始</b>
            <span>学生端会看到“还没开课”。你可以先预览看板，准备好了再点“开始上课”。</span>
          </button>
        </div>
      </div>
      {err && <div className="form-err mt12"><ShieldCheck size={14} /> {err}</div>}
    </Modal>
  );
}
