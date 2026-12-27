import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Images, Star, Link as LinkIcon, Copy, QrCode, ExternalLink, Trash2, Eye, ShieldCheck, Check, Clock, Share2, Sparkles, RefreshCw, Users, X, CircleAlert, Layers,
} from 'lucide-react';
import QRCode from 'qrcode';
import { Avatar, Empty, Modal, Spinner, useConfirm, useToast } from '../../components/ui.jsx';
import { api, post, patch, del, fmtTime, fmtDate } from '../../lib/api.js';
import Thumb from '../../components/Thumb.jsx';
import { specCacheKey } from '../../lib/thumbs.js';
import { isExhibitWork as inExhibit } from '../../core/gallery.js';

const SCOPE_META = {
  class: { label: '班级展厅', cls: 'blue', desc: '只展示老师入选班级展厅的优秀作品；其余已通过作品收在学生自己的私人展厅' },
  school: { label: '校级精选', cls: 'violet', desc: '教师标星的校级精选作品，用于开放日、学校大屏展示' },
  parent: { label: '家长只读', cls: 'coral', desc: '只展示这一位学生已通过审核的全部作品与老师评语' },
};

const VIEWS = [
  { key: 'class', label: '班级展厅' },
  { key: 'school', label: '校级精选' },
  { key: 'all', label: '全部已通过' },
];
const rankOf = (w) => (w.isFeatured ? 2 : inExhibit(w) ? 1 : 0);

export default function GalleryManage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [assignments, setAssignments] = useState([]);
  const [asgId, setAsgId] = useState(null);
  const [works, setWorks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('class');
  const [links, setLinks] = useState([]);
  const [classes, setClasses] = useState([]);
  const [qrLink, setQrLink] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const loadLinks = useCallback(async () => {
    try { const d = await api('/share'); setLinks(d.links || []); } catch (e) { toast(e.message, { type: 'error' }); }
  }, [toast]);

  useEffect(() => {
    (async () => {
      try {
        const [a, c] = await Promise.all([api('/assignments'), api('/classes')]);
        setAssignments(a.assignments || []);
        setClasses(c.classes || []);
        const ended = (a.assignments || []).find((x) => x.approved > 0) || (a.assignments || [])[0];
        setAsgId(ended?.id || null);
        await loadLinks();
      } catch (e) { toast(e.message, { type: 'error' }); setLoading(false); }
    })();
  }, [loadLinks, toast]);

  const loadWorks = useCallback(async (id) => {
    if (!id) { setWorks([]); setLoading(false); return; }
    setLoading(true);
    try { const d = await api(`/assignments/${id}/works`); setWorks((d.works || []).filter((w) => w.status === 'approved')); }
    catch (e) { toast(e.message, { type: 'error' }); } finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { loadWorks(asgId); }, [asgId, loadWorks]);

  const applyWork = async (w, body, msg) => {
    setBusyId(w.id);
    try {
      const d = await patch(`/works/${w.id}`, body);
      setWorks((l) => l.map((x) => (x.id === w.id ? { ...x, ...d.work, studentName: x.studentName, seatNo: x.seatNo } : x)));
      toast(msg, { type: 'success', duration: 2400 });
    } catch (e) { toast(e.message, { type: 'error' }); } finally { setBusyId(null); }
  };

  const toggleClass = (w) => {
    if (!inExhibit(w)) return applyWork(w, { galleryLevel: 'class' }, `《${w.title}》已入选班级展厅`);
    return applyWork(
      w, { galleryLevel: null },
      w.isFeatured
        ? `《${w.title}》已移出班级展厅，同时取消校级精选（仍保留在学生私人展厅）`
        : `《${w.title}》已移出班级展厅（仍保留在学生私人展厅）`
    );
  };

  const toggleFeatured = (w) => {
    if (w.isFeatured) return applyWork(w, { galleryLevel: 'class' }, `《${w.title}》已取消校级精选，仍保留在班级展厅`);
    return applyWork(w, { galleryLevel: 'school' }, `《${w.title}》已设为校级精选，同时进入班级展厅`);
  };

  const revoke = async (l) => {
    const ok = await confirm({ title: `撤回「${l.title}」？`, text: '撤回后，这个链接立即失效（扫码或打开都会提示“已被学校撤回”），且不可恢复。已打开过的页面再次刷新也不能查看。', danger: true, okText: '撤回链接' });
    if (!ok) return;
    try { await del(`/share/${l.id}`); toast('链接已撤回', { type: 'info' }); await loadLinks(); } catch (e) { toast(e.message, { type: 'error' }); }
  };

  const counts = useMemo(() => ({
    class: works.filter(inExhibit).length,
    school: works.filter((w) => w.isFeatured).length,
    all: works.length,
  }), [works]);
  const personalOnly = useMemo(() => works.filter((w) => !inExhibit(w)).length, [works]);

  const shown = useMemo(() => {
    if (view === 'school') return works.filter((w) => w.isFeatured);
    if (view === 'class') return works.filter(inExhibit).sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0) || (b.reviewedAt || 0) - (a.reviewedAt || 0));
    return works.slice().sort((a, b) => rankOf(b) - rankOf(a) || (b.reviewedAt || 0) - (a.reviewedAt || 0));
  }, [works, view]);

  const curAsg = assignments.find((a) => a.id === asgId);
  const emptyState = view === 'class'
    ? { title: '班级展厅里还没有作品', text: '班级展厅只收老师挑选的优秀作品。到「全部已通过」里挑一挑，点“入选班级展厅”就会出现在这里；其他已通过的作品都已自动收进学生自己的私人展厅。', action: <button type="button" className="btn primary mt8" onClick={() => setView('all')}><Layers size={16} /> 去「全部已通过」挑选</button> }
    : view === 'school'
      ? { title: '还没有校级精选作品', text: '在作品卡片上点星标或“设为校级精选”，它就会同时进入班级展厅与校园展厅，用于开放日和学校大屏。', action: <button type="button" className="btn primary mt8" onClick={() => setView('all')}><Star size={16} /> 去挑选校级精选</button> }
      : { title: '这节课还没有已通过的作品', text: '先到「作品审核」把学生提交的作品审核通过。通过后会自动收进学生自己的私人展厅，再由你挑选优秀作品入选班级展厅。', action: <Link to={asgId ? `/teacher/review/${asgId}` : '/teacher/review'} className="btn primary mt8"><ShieldCheck size={16} /> 去审核</Link> };

  return (
    <div className="page-fade">
      <div className="page-head">
        <div>
          <div className="eyebrow-line"><span className="pulse-dot" /> 三级展厅 · 班级展只收优秀作品 / 校级精选 / 家长只读</div>
          <h1 className="page-title">班级展只放优秀作品，<span className="title-soft">每个孩子都有自己的小展厅。</span></h1>
          <p className="page-sub">通过终审的作品会自动收进学生自己的私人展厅（可存放往期作品，由学生自行开通与关闭）；这里的「班级展厅」只展示老师挑选的入选作品，标星的作品同时进入「校级精选」。展厅只读、不可下载；家长链接可随时撤回。</p>
        </div>
        <div className="hstack g8">
          <Link to={asgId ? `/teacher/review/${asgId}` : '/teacher/review'} className="btn outline"><ShieldCheck size={16} /> 去审核作品</Link>
        </div>
      </div>

      <div className="gal-layout">
        {/* 左：展厅内容 */}
        <div className="gal-main">
          <div className="card pad gal-head">
            <div className="hstack g10 wrap between">
              <div className="hstack g10 wrap">
                <div className="seg sm">
                  {VIEWS.map((v) => (
                    <button type="button" key={v.key} className={view === v.key ? 'on' : ''} onClick={() => setView(v.key)}>{v.label}<em className="seg-count">{counts[v.key]}</em></button>
                  ))}
                </div>
                <select className="select sm" style={{ width: 270 }} value={asgId || ''} onChange={(e) => setAsgId(Number(e.target.value))}>
                  {assignments.map((a) => <option key={a.id} value={a.id}>{a.className} · {a.title}（{a.status === 'ended' ? '已结束' : a.status === 'active' ? '上课中' : '待开始'} · 通过 {a.approved}）</option>)}
                </select>
              </div>
              <div className="hstack g8">
                <button type="button" className="icon-btn" onClick={() => loadWorks(asgId)} title="刷新" aria-label="刷新"><RefreshCw size={16} /></button>
                {curAsg && curAsg.status !== 'ended' && <span className="tag sun">课堂进行中 · 新通过的作品会先收进学生私人展厅</span>}
              </div>
            </div>
            <div className="hint mt8">共 {works.length} 件已通过：<b>{counts.class}</b> 件入选班级展厅（其中 <b>{counts.school}</b> 件校级精选），其余 <b>{personalOnly}</b> 件仅收在学生自己的私人展厅。点“入选班级展厅”或卡片右上角星标即可调整。</div>
          </div>

          {loading ? <div className="card"><div className="hstack g8 muted" style={{ padding: 36 }}><Spinner /> 正在加载展厅作品…</div></div>
            : !shown.length ? <div className="card"><Empty icon={<Images size={28} />} title={emptyState.title} text={emptyState.text} action={emptyState.action} /></div>
            : (
              <div className="gal-grid">
                {shown.map((w) => {
                  const inC = inExhibit(w);
                  return (
                    <div className={`gal-card card ${w.isFeatured ? 'featured' : ''} ${inC ? '' : 'personal-only'}`} key={w.id}>
                      <div className="gal-thumb">
                        <Thumb spec={w.spec} cacheKey={specCacheKey(`gal-${w.id}`, w.spec)} size={360} src={w.thumbnail} alt={w.title} />
                        {w.isFeatured
                          ? <span className="gal-star-badge"><Star size={12} /> 校级精选</span>
                          : inC
                            ? <span className="gal-badge-class"><Layers size={12} /> 入选班级展厅</span>
                            : <span className="gal-badge-none">仅个人展厅</span>}
                        <button type="button" className={`gal-star-btn ${w.isFeatured ? 'on' : ''}`} title={w.isFeatured ? '取消校级精选（仍保留在班级展厅）' : '设为校级精选'} onClick={() => toggleFeatured(w)} disabled={busyId === w.id}>
                          {busyId === w.id ? <Spinner size={14} light /> : <Star size={17} fill={w.isFeatured ? 'currentColor' : 'none'} />}
                        </button>
                      </div>
                      <div className="gal-info">
                        <div className="gal-title">{w.title}</div>
                        <div className="gal-author"><Avatar name={w.studentName} color={w.spec?.palette?.primary || '#E8501F'} size={22} /><b>{w.studentName}</b><span>No.{String(w.seatNo).padStart(2, '0')}</span></div>
                        <div className="gal-quote">“{w.explanation}”</div>
                        {w.teacherComment && <div className="gal-comment"><Sparkles size={12} /> 老师评语：{w.teacherComment}</div>}
                        <div className="gal-pick-row">
                          <button type="button" className={`gal-act ${inC ? 'on' : ''}`} onClick={() => toggleClass(w)} disabled={busyId === w.id} title={inC ? (w.isFeatured ? '移出班级展厅（同时取消校级精选，仍保留在学生私人展厅）' : '移出班级展厅（仍保留在学生私人展厅）') : '入选班级展厅'}>
                            {inC ? <Check size={12} /> : <Layers size={12} />} {inC ? '已在班级展厅' : '入选班级展厅'}
                          </button>
                          <button type="button" className={`gal-act star ${w.isFeatured ? 'on' : ''}`} onClick={() => toggleFeatured(w)} disabled={busyId === w.id} title={w.isFeatured ? '取消校级精选（仍保留在班级展厅）' : '设为校级精选'}>
                            <Star size={12} fill={w.isFeatured ? 'currentColor' : 'none'} /> {w.isFeatured ? '已设校级精选' : '设为校级精选'}
                          </button>
                        </div>
                        <div className="gal-foot"><span>{fmtTime(w.reviewedAt, true)} 审核通过</span><span className="tag mint">已审核</span></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
        </div>

        {/* 右：分享链接 */}
        <aside className="gal-side">
          <ShareCreate classes={classes} assignments={assignments} defaultClassId={curAsg?.classId} onCreated={async (l) => { await loadLinks(); toast('分享链接已生成', { type: 'success' }); setQrLink(l); }} />
          <div className="card pad gal-links">
            <div className="sec-head tight"><div><h2 className="sec-title">分享链接 <span className="count-pill">{links.filter((l) => l.active).length} 条有效</span></h2></div><LinkIcon size={17} className="muted" /></div>
            {!links.length && <div className="hint">还没有生成过分享链接。</div>}
            {links.map((l) => {
              const meta = SCOPE_META[l.scope] || SCOPE_META.class;
              const full = `${window.location.origin}${l.url}`;
              return (
                <div className={`link-item ${l.active ? '' : 'inactive'}`} key={l.id}>
                  <div className="link-top">
                    <span className={`tag ${meta.cls}`}>{meta.label}</span>
                    <span className="link-title">{l.title}</span>
                    {l.active ? <span className="tag mint">有效</span> : <span className="tag gray">{l.revoked ? '已撤回' : '已过期'}</span>}
                  </div>
                  <div className="link-meta">
                    {l.scope === 'parent' && <span><Users size={12} /> {l.studentName}</span>}
                    {l.className && <span>{l.className}</span>}
                    <span><Eye size={12} /> {l.views} 次打开</span>
                    <span><Clock size={12} /> {l.expiresAt ? `${fmtDate(l.expiresAt)} 到期` : '长期有效'}</span>
                  </div>
                  <div className="link-url"><code>{full}</code></div>
                  <div className="link-actions">
                    <button type="button" className="btn xs outline" disabled={!l.active} onClick={() => { navigator.clipboard?.writeText(full); toast('链接已复制', { type: 'success', duration: 1500 }); }}><Copy size={13} /> 复制</button>
                    <button type="button" className="btn xs outline" disabled={!l.active} onClick={() => setQrLink(l)}><QrCode size={13} /> 二维码</button>
                    <a className={`btn xs outline ${l.active ? '' : 'disabled'}`} href={l.active ? l.url : undefined} target="_blank" rel="noreferrer"><ExternalLink size={13} /> 打开</a>
                    {l.active && <button type="button" className="btn xs ghost danger-text" onClick={() => revoke(l)}><Trash2 size={13} /> 撤回</button>}
                  </div>
                </div>
              );
            })}
            <div className="gal-note"><ShieldCheck size={14} /><span>家长只读链接：只展示已通过老师审核的作品与评语，<b>不可下载、不可检索、可随时撤回</b>。学生个人展厅由学生自己在学生端开通与关闭，不占用这里的链接列表。</span></div>
          </div>
        </aside>
      </div>

      {qrLink && <QrModal link={qrLink} onClose={() => setQrLink(null)} />}
    </div>
  );
}

function ShareCreate({ classes, assignments, onCreated, defaultClassId }) {
  const toast = useToast();
  const [scope, setScope] = useState('class');
  const [classId, setClassId] = useState(defaultClassId || classes[0]?.id || 1);
  const [asgId, setAsgId] = useState('');
  const [students, setStudents] = useState([]);
  const [studentId, setStudentId] = useState('');
  const [title, setTitle] = useState('');
  const [days, setDays] = useState(90);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (defaultClassId && classes.some((c) => c.id === defaultClassId)) setClassId(defaultClassId); }, [defaultClassId, classes]);
  useEffect(() => { if (classes.length && !classes.some((c) => c.id === classId)) setClassId(classes[0].id); }, [classes, classId]);
  useEffect(() => {
    if (scope !== 'parent') return;
    api(`/classes/${classId}`).then((d) => {
      const list = (d.students || []).filter((s) => s.workCount > 0);
      setStudents(d.students || []);
      setStudentId((prev) => (list.some((s) => String(s.id) === String(prev)) ? prev : (list[0]?.id || d.students?.[0]?.id || '')));
    }).catch(() => {});
  }, [scope, classId]);
  useEffect(() => {
    // 默认选中有已通过作品的作业
    if (scope === 'class') {
      const cand = assignments.filter((a) => a.classId === classId);
      if (cand.length && !cand.some((a) => String(a.id) === String(asgId))) setAsgId(String((cand.find((a) => a.approved > 0) || cand[0]).id));
    }
  }, [scope, classId, assignments, asgId]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = { scope, classId: scope === 'school' ? null : classId, assignmentId: scope === 'class' ? (asgId ? Number(asgId) : null) : null, studentId: scope === 'parent' ? Number(studentId) : null, title: title.trim() || undefined, expiresInDays: days };
      const d = await post('/share', payload);
      setTitle('');
      onCreated(d.link);
    } catch (e2) { toast(e2.message, { type: 'error' }); } finally { setBusy(false); }
  };
  const meta = SCOPE_META[scope];
  return (
    <form className="card pad share-create" onSubmit={submit}>
      <h2 className="sec-title">新建分享链接</h2>
      <p className="hint mb12">为展厅生成一个只读链接或二维码，发到家长群、校园大屏或开放日 PPT 里。</p>
      <div className="scope-picks">
        {Object.entries(SCOPE_META).map(([k, m]) => (
          <button type="button" key={k} className={`scope-pick ${scope === k ? 'on' : ''}`} onClick={() => setScope(k)}>
            <b>{m.label}</b><span>{k === 'class' ? '入选优秀作品' : k === 'school' ? '全校精选' : '一位学生'}</span>
          </button>
        ))}
      </div>
      <div className="hint" style={{ marginTop: 8 }}>{meta.desc}。</div>
      <div className="vstack g10 mt12">
        {scope !== 'school' && (
          <div className="field"><label>班级</label>
            <select className="select sm" value={classId} onChange={(e) => setClassId(Number(e.target.value))}>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}（{c.studentCount} 人）</option>)}</select>
          </div>
        )}
        {scope === 'class' && (
          <div className="field"><label>展示哪节课的入选作品</label>
            <select className="select sm" value={asgId} onChange={(e) => setAsgId(e.target.value)}>
              <option value="">本班全部入选作品</option>
              {assignments.filter((a) => a.classId === classId).map((a) => <option key={a.id} value={a.id}>{a.title}（通过 {a.approved} 件）</option>)}
            </select>
          </div>
        )}
        {scope === 'parent' && (
          <div className="field"><label>选择学生</label>
            <select className="select sm" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              {students.map((s) => <option key={s.id} value={s.id}>{s.name}{s.workCount > 0 ? `（${s.workCount} 件已通过）` : '（暂无已通过作品）'}</option>)}
            </select>
            <div className="hint">只展示这位学生<b>已通过审核</b>的全部作品与老师评语。</div>
          </div>
        )}
        <div className="field"><label>链接标题（可选）</label><input className="input sm" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={scope === 'class' ? '如：五（3）班 · 优秀作品展' : scope === 'school' ? '如：校园开放日 · 3D 作品精选' : '如：给家长的只读链接'} maxLength={40} /></div>
        <div className="field"><label>有效期</label>
          <select className="select sm" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>7 天</option><option value={30}>30 天</option><option value={90}>90 天（一学期）</option><option value={180}>180 天</option><option value={365}>365 天</option>
          </select>
        </div>
      </div>
      {scope === 'parent' && !studentId && <div className="form-err mt10"><CircleAlert size={14} /> 请选择一位学生</div>}
      <button type="submit" className="btn primary block mt14" disabled={busy}>{busy ? <Spinner light size={16} /> : <Share2 size={16} />} 生成只读链接</button>
    </form>
  );
}

function QrModal({ link, onClose }) {
  const [qr, setQr] = useState(null);
  const full = `${window.location.origin}${link.url}`;
  useEffect(() => {
    QRCode.toDataURL(full, { width: 460, margin: 1, color: { dark: '#161614', light: '#FFFFFF' } }).then(setQr).catch(() => {});
  }, [full]);
  return (
    <Modal open onClose={onClose} title="扫码查看展厅" subtitle={link.title} width={430}
      footer={<><button type="button" className="btn outline" onClick={() => { navigator.clipboard?.writeText(full); }}><Copy size={15} /> 复制链接</button><a className="btn primary" href={link.url} target="_blank" rel="noreferrer"><ExternalLink size={15} /> 打开展厅</a></>}>
      <div className="qr-box">
        {qr ? <img src={qr} alt="展厅二维码" width={230} height={230} /> : <div className="qr-loading"><Spinner /></div>}
        <div className="qr-url"><code>{full}</code></div>
        <div className="qr-note"><ShieldCheck size={14} /> 只读浏览 · 不可下载 · 老师可随时撤回</div>
      </div>
    </Modal>
  );
}
