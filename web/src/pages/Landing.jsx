import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Boxes, Check, Clock, Cpu, Database, Eye, Gauge, GraduationCap, Layers,
  Link as LinkIcon, ListChecks, MessageSquare, Mic, Play, RotateCcw, School, Search, Send, Settings, ShieldCheck, Sparkles, Timer, TriangleAlert, Users, Wand2, X, CloudOff,
} from 'lucide-react';
import { BrandLockup, BrandMark, Modal, Spinner, useToast } from '../components/ui.jsx';
import { useSession } from '../lib/session.jsx';
import { api } from '../lib/api.js';
import '../landing.css';
// 首屏 3D 舞台按需加载：Three.js 不阻塞 Landing 首屏渲染
const ModelStage = lazy(() => import('../three/ModelStage.jsx'));
import { generateSpec } from '../core/build/generator.js';
import { buildRestatement } from '../core/restate.js';

const HERO_PROMPT = '一辆红色的小汽车，圆滚滚的，四个轮子，一个大尾翼，一对圆圆的车灯';
const HERO_SPEC = generateSpec(HERO_PROMPT);
const HERO_RESTATE = buildRestatement(HERO_PROMPT);

const FALLBACK_PORTAL = {
  school: '未来实验小学', term: '2026 秋季学期', slogan: '说一句，造一个；40 分钟，当堂交付。',
  demoMode: true,
  teachers: [
    { id: 1, name: '李老师', role: '信息科技教师', tagline: '五年级信息科技 · 每周 16 节课 + 2 节社团', avatarColor: '#F25A2B' },
    { id: 2, name: '王老师', role: '美术教师', tagline: '五年级美术 · 负责校园展厅策展', avatarColor: '#2F5BE0' },
  ],
  classes: [{ id: 1, name: '五（3）班', grade: '五年级', subject: '信息科技', code: '示例班级', teacherName: '李老师', teacherId: 1, studentCount: 45 }],
  demoStudent: { id: 1, name: '张小明', code: '', classId: 1, className: '五（3）班' },
  liveClass: { classId: 1, className: '五（3）班', code: '示例班级', title: '设计一辆会跑的小汽车', status: 'ready', assignmentId: 2 },
  demoLinks: {
    class: null, school: null, parent: null,
  },
  counts: { classes: 1, students: 46, works: 9, taskCards: 2 },
};

const P0_FEATURES = [
  { code: 'S01', name: '语音 / 文字生成', desc: '说一句就能造，系统先复述再生成', who: '学生端', icon: Mic },
  { code: 'S03', name: '部件级编辑', desc: '四类对象预置部件替换，改得动、改得回', who: '学生端', icon: Boxes },
  { code: 'S04', name: '模型变换', desc: '缩放、旋转、换色、摆正、复制', who: '学生端', icon: Layers },
  { code: 'S12', name: '草稿保存', desc: '30 秒自动保存 + 断网本地暂存', who: '学生端', icon: CloudOff },
  { code: 'S13', name: '课堂模式', desc: '40 分钟倒计时，四个环节自动推进', who: '学生端', icon: Timer },
  { code: 'S14', name: '失败兜底', desc: '生成失败也能用兜底模板交作品', who: '学生端', icon: ShieldCheck },
  { code: 'T01', name: '班级导入', desc: '粘贴名单一键建班，自动发学号密码', who: '教师端', icon: Users },
  { code: 'T02', name: '作业 / 当堂提交', desc: '说、改、写说明、提交，一条线完成', who: '教师端', icon: Send },
  { code: 'T03', name: '进度看板', desc: '谁卡住了、卡在哪一步，一眼看到', who: '教师端', icon: Gauge },
  { code: 'T05', name: '一句话任务卡', desc: '一句话生成目标、环节、量规与范作', who: '教师端', icon: Wand2 },
  { code: 'P01', name: '生成队列', desc: '全班同时生成不崩，排队有序', who: '平台', icon: ListChecks },
  { code: 'P05', name: '三审机制', desc: '文字 / 图片 / 模型机审 + 教师终审', who: '平台', icon: ShieldCheck },
  { code: 'P07', name: '多模型接入', desc: '多接几家模型，故障自动切换', who: '平台', icon: Cpu },
];

const PHASES = [
  { time: '0–5′', name: '情境导入', color: 'coral', teacher: '抛出驱动问题，展示 2–3 张真实图片', student: '观察、和同桌说一句：我想造怎样的它', sys: '大屏展示任务卡；倒计时开始，创作入口锁定', tag: 'T05 · S13' },
  { time: '5–15′', name: '拆解范作', color: 'sun', teacher: '旋转、拆开范作，带学生数部件、说位置', student: '看清范作由哪些部件组成、哪个可以换样式', sys: '范作推送到学生屏，一键进入“部件拆解”视图', tag: 'T05 · S14' },
  { time: '15–35′', name: '一人一机创作', color: 'blue', teacher: '看板按卡点排序，重点帮“说不清、改不动”的学生', student: '说 → 确认 → 生成 → 至少 2 次定向修改', sys: '生成队列控流；兜底模板随时可用；草稿自动保存', tag: 'S01 · S03 · P01 · S12' },
  { time: '35–40′', name: '量规点评', color: 'mint', teacher: '按三维量规抽 3–5 件点评，一键成展', student: '补全说明、当堂提交，给同学提一条具体建议', sys: '采集修改次数与说明文本，生成量规建议分', tag: 'T02 · T04 · P05' },
];

const PAINS = [
  { icon: Clock, num: '01', problem: '40 分钟不够，传统建模要 12–20 步、1–2 课时', answer: '首版 ≤10 分钟，而且生成完还能改部件。', note: '把省下的 10 分钟，还给学生想清楚、改一次、讲明白', metric: '首版 ≤10 分钟' },
  { icon: Wand2, num: '02', problem: '教师备课负担重：45.8% 的老师每天备课批改超 3 小时', answer: '一句话出任务卡与范作，可改、可预演、可复用。', note: '任务卡按 1 课时切分，含目标、步骤、量规、时长', metric: '首次备课 ≤20 分钟' },
  { icon: Boxes, num: '03', problem: '生成结果不能改、不稳定、难审核，学校不敢用', answer: '部件级编辑 + 三级审核 + 每人都有的私人展厅，过程数据自动留痕。', note: '机器预审 + 教师终审；班级展只收老师挑选的优秀作品，未通过作品不进入任何展厅', metric: '部件识别正确率 ≥80%' },
];

const ROLES = [
  { key: 'teacher', title: '教师端', sub: '李老师 · 信息科技', desc: '一句话出任务卡与范作，看板巡导，按量规点评，一键成展', action: '进入教师工作台', icon: GraduationCap, tone: 'coral' },
  { key: 'student', title: '学生端', sub: '张小明 · 五（3）班', desc: '说一句、确认部件、造与改、写一句说明，当堂提交', action: '当学生造一个', icon: Sparkles, tone: 'blue' },
  { key: 'gallery', title: '展厅 / 家长', sub: '只读 · 不可下载 · 可撤回', desc: '班级展只收优秀作品，学生有自己的私人展厅，另有校级精选与家长只读链接', action: '打开班级展厅', icon: Eye, tone: 'violet' },
  { key: 'admin', title: '管理后台', sub: '信息中心 / 校长视角', desc: '模型路由与故障演练、审核日志、合规导出', action: '查看模型服务', icon: Settings, tone: 'mint' },
];

export default function Landing() {
  const nav = useNavigate();
  const toast = useToast();
  const { session, login, logout } = useSession();
  const [params, setParams] = useSearchParams();
  const [portal, setPortal] = useState(FALLBACK_PORTAL);
  const [loginRole, setLoginRole] = useState(null);
  const [teachers, setTeachers] = useState(FALLBACK_PORTAL.teachers);
  const [live, setLive] = useState(FALLBACK_PORTAL.liveClass);
  const [demoStu, setDemoStu] = useState(FALLBACK_PORTAL.demoStudent);
  const [links, setLinks] = useState(FALLBACK_PORTAL.demoLinks);
  const [counts, setCounts] = useState(FALLBACK_PORTAL.counts);

  useEffect(() => {
    api('/portal').then((d) => {
      setPortal(d);
      if (d.teachers?.length) setTeachers(d.teachers);
      if (d.liveClass) setLive(d.liveClass);
      if (d.demoStudent) setDemoStu(d.demoStudent);
      if (d.demoLinks) setLinks(d.demoLinks);
      if (d.counts) setCounts(d.counts);
    }).catch(() => {});
  }, []);

  // 从其他页面跳转过来要求登录
  useEffect(() => {
    const l = params.get('login');
    if (l && ['teacher', 'student'].includes(l)) {
      setLoginRole(l);
      const next = params.get('next');
      if (next) sessionStorage.setItem('dtz_after_login', next);
    }
  }, [params]);

  const openLogin = (role) => {
    if (role === 'teacher' && session?.role === 'teacher') return nav('/teacher');
    if (role === 'student' && session?.role === 'student') return nav('/student');
    setLoginRole(role);
  };
  const closeLogin = () => {
    setLoginRole(null);
    if (params.get('login')) { params.delete('login'); params.delete('next'); setParams(params, { replace: true }); }
  };
  const afterLogin = (path) => {
    const next = sessionStorage.getItem('dtz_after_login');
    sessionStorage.removeItem('dtz_after_login');
    closeLogin();
    nav(next || path);
  };

  return (
    <div className="landing">
      {/* ---------------- 顶部导航 ---------------- */}
      <header className="landing-nav">
        <Link to="/" className="nav-brand"><BrandLockup size={38} /></Link>
        <nav className="nav-links">
          <a href="#idea">为什么是当堂造</a>
          <a href="#flow">40 分钟闭环</a>
          <a href="#features">13 项 P0 功能</a>
          <a href="#roles">四种入口</a>
        </nav>
        <div className="nav-actions">
          {session?.role === 'teacher' && <button className="btn sm dark" onClick={() => nav('/teacher')}>回到教师工作台 <ArrowRight size={14} /></button>}
          {session?.role === 'student' && <button className="btn sm dark" onClick={() => nav('/student')}>回到我的创作台 <ArrowRight size={14} /></button>}
          {!session && (
            <>
              <button className="btn sm ghost" onClick={() => openLogin('student')}>学生入口</button>
              <button className="btn sm dark" onClick={() => openLogin('teacher')}>教师入口 <ArrowRight size={14} /></button>
            </>
          )}
          {session && <button className="btn sm ghost" onClick={() => { logout(); toast('已退出登录', { type: 'info' }); }}>退出</button>}
        </div>
      </header>

      {/* ---------------- Hero ---------------- */}
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> 北京邮电大学 · AI 赋能应用创新实践 · 产品原型 V1.0</div>
          <h1 className="hero-title">
            说一句，造一个；<br />
            <span className="hero-em">40 分钟，当堂交付。</span>
          </h1>
          <p className="hero-lead">
            当堂造是一间开在浏览器里的 K12 3D 创作教室：教师说一句教学目标，就得到任务卡与范作；
            学生口述或涂鸦，做出<strong>能按部件修改</strong>的 3D 作品；每人都有一个自己的小展厅收好往期作品，优秀作品入选班级展与校级精选。
          </p>
          <div className="hero-cta">
            <button className="btn primary lg" onClick={() => openLogin('teacher')}><Play size={17} /> 以教师身份开一节课</button>
            <button className="btn lg outline" onClick={() => openLogin('student')}><Sparkles size={17} /> 以学生身份造一个</button>
          </div>
          <div className="hero-proof">
            <div><b>13</b><span>项 P0 功能<br />跑通一条课堂闭环</span></div>
            <div><b>≤10<span className="unit">分钟</span></b><span>学生首版作品<br />之后还能改部件</span></div>
            <div><b>≤20<span className="unit">分钟</span></b><span>教师首次备课<br />一句话出任务卡</span></div>
            <div><b>≥85<span className="unit">%</span></b><span>当堂完成率<br /><i>示范校试点目标</i></span></div>
          </div>
        </div>

        {/* 右侧主视觉：真实 3D 舞台 + 课堂浮层 */}
        <div className="hero-visual">
          <div className="hv-panel">
            <div className="hv-window">
              <div className="hv-window-top">
                <span className="hv-dots"><i /><i /><i /></span>
                <span className="hv-window-title">当堂造 · 五（3）班 · 创作台</span>
                <span className="hv-window-live"><i className="pulse-dot" /> 实时</span>
              </div>
              <div className="hv-stage">
                <Suspense fallback={<div className="hv-stage-loading"><span className="route-spinner" aria-hidden="true" /><span>正在搭创作台…</span></div>}>
                  <ModelStage spec={HERO_SPEC} autoRotate autoRotateSpeed={1.25} fitToken="hero-v1" />
                </Suspense>
                <span className="hv-stage-tag"><Mic size={12} /> 语音已转成文字</span>
              </div>
              <div className="hv-prompt">“{HERO_PROMPT}”</div>
              <div className="hv-meta">
                <span><Check size={13} /> 复述确认</span>
                <span><Check size={13} /> 19 组部件可改</span>
                <span><Check size={13} /> 草稿已保存</span>
              </div>
            </div>

            <div className="hv-float hv-restate">
              <div className="hv-float-k">系统复述</div>
              <div className="hv-float-v">{HERO_RESTATE.headline}</div>
              <div className="hv-float-chips">{HERO_RESTATE.plan.slice(3, 8).map((p) => <span key={p.label}>{p.text}</span>)}</div>
            </div>

            <div className="hv-float hv-task">
              <div className="hv-float-head"><span className="hv-float-k">任务卡</span><span className="hv-float-pill">40 分钟</span></div>
              <div className="hv-task-title">设计一辆会跑的小汽车</div>
              <ul>
                <li><i>0–5′</i> 抛出问题：怎样一眼认出它？</li>
                <li><i>5–15′</i> 拆解范作：数一数 19 组部件</li>
                <li><i>15–35′</i> 说、确认、造、改至少 2 次</li>
                <li><i>35–40′</i> 量规点评，当堂提交</li>
              </ul>
            </div>

            <div className="hv-float hv-queue">
              <i className="pulse-dot" />
              <div><b>生成队列</b><span>前面还有 2 位 · 预计 8 秒</span></div>
            </div>

            <div className="hv-float hv-saved">
              <ShieldCheck size={15} />
              <div><b>草稿已保存 12:03:45</b><span>弱网自动暂存本机，不丢稿</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- 三种卡点 ---------------- */}
      <section className="section" id="idea">
        <div className="section-head">
          <div>
            <div className="kicker"><b>01</b><span>市场问题与机会</span></div>
            <h2 className="section-title">课堂里最难的三个卡点，<br />正是我们做产品的起点。</h2>
          </div>
          <p className="section-lead">判断标准不是“我们的模型更强”，而是“同样的 40 分钟，能不能让更多学生交出<strong>可评价的作品</strong>”。</p>
        </div>
        <div className="pain-grid">
          {PAINS.map((p) => (
            <div className="pain-card card" key={p.num}>
              <div className="pain-top">
                <span className="pain-num">{p.num}</span>
                <span className="pain-icon"><p.icon size={22} /></span>
              </div>
              <div className="pain-problem"><span className="quote-mark">“</span>{p.problem}</div>
              <div className="pain-arrow"><ArrowRight size={16} /></div>
              <div className="pain-answer">{p.answer}</div>
              <div className="pain-note">{p.note}</div>
              <div className="pain-metric"><span className="tag coral">{p.metric}</span></div>
            </div>
          ))}
        </div>
        <div className="boundary-strip">
          <span className="boundary-label">我们明确不做</span>
          <span>3D 打印</span><i>·</i><span>通用创作工具</span><i>·</i><span>卖硬件</span><i>·</i><span>一期直接向家长或学生收费</span>
          <span className="boundary-why">边界越清楚，课堂这一件事才做得深。</span>
        </div>
      </section>

      {/* ---------------- 40 分钟闭环 ---------------- */}
      <section className="section" id="flow">
        <div className="section-head">
          <div>
            <div className="kicker"><b>02</b><span>一节 40 分钟课的闭环</span></div>
            <h2 className="section-title">学习真正发生的，不是前 2 分钟的生成，<br />而是后面 15 分钟的<em className="mark">修改与试错</em>。</h2>
          </div>
          <div className="flow-legend">
            <span><i className="dot teacher" /> 教师动作</span>
            <span><i className="dot student" /> 学生动作</span>
            <span><i className="dot sys" /> 系统支撑</span>
          </div>
        </div>
        <div className="phase-grid">
          {PHASES.map((ph, i) => (
            <div className={`phase-card tone-${ph.color}`} key={ph.name}>
              <div className="phase-head">
                <span className="phase-time">{ph.time}</span>
                <span className="phase-step">STEP {i + 1}</span>
              </div>
              <div className="phase-name">{ph.name}</div>
              <div className="phase-lane"><i className="dot teacher" /><div><b>教师</b><p>{ph.teacher}</p></div></div>
              <div className="phase-lane"><i className="dot student" /><div><b>学生</b><p>{ph.student}</p></div></div>
              <div className="phase-lane"><i className="dot sys" /><div><b>系统</b><p>{ph.sys}</p></div></div>
              <div className="phase-tag">{ph.tag}</div>
            </div>
          ))}
        </div>
        <div className="loop-line" aria-hidden="true">
          <span>说</span><ArrowRight size={15} /><span>确认</span><ArrowRight size={15} /><span>造与改</span><ArrowRight size={15} /><span>解释</span><ArrowRight size={15} /><span>提交</span><ArrowRight size={15} /><span>审核</span><ArrowRight size={15} /><span>展厅</span>
        </div>
      </section>

      {/* ---------------- 13 项 P0 功能 ---------------- */}
      <section className="section" id="features">
        <div className="section-head">
          <div>
            <div className="kicker"><b>03</b><span>一期功能范围</span></div>
            <h2 className="section-title">13 项 P0 功能，<br />每一项都在这份原型里真的能点。</h2>
          </div>
          <p className="section-lead">“P0”的意思是<strong>没有就上不了课</strong>。从建班、任务卡、生成、修改、兜底到提交、看板、审核，少一环闭环就跑不通。</p>
        </div>
        <div className="feature-grid">
          {P0_FEATURES.filter((f) => f.who !== '平台').map((f) => (
            <div className="feature-card" key={f.code}>
              <div className="feature-top">
                <span className="feature-icon"><f.icon size={19} /></span>
                <span className={`feature-code who-${f.who === '教师端' ? 't' : 's'}`}>{f.code}</span>
              </div>
              <div className="feature-name">{f.name}</div>
              <div className="feature-desc">{f.desc}</div>
              <div className="feature-who">{f.who}</div>
            </div>
          ))}
        </div>
        <div className="feature-grid platform-grid">
          {P0_FEATURES.filter((f) => f.who === '平台').map((f) => (
            <div className="feature-card platform" key={f.code}>
              <div className="feature-top">
                <span className="feature-icon"><f.icon size={19} /></span>
                <span className="feature-code who-p">{f.code}</span>
              </div>
              <div className="feature-name">{f.name}</div>
              <div className="feature-desc">{f.desc}</div>
              <div className="feature-who">{f.who}</div>
            </div>
          ))}
        </div>
        <div className="feature-foot">
          <div className="ff-item"><ShieldCheck size={18} /><div><b>私人展厅 + 三级展厅</b><span>普通作品收进个人小展厅，优秀作品入选班级展，校级精选进校园展，家长链接只读可撤回</span></div></div>
          <div className="ff-item"><Database size={18} /><div><b>合规与私有化</b><span>数据存本机、日志可导出，未成年人场景一票否决项前置解决</span></div></div>
          <div className="ff-item"><Cpu size={18} /><div><b>不绑定一家模型</b><span>本地引擎为主，外部模型可配置，故障自动切换 ≤30 秒</span></div></div>
        </div>
      </section>

      {/* ---------------- 四种入口 ---------------- */}
      <section className="section" id="roles">
        <div className="section-head">
          <div>
            <div className="kicker"><b>04</b><span>现在就体验</span></div>
            <h2 className="section-title">同一套课堂，四种打开方式。</h2>
          </div>
          <p className="section-lead">演示校：{portal.school} · {portal.term} · 五（3）班 {counts.students} 位同学已经就位。所有入口都不需要注册。</p>
        </div>
        <div className="role-grid">
          {ROLES.map((r) => (
            <div className={`role-card tone-${r.tone}`} key={r.key}>
              <div className="role-top">
                <span className="role-icon"><r.icon size={24} /></span>
                <span className="role-sub">{r.sub}</span>
              </div>
              <div className="role-title">{r.title}</div>
              <div className="role-desc">{r.desc}</div>
              {r.key === 'teacher' && (
                <button className="btn dark block" onClick={() => openLogin('teacher')}>{r.action} <ArrowRight size={15} /></button>
              )}
              {r.key === 'student' && (
                <button className="btn primary block" onClick={() => openLogin('student')}>{r.action} <ArrowRight size={15} /></button>
              )}
              {r.key === 'gallery' && (
                <div className="role-links">
                  <Link className="btn white block" to={`/g/${links.class?.token || ''}`}>班级展厅 <ArrowRight size={15} /></Link>
                  <div className="role-split">
                    <Link className="btn outline sm grow" to={`/g/${links.school?.token || ''}`}>校级精选</Link>
                    <Link className="btn outline sm grow" to={`/g/${links.parent?.token || ''}`}>家长链接</Link>
                  </div>
                </div>
              )}
              {r.key === 'admin' && (
                <Link className="btn dark block" to="/admin">{r.action} <ArrowRight size={15} /></Link>
              )}
            </div>
          ))}
        </div>

        <div className="live-strip card">
          <div className="live-left">
            <span className="live-badge"><i className="pulse-dot" /> 演示课堂已就绪</span>
            <div className="live-title">{portal.school} · {live.className} · 《{live.title}》</div>
            <div className="live-sub">
              班级码 <b className="code-chip">{live.code || '服务启动后生成'}</b>
              <span>·</span> 演示学生 <b>{demoStu.name}</b>
              <span>·</span> 共 {counts.students} 位同学、{counts.works} 件已审核作品
            </div>
          </div>
          <div className="live-actions">
            <button className="btn outline sm" onClick={() => { navigator.clipboard?.writeText(live.code || ''); toast('班级码已复制', { type: 'success' }); }}>复制班级码</button>
            <button className="btn primary" onClick={() => openLogin('student')}>学生从这里进 <ArrowRight size={15} /></button>
            <button className="btn dark" onClick={() => openLogin('teacher')}>老师从这里开课 <ArrowRight size={15} /></button>
          </div>
        </div>
      </section>

      <footer className="landing-foot">
        <div className="foot-brand">
          <BrandMark size={34} />
          <div>
            <div className="foot-name">当堂造 <span>· K12 课堂 AI 3D 创作平台</span></div>
            <div className="foot-sub">北京邮电大学 · AI 赋能应用创新实践 · 基于 MRD V1.0 实现的可交互原型</div>
          </div>
        </div>
        <div className="foot-meta">
          <span>说一句，造一个；40 分钟，当堂交付。</span>
          <span>演示数据保存在本机 <code>data/</code> 目录 · 登录码由服务端生成</span>
        </div>
      </footer>

      <LoginModal
        role={loginRole}
        onClose={closeLogin}
        portal={portal}
        teachers={teachers}
        demoStudent={demoStu}
        liveCode={live.code || ''}
        onTeacher={(teacher) => { login({ role: 'teacher', teacher }); afterLogin('/teacher'); }}
        onStudent={(student, klass, classCode) => { login({ role: 'student', student, class: klass, classCode }); afterLogin('/student'); }}
      />
    </div>
  );
}

// ---------------- 登录弹窗 ----------------
function LoginModal({ role, onClose, portal, teachers, demoStudent, liveCode, onTeacher, onStudent }) {
  const [tab, setTab] = useState(role);
  useEffect(() => { setTab(role); }, [role]);
  if (!role) return null;
  return (
    <Modal open={!!role} onClose={onClose} width={520} className="login-modal" title={null} closeOnBackdrop>
      <div className="login-wrap">
        <div className="login-tabs">
          <button className={`login-tab ${tab === 'teacher' ? 'on' : ''}`} onClick={() => setTab('teacher')}><GraduationCap size={17} /> 我是老师</button>
          <button className={`login-tab ${tab === 'student' ? 'on' : ''}`} onClick={() => setTab('student')}><Sparkles size={17} /> 我是学生</button>
        </div>
        {tab === 'teacher' ? (
          <TeacherLogin teachers={teachers} onTeacher={onTeacher} pin="" demoMode={portal.demoMode !== false} onClose={onClose} />
        ) : (
          <StudentLogin demoStudent={demoStudent} defaultCode={liveCode} demoMode={portal.demoMode} onStudent={onStudent} onClose={onClose} />
        )}
      </div>
    </Modal>
  );
}

function TeacherLogin({ teachers, onTeacher, pin, demoMode, onClose }) {
  const [teacherId, setTeacherId] = useState(teachers[0]?.id || 1);
  const [pwd, setPwd] = useState(pin);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const d = await api('/auth/teacher', { method: 'POST', body: { teacherId, pin: pwd, demo: Boolean(demoMode) } });
      onTeacher(d.teacher);
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };
  return (
    <form className="login-form" onSubmit={submit}>
      <div className="login-h">选一位老师，进入工作台</div>
      <div className="teacher-picks">
        {teachers.map((t) => (
          <button type="button" key={t.id} className={`teacher-pick ${teacherId === t.id ? 'on' : ''}`} onClick={() => setTeacherId(t.id)}>
            <span className="tp-avatar" style={{ background: t.avatarColor }}>{t.name.slice(0, 1)}</span>
            <span className="tp-info"><b>{t.name}</b><em>{t.role}</em><small>{t.tagline}</small></span>
            <span className="tp-radio">{teacherId === t.id && <Check size={13} />}</span>
          </button>
        ))}
      </div>
       {demoMode ? <div className="field">
         <label>教师登录码</label>
         <div className="hstack g8">
           <input className="input code-input grow" value={pwd} readOnly placeholder="点击右侧填入演示登录码" />
           <button type="button" className="btn soft" onClick={() => setPwd('演示模式')}>填入演示登录码</button>
         </div>
         <div className="hint">当前为演示模式，登录码仅用于展示，提交时无需校验。</div>
       </div> : <div className="field">
         <label>教师密码</label>
         <input className="input" type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} placeholder="输入本机配置的教师密码" autoFocus />
       </div>}
      {err && <div className="form-err"><TriangleAlert size={14} /> {err}</div>}
      <div className="login-actions">
        <button type="button" className="btn ghost" onClick={onClose}>取消</button>
        <button type="submit" className="btn primary lg grow" disabled={busy}>{busy ? <Spinner light size={16} /> : <GraduationCap size={17} />} 进入教师工作台</button>
      </div>
      {demoMode && <button type="button" className="quick-demo" onClick={submit} disabled={busy}>
        <GraduationCap size={15} /> 演示一键进入：以「{teachers.find((t) => t.id === teacherId)?.name || '老师'}」的身份进入工作台
      </button>}
    </form>
  );
}

function StudentLogin({ demoStudent, defaultCode, demoMode, onStudent, onClose }) {
  const [code, setCode] = useState(defaultCode);
  const [klass, setKlass] = useState(null);
  const [students, setStudents] = useState([]);
  const [stuId, setStuId] = useState(null);
  const [pin, setPin] = useState('');
  const [kw, setKw] = useState('');
  const [busy, setBusy] = useState(false);
  const [lookBusy, setLookBusy] = useState(false);
  const [err, setErr] = useState('');

  const lookup = async (classCode) => {
    setLookBusy(true); setErr('');
    try {
      const d = await api(`/classes/lookup?code=${encodeURIComponent(classCode || code)}`);
      setKlass(d.class); setStudents(d.students);
      setStuId((prev) => prev || d.students[0]?.id || null);
      setErr('');
      return d;
    } catch (e) { setKlass(null); setStudents([]); setErr(e.message); return null; }
    finally { setLookBusy(false); }
  };
  useEffect(() => { lookup(defaultCode); /* eslint-disable-next-line */ }, []);

  const submit = async (e, quick) => {
    if (e) e.preventDefault();
    setErr('');
    const sid = quick ? demoStudent.id : stuId;
    const c = quick ? (defaultCode || demoStudent.classCode) : code;
    const p = quick ? demoStudent.code : pin;
    if (!sid) { setErr('请先在名单里点自己的名字'); return; }
    if (!demoMode && !p) { setErr('请输入学生登录码（可以看老师发的登录卡）'); return; }
    setBusy(true);
    try {
      const d = await api('/auth/student', { method: 'POST', body: { classCode: c, studentId: sid, code: p, demo: Boolean(demoMode) } });
      onStudent(d.student, d.class, String(c).toUpperCase());
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };

  const filtered = students.filter((s) => !kw || s.name.includes(kw.trim()));
  const sel = students.find((s) => s.id === stuId);

  return (
    <form className="login-form" onSubmit={(e) => submit(e, false)}>
      <div className="login-h">输入班级码，找到你的名字</div>
      <div className="hstack g8">
        <div className="field grow">
          <label>班级码</label>
          <input className="input code-input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="输入班级码" maxLength={32} />
        </div>
        <button type="button" className="btn dark" style={{ marginTop: 22 }} onClick={() => lookup(code)} disabled={lookBusy}>{lookBusy ? <Spinner light size={15} /> : <Search size={15} />} 找班级</button>
      </div>
      {klass && (
        <>
          <div className="class-found"><School size={15} /> {klass.name} · {klass.grade} · {students.length} 位同学 <Check size={15} /></div>
          <div className="field">
            <label>点一点你的名字</label>
            <input className="input sm" placeholder="输入姓名快速查找…" value={kw} onChange={(e) => setKw(e.target.value)} />
            <div className="stu-grid">
              {filtered.map((s) => (
                <button type="button" key={s.id} className={`stu-pick ${stuId === s.id ? 'on' : ''}`} onClick={() => { setStuId(s.id); }}>
                  <span className="stu-seat">{String(s.seatNo).padStart(2, '0')}</span>{s.name}
                </button>
              ))}
              {!filtered.length && <div className="hint">没有找到这个名字，检查一下是否输入正确。</div>}
            </div>
          </div>
          {!demoMode && <div className="field">
            <label>学生登录码</label>
            <div className="hstack g8">
              <input className="input code-input grow" value={pin} onChange={(e) => setPin(e.target.value)} placeholder="输入学生登录码" maxLength={64} />
              <button type="button" className="btn soft" onClick={() => { setStuId(demoStudent.id); setPin(demoStudent.code || ''); }}>填入本机演示登录码</button>
            </div>
            {sel && <div className="hint">已选择：{sel.name}（第 {sel.seatNo} 号）。登录码由本机服务端生成，其他同学的登录码见老师发的登录卡。</div>}
          </div>}
          {demoMode && <div className="hint">当前为演示模式，无需输入学生登录码。{sel ? `已选择：${sel.name}` : ''}</div>}
        </>
      )}
      {err && <div className="form-err"><TriangleAlert size={14} /> {err}</div>}
      <div className="login-actions">
        <button type="button" className="btn ghost" onClick={onClose}>取消</button>
        <button type="submit" className="btn primary lg grow" disabled={busy || !klass}>{busy ? <Spinner light size={16} /> : <Sparkles size={17} />} 进入课堂创作台</button>
      </div>
      <button type="button" className="quick-demo" onClick={(e) => submit(e, true)} disabled={busy}>
        <Sparkles size={15} /> 演示一键进入：以「{demoStudent.name}」的身份上这节课
      </button>
    </form>
  );
}
