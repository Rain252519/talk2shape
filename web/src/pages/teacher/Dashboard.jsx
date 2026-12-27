import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import {
  Wand2, ArrowRight, Play, Users, ShieldCheck, Sparkles, Target, Clock, Layers, Trophy, Lightbulb, Plus, ChevronRight, BookOpen, Star, Gauge,
} from 'lucide-react';
import { Avatar, Spinner, useToast } from '../../components/ui.jsx';
import { api, post, fmtTime } from '../../lib/api.js';
import { useCountdown } from '../../lib/hooks.js';
import ModelStage from '../../three/ModelStage.jsx';

const PHASE_ICONS = ['BookOpen', 'Layers', 'Sparkles', 'Trophy'];

export default function Dashboard() {
  const { overview, refreshOverview, teacher } = useOutletContext();
  const navigate = useNavigate();
  const toast = useToast();
  const [starting, setStarting] = useState(false);
  const active = overview?.active || null;
  const cd = useCountdown(active);

  const startClass = async () => {
    if (!active) return;
    setStarting(true);
    try {
      if (active.status === 'ready') {
        await post(`/assignments/${active.id}/control`, { action: 'start' });
        toast('课堂已开始，进入「情境导入」', { type: 'success' });
      }
      refreshOverview();
      navigate(`/teacher/board/${active.id}`);
    } catch (e) { toast(e.message, { type: 'error' }); } finally { setStarting(false); }
  };

  const stats = overview?.stats || { classCount: 0, studentCount: 0, pendingReview: 0, approvedWorks: 0, classExhibits: 0, schoolFeatured: 0, taskCardCount: 0 };
  const hour = new Date().getHours();
  const greet = hour < 11 ? '上午好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好';

  return (
    <div className="page-fade">
      <div className="page-head">
        <div>
          <div className="eyebrow-line"><span className="pulse-dot" /> {overview?.term || '2026 秋季学期'} · 第 17 周 · 周三</div>
          <h1 className="page-title">{greet}，{teacher.name}。<span className="title-soft">今天这节课，顺利下课。</span></h1>
          <p className="page-sub">一节课只有 40 分钟。先看课，再备课——把时间花在最需要帮助的那 5 个学生身上。</p>
        </div>
        <div className="hstack g8">
          <Link to="/teacher/cards?new=1" className="btn outline"><Wand2 size={16} /> 一句话出任务卡</Link>
          <Link to="/teacher/classes" className="btn dark"><Users size={16} /> 班级管理</Link>
        </div>
      </div>

      <div className="dash-top">
        {/* 今日课堂 */}
        <div className="today-card">
          <div className="today-deco d1" /><div className="today-deco d2" />
          <div className="today-head">
            <span className={`live-pill ${active?.status === 'active' ? 'on' : ''}`}>
              <i className="pulse-dot" /> {active ? (active.status === 'active' ? '正在上课' : '待开始') : '暂无排课'}
            </span>
            <span className="today-date">今天 · 信息科技</span>
          </div>
          {active ? (
            <>
              <div className="today-title">《{active.title}》</div>
              <div className="today-meta">
                <span><Users size={14} /> {active.className} · {overview?.stats?.studentCount || 0} 人</span>
                <span><Clock size={14} /> 40 分钟</span>
                <span><Layers size={14} /> 任务卡：目标 · 环节 · 量规 · 范作</span>
              </div>
              <div className="today-phases">
                {active.phases.map((p, i) => {
                  const state = active.status === 'active' ? (i < active.phase ? 'done' : i === active.phase ? 'now' : 'todo') : (i === 0 ? 'next' : 'todo');
                  return (
                    <div className={`today-phase ${state}`} key={p.key}>
                      <div className="tp-dot">{i < active.phase ? '✓' : i + 1}</div>
                      <div className="tp-name">{p.short}</div>
                      <div className="tp-min">{p.minutes}′</div>
                    </div>
                  );
                })}
              </div>
              <div className="today-bottom">
                <div className="today-timer">
                  {active.status === 'active' ? (
                    <>
                      <div className={`timer-num ${cd.urgent ? 'urgent' : ''}`}>{cd.text}</div>
                      <div className="timer-label">{active.paused ? '计时已暂停' : `${active.phaseName}剩余`}{active.status === 'active' && active.submitted !== undefined ? ` · 已提交 ${active.submitted}/${active.total}` : ''}</div>
                    </>
                  ) : (
                    <>
                      <div className="timer-ready">准备好了吗？</div>
                      <div className="timer-label">点击开始，计时从「情境导入」起跑，40 分钟后自动进入点评并收卷</div>
                    </>
                  )}
                </div>
                <div className="today-actions">
                  <button type="button" className="btn primary lg" onClick={startClass} disabled={starting}>
                    {starting ? <Spinner light size={16} /> : <Play size={17} />} {active.status === 'active' ? '进入课堂看板' : '开始上课'}
                  </button>
                  <Link to={`/teacher/cards?id=${active.taskCardId}`} className="btn on-dark lg">查看任务卡</Link>
                </div>
              </div>
            </>
          ) : (
            <div className="today-empty">
              <div className="today-title">今天还没有待开始的课</div>
              <p>用一句话生成任务卡，选一个班级就能开课。</p>
              <Link to="/teacher/cards?new=1" className="btn primary lg"><Wand2 size={17} /> 去任务卡工坊</Link>
            </div>
          )}
        </div>

        {/* 四格数据 */}
        <div className="stat-grid">
          <Link to="/teacher/classes" className="stat-card tone-blue">
            <div className="stat-icon"><Users size={20} /></div>
            <div className="stat-num">{stats.classCount}<span>个</span></div>
            <div className="stat-name">班级</div>
            <div className="stat-sub">{stats.studentCount} 位学生 · 五（3）班</div>
          </Link>
          <Link to="/teacher/review" className="stat-card tone-coral">
            <div className="stat-icon"><ShieldCheck size={20} /></div>
            <div className="stat-num">{stats.pendingReview}<span>件</span></div>
            <div className="stat-name">待审核作品</div>
            <div className="stat-sub">{stats.pendingReview ? '通过后收进学生私人展厅' : '当前队列已清空'}</div>
          </Link>
          <Link to="/teacher/gallery" className="stat-card tone-violet">
            <div className="stat-icon"><Trophy size={20} /></div>
            <div className="stat-num">{stats.approvedWorks}<span>件</span></div>
            <div className="stat-name">已通过作品</div>
            <div className="stat-sub">班级展 {stats.classExhibits ?? 0} 件 · 校级精选 {stats.schoolFeatured ?? 0} 件</div>
          </Link>
          <Link to="/teacher/providers" className="stat-card tone-mint">
            <div className="stat-icon"><Gauge size={20} /></div>
            <div className="stat-num">≤30<span>秒</span></div>
            <div className="stat-name">故障切换上限</div>
            <div className="stat-sub">本地引擎为主 · 多模型热备</div>
          </Link>
        </div>
      </div>

      <div className="dash-cols">
        {/* 最近任务卡 */}
        <div className="card pad dash-cards">
          <div className="sec-head">
            <div><h2 className="sec-title">最近的任务卡</h2><p className="sec-sub">一句话生成，改两个字就能用；范作已配好，可直接布置。</p></div>
            <Link to="/teacher/cards" className="link-more">全部任务卡 <ChevronRight size={15} /></Link>
          </div>
          <div className="dash-card-list">
            {(overview?.taskCards || []).slice(0, 3).map((c) => (
              <Link to={`/teacher/cards?id=${c.id}`} key={c.id} className="dcard">
                <div className="dcard-stage">
                  {c.sampleSpec ? <ModelStage spec={c.sampleSpec} orbit={false} autoRotate autoRotateSpeed={0.9} fitToken={`dash-${c.id}`} /> : <div className="dcard-noimg"><Layers size={26} /></div>}
                </div>
                <div className="dcard-info">
                  <div className="hstack g6 wrap"><span className="tag coral">{c.grade || '小学高年级'}</span><span className="tag">{c.subject || '信息科技'}</span><span className="tag">{c.durationMin || 40} 分钟</span></div>
                  <div className="dcard-title">{c.title}</div>
                  <div className="dcard-obj">“{c.rawObjective}”</div>
                  <div className="dcard-foot"><span>更新于 {fmtTime(c.updatedAt, true)}</span><span className="dcard-go">打开 <ArrowRight size={14} /></span></div>
                </div>
              </Link>
            ))}
            {!overview && <div className="hstack g8 muted"><Spinner /> 正在加载…</div>}
          </div>
        </div>

        {/* 快捷开始 + 贴士 */}
        <div className="vstack g16">
          <div className="card pad">
            <h2 className="sec-title">快捷开始</h2>
            <div className="quick-list">
              <Link to="/teacher/cards?new=1" className="quick-item"><span className="qi-icon coral"><Wand2 size={18} /></span><div><b>一句话生成任务卡</b><span>输入“设计一辆会跑的小汽车”，10 秒拿到目标、环节、量规和范作</span></div><ChevronRight size={16} /></Link>
              <Link to="/teacher/classes" className="quick-item"><span className="qi-icon blue"><Users size={18} /></span><div><b>新建班级 / 导入名单</b><span>粘贴名单一键建班，自动生成班级码和 4 位学号密码</span></div><ChevronRight size={16} /></Link>
              <Link to="/teacher/review" className="quick-item"><span className="qi-icon violet"><ShieldCheck size={18} /></span><div><b>审核并把关展厅</b><span>量规建议分 + 一键通过，择优入选班级展，校级精选进校园展</span></div><ChevronRight size={16} /></Link>
              <Link to="/teacher/reports" className="quick-item"><span className="qi-icon mint"><Target size={18} /></span><div><b>查看学情报告</b><span>当堂完成率、定向修改率、三维量规分布与导出</span></div><ChevronRight size={16} /></Link>
            </div>
          </div>
          <div className="tip-card">
            <div className="tip-icon"><Lightbulb size={20} /></div>
            <div>
              <b>课堂节奏小贴士</b>
              <p>15–35′ 的巡导，不必照顾 40 个人：看板上按“卡点”排序，先走向举手求助和“卡在确认描述”的学生，其余交给兜底模板。</p>
              <div className="tip-times"><span>0–5′ 导入</span><span>5–15′ 拆解</span><span>15–35′ 创作</span><span>35–40′ 点评</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
