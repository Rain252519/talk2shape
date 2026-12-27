import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import {
  Plus, Users, Copy, Check, Search, Printer, Trash2, ChevronRight, School, ClipboardPaste, UserPlus, ShieldCheck, Play, BarChart3, GraduationCap, KeyRound, X,
} from 'lucide-react';
import { Avatar, Modal, Spinner, useConfirm, useToast } from '../../components/ui.jsx';
import { api, post, patch, del, fmtTime, fmtDate } from '../../lib/api.js';

const GRADES = ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级', '初一', '初二', '初三'];
const SUBJECTS = ['信息科技', '劳动', '科学', '美术', '数学', '课后服务'];

export default function ClassesPage() {
  const { overview, refreshOverview } = useOutletContext();
  const toast = useToast();
  const confirm = useConfirm();
  const nav = useNavigate();
  const [classes, setClasses] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [kw, setKw] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [addName, setAddName] = useState('');
  const [adding, setAdding] = useState(false);

  const loadClasses = useCallback(async () => {
    try {
      const d = await api('/classes');
      setClasses(d.classes || []);
      setActiveId((prev) => prev || d.classes?.[0]?.id || null);
    } catch (e) { toast(e.message, { type: 'error' }); }
  }, [toast]);

  const loadDetail = useCallback(async (id) => {
    if (!id) { setDetail(null); return; }
    setLoadingDetail(true);
    try { const d = await api(`/classes/${id}`); setDetail(d); } catch (e) { toast(e.message, { type: 'error' }); } finally { setLoadingDetail(false); }
  }, [toast]);

  useEffect(() => { loadClasses(); }, [loadClasses]);
  useEffect(() => { loadDetail(activeId); }, [activeId, loadDetail]);

  const refreshAll = async () => { await loadClasses(); if (activeId) await loadDetail(activeId); refreshOverview(); };

  const copy = (text, label = '已复制') => { navigator.clipboard?.writeText(text); toast(label, { type: 'success', duration: 1600 }); };

  const addStudent = async (e) => {
    e.preventDefault();
    const nm = addName.trim();
    if (!nm) return;
    setAdding(true);
    try {
      const d = await post(`/classes/${activeId}/students`, { name: nm });
      setAddName('');
      toast(`已添加 ${d.added[0].name}（密码 ${d.added[0].code}）`, { type: 'success' });
      await refreshAll();
    } catch (e2) { toast(e2.message, { type: 'error' }); } finally { setAdding(false); }
  };

  const removeStudent = async (s) => {
    const ok = await confirm({ title: `移除 ${s.name}？`, text: '已有提交记录的学生为保留过程材料不能移除；没有提交记录的学生会被移出班级。', danger: true, okText: '移除' });
    if (!ok) return;
    try { await del(`/students/${s.id}`); toast('已移除', { type: 'info' }); await refreshAll(); } catch (e) { toast(e.message, { type: 'error' }); }
  };

  const removeClass = async () => {
    if (!detail) return;
    const ok = await confirm({ title: `删除班级「${detail.class.name}」？`, text: '仅没有任何课堂/作业记录的班级可以删除，删除会同时移除名单。', danger: true, okText: '删除班级' });
    if (!ok) return;
    try { await del(`/classes/${activeId}`); toast('班级已删除', { type: 'info' }); setActiveId(null); setDetail(null); await loadClasses(); refreshOverview(); } catch (e) { toast(e.message, { type: 'error' }); }
  };

  const students = detail?.students || [];
  const filtered = useMemo(() => students.filter((s) => !kw || s.name.includes(kw.trim()) || String(s.seatNo) === kw.trim()), [students, kw]);

  return (
    <div className="page-fade">
      <div className="page-head">
        <div>
          <div className="eyebrow-line"><span className="pulse-dot" /> T01 · 班级导入</div>
          <h1 className="page-title">先建班，再上课。<span className="title-soft">名单一分钟就位。</span></h1>
          <p className="page-sub">粘贴名单即可建班；系统自动生成班级码和 4 位学号密码，可打印成登录卡发给学生。</p>
        </div>
        <button type="button" className="btn primary" onClick={() => setCreateOpen(true)}><Plus size={16} /> 新建班级</button>
      </div>

      <div className="cls-layout">
        {/* 左：班级列表 */}
        <div className="cls-list">
          {classes.map((c) => (
            <button type="button" key={c.id} className={`cls-card ${activeId === c.id ? 'on' : ''}`} onClick={() => setActiveId(c.id)}>
              <div className="cls-card-top">
                <span className="cls-icon"><School size={19} /></span>
                {c.activeAssignment && <span className={`tag ${c.activeAssignment.status === 'active' ? 'coral' : 'sun'}`}>{c.activeAssignment.status === 'active' ? '上课中' : '待开始'}</span>}
              </div>
              <div className="cls-name">{c.name}</div>
              <div className="cls-meta">{c.grade} · {c.subject} · {c.studentCount} 人</div>
              <div className="cls-foot"><span className="mini-code">{c.code}</span><span>{c.worksCount} 件作品</span><ChevronRight size={15} /></div>
            </button>
          ))}
          <button type="button" className="cls-add" onClick={() => setCreateOpen(true)}><Plus size={18} /><span>新建班级</span></button>
        </div>

        {/* 右：班级详情 */}
        <div className="cls-detail card">
          {!detail && !loadingDetail && <div className="empty"><div className="empty-icon"><Users size={26} /></div><div className="empty-title">还没有班级</div><div className="empty-text">新建一个班级，粘贴名单，就能开始备课和上课了。</div><button type="button" className="btn primary mt8" onClick={() => setCreateOpen(true)}><Plus size={16} /> 新建班级</button></div>}
          {loadingDetail && !detail && <div className="hstack g8 muted" style={{ padding: 30 }}><Spinner /> 正在加载班级…</div>}
          {detail && (
            <>
              <div className="cls-detail-head">
                <div>
                  <div className="hstack g8 wrap">
                    <h2>{detail.class.name}</h2>
                    <span className="tag">{detail.class.grade}</span><span className="tag">{detail.class.subject}</span>
                  </div>
                  <div className="cls-code-row">
                    <span className="cls-code-label">班级码</span>
                    <button type="button" className="cls-code" onClick={() => copy(detail.class.code, '班级码已复制')}>{detail.class.code} <Copy size={13} /></button>
                    <span className="hint">学生打开“当堂造”输入班级码 + 姓名 + 4 位学号密码即可进入</span>
                  </div>
                </div>
                <div className="hstack g8 wrap">
                  <button type="button" className="btn outline sm" onClick={() => setPrintOpen(true)}><Printer size={15} /> 打印登录卡</button>
                  <button type="button" className="btn ghost sm" onClick={removeClass}><Trash2 size={15} /> 删除班级</button>
                </div>
              </div>

              <div className="cls-roster-head">
                <div className="hstack g10 wrap">
                  <b className="cls-roster-title">学生名单 <span>{students.length} 人</span></b>
                  <div className="cls-search"><Search size={15} /><input value={kw} onChange={(e) => setKw(e.target.value)} placeholder="搜姓名或学号" /></div>
                </div>
                <div className="hstack g8 wrap">
                  <form className="cls-add-form" onSubmit={addStudent}>
                    <input className="input sm" value={addName} onChange={(e) => setAddName(e.target.value)} placeholder="输入姓名快速添加" maxLength={16} />
                    <button type="submit" className="btn sm dark" disabled={adding || !addName.trim()}>{adding ? <Spinner light size={13} /> : <UserPlus size={14} />} 添加</button>
                  </form>
                  <button type="button" className="btn sm outline" onClick={() => setImportOpen(true)}><ClipboardPaste size={14} /> 粘贴名单批量导入</button>
                </div>
              </div>

              <div className="roster-wrap">
                <table className="roster">
                  <thead><tr><th style={{ width: 62 }}>学号</th><th>姓名</th><th style={{ width: 108 }}>学号密码</th><th style={{ width: 96 }}>已通过作品</th><th style={{ width: 80 }}>操作</th></tr></thead>
                  <tbody>
                    {filtered.map((s) => (
                      <tr key={s.id}>
                        <td><span className="seat-no">{String(s.seatNo).padStart(2, '0')}</span></td>
                        <td><div className="hstack g8"><Avatar name={s.name} color={s.avatarColor} size={28} /><b>{s.name}</b></div></td>
                        <td><button type="button" className="code-pill" onClick={() => copy(s.code, `${s.name} 的密码已复制`)}>{s.code}</button></td>
                        <td>{s.workCount > 0 ? <span className="tag mint">{s.workCount} 件</span> : <span className="muted">—</span>}</td>
                        <td><button type="button" className="icon-btn ghost sm" onClick={() => removeStudent(s)} title="移除学生" aria-label="移除学生"><Trash2 size={15} /></button></td>
                      </tr>
                    ))}
                    {!filtered.length && <tr><td colSpan={5}><div className="roster-empty">没有找到匹配的学生。</div></td></tr>}
                  </tbody>
                </table>
              </div>

              <div className="cls-assign-list">
                <div className="cls-roster-head" style={{ marginTop: 8 }}>
                  <b className="cls-roster-title">这个班的课堂与作业 <span>{detail.assignments.length} 条</span></b>
                </div>
                {!detail.assignments.length && <div className="hint">还没有布置过课堂。去「任务卡工坊」生成一张任务卡，点“布置到班级”即可。</div>}
                {detail.assignments.map((a) => {
                  const live = a.status === 'active';
                  return (
                    <div className="cls-assign" key={a.id}>
                      <div className="hstack g10 grow">
                        <span className={`tag ${live ? 'coral' : a.status === 'ready' ? 'sun' : 'gray'}`}>{live ? `上课中 · ${a.phaseName}` : a.status === 'ready' ? '待开始' : '已结束'}</span>
                        <div><b>{a.title}</b><span className="cls-assign-sub">{a.startedAt ? `${fmtDate(a.startedAt)} ${fmtTime(a.startedAt)}` : `创建于 ${fmtTime(a.createdAt, true)}`}{a.status === 'ended' && a.endedAt ? ` — ${fmtTime(a.endedAt)}` : ''}</span></div>
                      </div>
                      <div className="hstack g6">
                        <button type="button" className="btn sm outline" onClick={() => nav(`/teacher/board/${a.id}`)}><Play size={14} /> {live ? '看板' : a.status === 'ready' ? '去开课' : '回看'}</button>
                        <button type="button" className="btn sm outline" onClick={() => nav(`/teacher/reports/${a.id}`)}><BarChart3 size={14} /> 报告</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {createOpen && <CreateClassModal onClose={() => setCreateOpen(false)} onCreated={async (c) => { setCreateOpen(false); await loadClasses(); setActiveId(c.id); refreshOverview(); toast(`班级「${c.name}」已创建，班级码 ${c.code}`, { type: 'success' }); }} />}
      {importOpen && detail && <ImportStudentsModal klass={detail.class} existing={students.length} onClose={() => setImportOpen(false)} onDone={async (n) => { setImportOpen(false); toast(`成功导入 ${n} 位学生`, { type: 'success' }); await refreshAll(); }} />}
      {printOpen && detail && <PrintCardsModal detail={detail} onClose={() => setPrintOpen(false)} />}
    </div>
  );
}

function CreateClassModal({ onClose, onCreated }) {
  const [name, setName] = useState('');
  const [grade, setGrade] = useState('五年级');
  const [subject, setSubject] = useState('信息科技');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) { setErr('请填写班级名称，例如“五（2）班”'); return; }
    setBusy(true); setErr('');
    try { const d = await post('/classes', { name: name.trim(), grade, subject }); onCreated(d.class); } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title="新建班级" subtitle="创建后会生成一个 6 位班级码，学生凭班级码进入" width={480}
      footer={<><button type="button" className="btn ghost" onClick={onClose}>取消</button><button type="submit" form="create-class-form" className="btn primary lg" disabled={busy}>{busy ? <Spinner light size={16} /> : <Plus size={16} />} 创建班级</button></>}>
      <form id="create-class-form" className="vstack g14" onSubmit={submit}>
        <div className="field"><label>班级名称</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="例如：五（2）班" maxLength={24} autoFocus /></div>
        <div className="grid2">
          <div className="field"><label>年级</label><select className="select" value={grade} onChange={(e) => setGrade(e.target.value)}>{GRADES.map((g) => <option key={g}>{g}</option>)}</select></div>
          <div className="field"><label>学科 / 场景</label><select className="select" value={subject} onChange={(e) => setSubject(e.target.value)}>{SUBJECTS.map((g) => <option key={g}>{g}</option>)}</select></div>
        </div>
        {err && <div className="form-err"><ShieldCheck size={14} /> {err}</div>}
      </form>
    </Modal>
  );
}

function ImportStudentsModal({ klass, existing, onClose, onDone }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const names = text.split(/\r?\n|[、,，;；\t]/).map((s) => s.replace(/^\s*\d+[\s.、)）:：-]*/, '').trim()).filter(Boolean);
  const submit = async () => {
    if (!names.length) { setErr('把学生姓名粘贴进来，每行一个'); return; }
    setBusy(true); setErr('');
    try { const d = await post(`/classes/${klass.id}/students`, { text }); onDone(d.added.length); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title="粘贴名单批量导入" subtitle={`导入到 ${klass.name} · 当前 ${existing} 人`} width={560}
      footer={<><button type="button" className="btn ghost" onClick={onClose}>取消</button><button type="button" className="btn primary lg" onClick={submit} disabled={busy || !names.length}>{busy ? <Spinner light size={16} /> : <ClipboardPaste size={16} />} 导入 {names.length ? `${names.length} 位学生` : '名单'}</button></>}>
      <div className="field">
        <label>每行一个姓名（可以直接从 Excel 复制“序号 + 姓名”两列）</label>
        <textarea className="textarea" rows={9} value={text} onChange={(e) => setText(e.target.value)} placeholder={'1 王小明\n2 李小红\n3 赵小刚\n4 陈小美'} autoFocus />
        <div className="hint">系统会自动去掉行首序号，跳过空行与重复姓名；每位学生获得一个 4 位学号密码。</div>
      </div>
      {names.length > 0 && <div className="import-preview"><b>识别到 {names.length} 个姓名：</b>{names.slice(0, 12).map((n, i) => <span key={i} className="part-chip">{n}</span>)}{names.length > 12 && <span className="part-chip more">+{names.length - 12}</span>}</div>}
      {err && <div className="form-err mt8"><ShieldCheck size={14} /> {err}</div>}
    </Modal>
  );
}

function PrintCardsModal({ detail, onClose }) {
  const [selected, setSelected] = useState(() => new Set(detail.students.map((s) => s.id)));
  const toggle = (id) => setSelected((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const list = detail.students.filter((s) => selected.has(s.id));
  return (
    <Modal open onClose={onClose} title="打印登录卡" subtitle={`${detail.class.name} · 勾选需要打印的学生（${list.length}/${detail.students.length}）`} width={760}
      footer={<><button type="button" className="btn ghost" onClick={onClose}>关闭</button><button type="button" className="btn primary" onClick={() => window.print()}><Printer size={16} /> 打印所选登录卡</button></>}>
      <div className="hstack g8 wrap mb12">
        <button type="button" className="btn xs outline" onClick={() => setSelected(new Set(detail.students.map((s) => s.id)))}>全选</button>
        <button type="button" className="btn xs outline" onClick={() => setSelected(new Set())}>全不选</button>
        <span className="hint">打印时只输出登录卡区域，建议 A4 纵向。</span>
      </div>
      <div className="print-area">
        {list.map((s) => (
          <div className={`login-card ${selected.has(s.id) ? '' : 'muted'}`} key={s.id}>
            <div className="lc-top"><span className="lc-brand">当堂造</span><span className="lc-seat">No.{String(s.seatNo).padStart(2, '0')}</span></div>
            <div className="lc-name">{s.name}</div>
            <div className="lc-row"><span>班级码</span><b>{detail.class.code}</b></div>
            <div className="lc-row"><span>学号密码</span><b>{s.code}</b></div>
            <div className="lc-tip">打开当堂造 → 学生入口 → 输入班级码 → 选自己的名字 → 输入学号密码</div>
          </div>
        ))}
        {!list.length && <div className="hint">没有勾选学生。</div>}
      </div>
      <div className="hstack g8 wrap mt12">
        {detail.students.map((s) => (
          <button type="button" key={s.id} className={`chip ${selected.has(s.id) ? 'active' : ''}`} onClick={() => toggle(s.id)}>{s.name}</button>
        ))}
      </div>
    </Modal>
  );
}
