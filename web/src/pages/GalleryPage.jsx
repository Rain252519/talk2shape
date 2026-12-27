import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, X, Layers, Sparkles, ShieldCheck, Eye, Lock, Star, ChevronRight, RotateCw, Quote, GraduationCap, Clock, Heart, ArrowRight, CircleAlert, Expand, MousePointerClick, Share2, Check, Images,
} from 'lucide-react';
import { Avatar, BrandLockup, BrandMark, Modal, Spinner, Stars } from '../components/ui.jsx';
import { api, fmtDate } from '../lib/api.js';
import ModelStage from '../three/ModelStage.jsx';
import Thumb from '../components/Thumb.jsx';
import { specCacheKey } from '../lib/thumbs.js';
import { groupList } from '../core/specOps.js';
import { isExhibitWork as isExhibit } from '../core/gallery.js';
import '../gallery.css';

const BG_TONES = ['#FBE7DD', '#E7EEFF', '#FFF2CE', '#E1F4EC', '#EFE8FF', '#FDE3EC'];

export default function GalleryPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState('全部');
  const [openWork, setOpenWork] = useState(null);

  useEffect(() => {
    setLoading(true); setErr(null);
    api(`/gallery/${token}`).then((d) => { setData(d.gallery); if (d.gallery.works?.[0] && d.gallery.scope !== 'parent') { /* keep grid */ } })
      .catch((e) => setErr(e.data || { error: e.message })).finally(() => setLoading(false));
  }, [token]);

  if (loading) return <div className="g-page g-center"><Spinner size={26} /><span>正在布展…</span></div>;
  if (err || !data) return <RevokedState error={err?.error || '展厅暂时无法打开'} code={err?.code} />;

  if (data.scope === 'parent') return <ParentGallery g={data} />;

  const themes = ['全部', ...new Set(data.works.map((w) => w.theme))];
  const works = theme === '全部' ? data.works : data.works.filter((w) => w.theme === theme);
  const isSchool = data.scope === 'school';
  const isPersonal = data.scope === 'personal';

  return (
    <div className={`g-page ${isPersonal ? 'personal' : ''}`}>
      <header className="g-nav">
        <Link to="/" className="g-brand"><BrandLockup size={34} /></Link>
        <div className="g-nav-right">
          <span className="g-readonly"><Lock size={13} /> {isPersonal ? '个人展厅 · 只读 · 不可下载' : '只读展厅 · 不可下载'}</span>
          <span className="g-school">{data.school}</span>
        </div>
      </header>

      <section className="g-hero">
        <div className="g-hero-deco d1" /><div className="g-hero-deco d2" />
        <div className="g-hero-inner">
          <div className="g-eyebrow"><span className="g-dot" /> {isPersonal ? '学生个人展厅 · 往期作品' : isSchool ? '校园作品精选' : '班级作品展'} · {data.term || '2026 秋季学期'}</div>
          <h1 className="g-title">{data.title}</h1>
          <p className="g-sub">{data.subtitle}</p>
          <div className="g-meta-line">
            <span><ShieldCheck size={14} /> 全部作品已通过教师终审</span>
            <span><Eye size={14} /> 点击作品，可以转一转、拆开看部件</span>
            {isPersonal
              ? <span><Lock size={14} /> 由同学自己开通与管理 · 可随时关闭</span>
              : <span><Share2 size={14} /> 链接可随时由学校撤回</span>}
          </div>
        </div>
        <div className="g-hero-stats">
          {isPersonal ? (
            <>
              <div><b>{data.works.length}</b><span>件已通过作品</span></div>
              <div><b>{new Set(data.works.map((w) => w.theme)).size}</b><span>个课堂主题</span></div>
              <div><b>{data.works.filter(isExhibit).length}</b><span>件入选班级展</span></div>
            </>
          ) : (
            <>
              <div><b>{data.works.length}</b><span>件入选作品</span></div>
              <div><b>{new Set(data.works.map((w) => w.author)).size}</b><span>位小设计师</span></div>
              <div><b>{new Set(data.works.map((w) => w.theme)).size}</b><span>个课堂主题</span></div>
            </>
          )}
        </div>
      </section>

      <div className="g-toolbar">
        <div className="g-themes">
          {themes.map((t) => <button type="button" key={t} className={`chip ${theme === t ? 'active' : ''}`} onClick={() => setTheme(t)}>{t}{t !== '全部' && <em>{data.works.filter((w) => w.theme === t).length}</em>}</button>)}
        </div>
        <span className="g-count">共 {works.length} 件 · {isPersonal ? '已通过老师审核' : '入选优秀作品'}</span>
      </div>

      {!works.length ? <div className="g-empty">这个主题下暂时没有作品。</div> : (
        <div className="g-grid">
          {works.map((w, i) => {
            const tone = BG_TONES[(w.id + i) % BG_TONES.length];
            return (
              <button type="button" key={w.id} className={`g-card ${w.isFeatured ? 'featured' : ''}`} onClick={() => setOpenWork(w)} style={{ '--tone': tone }}>
                <div className="g-card-stage">
                  <Thumb spec={w.spec} cacheKey={specCacheKey(`g-${w.id}`, w.spec)} size={420} src={w.thumbnail} alt={w.title} />
                  <span className="g-card-view"><Expand size={13} /> 点开看 3D</span>
                  {w.isFeatured && <span className="g-card-star"><Star size={12} fill="currentColor" /> 校级精选</span>}
                  {isPersonal && !w.isFeatured && isExhibit(w) && <span className="g-card-star class"><Check size={12} /> 入选班级展</span>}
                </div>
                <div className="g-card-body">
                  <div className="g-card-title">{w.title}</div>
                  <div className="g-card-author"><Avatar name={w.author} color={w.avatarColor || '#F25A2B'} size={24} /><b>{w.author}</b>{w.className && <span>{w.className}</span>}</div>
                  <div className="g-card-quote">“{w.explanation}”</div>
                  <div className="g-card-foot"><span className="tag">{w.theme}</span><span className="g-card-go">看作品 <ChevronRight size={14} /></span></div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <section className="g-about">
        <div className="g-about-item"><span className="g-about-ic coral"><ShieldCheck size={19} /></span><div><b>{isPersonal ? '只收通过审核的作品' : '只展优秀作品'}</b><p>{isPersonal ? '这里收录的是这位同学所有通过老师终审的作品（含往期课堂）；草稿和被退回的作品不会出现。' : '每一件作品都经过“文字 / 图片 / 模型”三层机器预审与老师终审；班级展厅只收录老师挑选的入选作品，其他已通过作品收在同学自己的私人展厅里。'}</p></div></div>
        <div className="g-about-item"><span className="g-about-ic blue"><Lock size={19} /></span><div><b>只读 · 不可下载</b><p>{isPersonal ? '展厅只供浏览，不提供下载与检索；由同学自己开通和关闭，关闭后链接立即失效。' : '展厅只供浏览，不提供下载与检索；家长链接仅展示本人孩子的作品与评语，可随时由学校撤回。'}</p></div></div>
        <div className="g-about-item"><span className="g-about-ic mint"><Sparkles size={19} /></span><div><b>过程比作品更重要</b><p>每一件作品都来自 40 分钟的当堂创作：说清想法、确认部件、至少两次定向修改，再用一句话讲明“改了什么、为什么”。</p></div></div>
      </section>

      <footer className="g-foot">
        <BrandMark size={30} />
        <div><b>当堂造 · K12 课堂 AI 3D 创作平台</b><span>{data.school} · 说一句，造一个；40 分钟，当堂交付。{isPersonal ? '这是同学自己管理的个人展厅，只读展示。' : '本页面为只读展示，数据保存在学校本地服务器。'}</span></div>
      </footer>

      {openWork && <WorkLightbox work={openWork} onClose={() => setOpenWork(null)} />}
    </div>
  );
}

// ---------------- 作品灯箱 ----------------
function WorkLightbox({ work, onClose }) {
  const [decompose, setDecompose] = useState(false);
  const [selected, setSelected] = useState([]);
  const [rotate, setRotate] = useState(true);
  const groups = work.spec ? [...new Map(work.spec.parts.map((p) => [p.group, p.label])).entries()] : [];
  const selLabel = selected.length ? (groups.find(([g]) => g === selected[0])?.[1] || '部件') : null;
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [onClose]);
  const total = work.teacherScores ? work.teacherScores.structure + work.teacherScores.iteration + work.teacherScores.expression : null;
  return (
    <div className="g-light-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="g-light">
        <button type="button" className="g-light-close" onClick={onClose} aria-label="关闭"><X size={20} /></button>
        <div className="g-light-stage">
          <ModelStage
            spec={work.spec}
            selectedGroups={selected}
            onSelectGroup={(g) => setSelected(g ? [g] : [])}
            selectable
            decompose={decompose}
            autoRotate={rotate && !decompose && !selected.length}
            autoRotateSpeed={1.1}
            fitToken={`light-${work.id}`}
          />
          <div className="g-light-tools">
            <button type="button" className={`tool-chip ${rotate && !decompose ? 'on' : ''}`} onClick={() => setRotate((v) => !v)}><RotateCw size={14} /> 自动旋转</button>
            <button type="button" className={`tool-chip ${decompose ? 'on' : ''}`} onClick={() => { setDecompose((v) => !v); setSelected([]); }}><Layers size={14} /> {decompose ? '合起来' : '拆开看部件'}</button>
          </div>
          <div className="g-light-hint"><MousePointerClick size={13} /> {selLabel ? <>已选中：<b>{selLabel}</b>（点空白处取消）</> : '拖拽旋转 · 点击部件看它叫什么'}</div>
        </div>
        <div className="g-light-info">
          <div className="g-light-tagrow">
            <span className="tag">{work.theme}</span>
            <span className="tag mint"><ShieldCheck size={12} /> 老师已审核</span>
            {work.isFeatured
              ? <span className="tag violet"><Star size={12} /> 校级精选</span>
              : isExhibit(work) && <span className="tag mint"><Check size={12} /> 入选班级展厅</span>}
          </div>
          <h2 className="g-light-title">{work.title}</h2>
          <div className="g-light-author">
            <Avatar name={work.author} color={work.avatarColor || '#F25A2B'} size={36} />
            <div><b>{work.author}</b><span>{work.className} · No.{String(work.seatNo || 0).padStart(2, '0')}</span></div>
          </div>
          <div className="g-light-block">
            <div className="g-light-label"><Quote size={15} /> 小设计师说</div>
            <p className="g-light-quote">“{work.explanation}”</p>
          </div>
          {work.teacherComment && (
            <div className="g-light-block teacher">
              <div className="g-light-label"><GraduationCap size={15} /> 老师评语{total !== null && <span className="g-light-score"><Star size={12} fill="currentColor" /> {total} / 9</span>}</div>
              <p className="g-light-comment">“{work.teacherComment}”</p>
              {work.teacherScores && (
                <div className="g-light-dims">
                  <span>结构 <b>{work.teacherScores.structure}</b></span><span>迭代 <b>{work.teacherScores.iteration}</b></span><span>表达 <b>{work.teacherScores.expression}</b></span>
                </div>
              )}
            </div>
          )}
          <div className="g-light-foot">
            <span><Clock size={13} /> {work.submittedAt ? `${fmtDate(work.submittedAt)} 当堂完成` : '当堂完成'}</span>
            <span><Lock size={13} /> 只读展示 · 不可下载</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------- 家长只读版 ----------------
function ParentGallery({ g }) {
  const [idx, setIdx] = useState(0);
  const [decompose, setDecompose] = useState(false);
  const [selected, setSelected] = useState([]);
  const works = g.works || [];
  const work = works[idx];
  const name = g.student?.name || '';
  const pGroups = useMemo(() => (work?.spec ? groupList(work.spec) : []), [work]);
  const pPicked = selected[0] ? pGroups.find((x) => x.group === selected[0]) || null : null;
  return (
    <div className="g-page parent-page">
      <header className="g-nav">
        <Link to="/" className="g-brand"><BrandLockup size={34} /></Link>
        <div className="g-nav-right"><span className="g-readonly"><Lock size={13} /> 家长只读链接 · 仅本人可见</span></div>
      </header>

      <section className="pg-hero">
        <div className="pg-letter">
          <div className="pg-stamp">已审核</div>
          <div className="pg-to">{name} 家长，您好</div>
          <h1>这是 <em>{name}</em> 在课堂上的 3D 作品。</h1>
          <p>{name} 在《{work?.theme || '当堂造'}》这节课上，用一句话描述想法，亲手确认部件、做了修改，并写下了自己的设计说明。{works.length > 1 ? `本学期一共完成了 ${works.length} 件作品，` : '这件作品'}已经通过任课老师审核。</p>
          <div className="pg-hero-tags">
            <span><ShieldCheck size={14} /> 老师已审核</span>
            <span><Lock size={14} /> 只读 · 不可下载</span>
            <span><Eye size={14} /> 仅通过此链接可见</span>
          </div>
        </div>
        <div className="pg-sun"><Heart size={26} /></div>
      </section>

      {!works.length ? (
        <div className="g-empty">老师还没有发布 {name} 的作品，审核通过后会出现在这里。</div>
      ) : (
        <>
          {works.length > 1 && (
            <div className="pg-tabs">
              {works.map((w, i) => <button type="button" key={w.id} className={`chip ${i === idx ? 'active' : ''}`} onClick={() => { setIdx(i); setDecompose(false); setSelected([]); }}>作品 {i + 1} · {w.title}</button>)}
            </div>
          )}
          <section className="pg-show">
            <div className="pg-stage">
              <ModelStage
                spec={work.spec}
                selectedGroups={selected}
                onSelectGroup={(s) => setSelected(s ? [s] : [])}
                selectable
                decompose={decompose}
                autoRotate={!decompose && !selected.length}
                autoRotateSpeed={0.95}
                fitToken={`parent-${work.id}`}
              />
              <div className="pg-stage-tools">
                <button type="button" className={`tool-chip ${decompose ? 'on' : ''}`} onClick={() => { setDecompose((v) => !v); setSelected([]); }}><Layers size={14} /> {decompose ? '合起来' : '拆开看看部件'}</button>
                <span className={`tool-hint ${pPicked ? 'picked' : ''}`} aria-live="polite">
                  {pPicked ? <>已点中：<b>{pPicked.label}</b>（{pPicked.replaceable ? '可以换样式' : '基础部件'}，{pPicked.parts.length} 个零件 · 点空白处取消）</> : '可以拖着转一转，点一个部件，看看它叫什么'}
                </span>
              </div>
            </div>
            <div className="pg-story">
              <div className="g-light-tagrow"><span className="tag mint"><ShieldCheck size={12} /> 已通过老师审核</span><span className="tag">{work.theme}</span></div>
              <h2 className="pg-work-title">{work.title}</h2>
              <div className="pg-author"><Avatar name={name} color={work.avatarColor || '#F25A2B'} size={34} /><div><b>{name}</b><span>{work.className} · {work.submittedAt ? `${fmtDate(work.submittedAt)} 当堂完成` : '当堂完成'}</span></div></div>
              <div className="pg-quote">
                <div className="pg-quote-label"><Quote size={15} /> {name} 说</div>
                <p>“{work.explanation}”</p>
              </div>
              {work.teacherComment && (
                <div className="pg-comment">
                  <div className="pg-quote-label"><GraduationCap size={15} /> 老师的评语</div>
                  <p>“{work.teacherComment}”</p>
                  {work.teacherScores && (
                    <div className="pg-scores">
                      {[['structure', '结构完整度'], ['iteration', '迭代质量'], ['expression', '表达质量']].map(([k, lb]) => (
                        <div key={k}><span>{lb}</span><Stars value={work.teacherScores[k]} max={3} size={16} /></div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <div className="pg-privacy"><ShieldCheck size={15} /> 这个页面是只读的：不能下载、不能被搜索；如果不再需要，学校可随时撤回链接，页面将立即失效。</div>
            </div>
          </section>
        </>
      )}

      <footer className="g-foot">
        <BrandMark size={30} />
        <div><b>当堂造 · 给家长的一扇小窗</b><span>{g.school} · 本页面为只读展示，仅展示已通过老师审核的作品与评语。</span></div>
      </footer>
    </div>
  );
}

function RevokedState({ error, code }) {
  const closed = code === 'CLOSED';
  return (
    <div className="g-revoked">
      <div className="gr-card">
        <BrandMark size={46} />
        <div className="gr-icon"><Lock size={26} /></div>
        <h1>{closed ? '这个小展厅已经关闭' : code === 'EXPIRED' ? '这个展厅链接已经过期' : '这个展厅链接已被学校撤回'}</h1>
        <p>{closed ? '这是同学自己开通的私人展厅；关闭后原链接立即失效。如果还想看 TA 的作品，可以请同学重新开通后再分享新的链接。' : code === 'EXPIRED' ? '为保护学生作品与隐私，展厅链接有有效期。如需继续查看，请联系任课老师重新生成。' : '老师或学校可以随时撤回分享链接。撤回后，原链接立即失效，无法再查看任何作品。'}</p>
        <div className="gr-tags"><span><ShieldCheck size={13} /> 只读 · 不可下载</span><span><Lock size={13} /> {closed ? '由同学自己管理' : '可随时撤回'}</span><span><Eye size={13} /> 仅审核通过的作品会展示</span></div>
        <Link to="/" className="btn dark"><ArrowLeft size={15} /> 回到当堂造首页</Link>
      </div>
    </div>
  );
}
