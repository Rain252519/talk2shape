import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, Route, Routes, useLocation, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard, Wand2, Users, ShieldCheck, BarChart3, Cpu, Images, LogOut, Bell, Radio, ExternalLink, X, GraduationCap, Menu, ChevronRight,
} from 'lucide-react';
import { Avatar, BrandLockup, useToast } from '../../components/ui.jsx';
import { useSession } from '../../lib/session.jsx';
import { useSSE } from '../../lib/useSSE.js';
import { api } from '../../lib/api.js';
import Dashboard from './Dashboard.jsx';
import TaskCardStudio from './TaskCardStudio.jsx';
import ClassesPage from './ClassesPage.jsx';
import BoardPage from './BoardPage.jsx';
import ReviewPage from './ReviewPage.jsx';
import GalleryManage from './GalleryManage.jsx';
import ReportPage from './ReportPage.jsx';
import ProvidersPage from './ProvidersPage.jsx';
import '../../teacher.css';

const NAV = [
  { to: '/teacher', end: true, label: '课堂总览', icon: LayoutDashboard, group: '教学闭环' },
  { to: '/teacher/cards', label: '任务卡工坊', icon: Wand2, group: '教学闭环' },
  { to: '/teacher/classes', label: '班级管理', icon: Users, group: '教学闭环' },
  { to: '/teacher/review', label: '作品审核', icon: ShieldCheck, group: '教学闭环', badge: 'pending' },
  { to: '/teacher/gallery', label: '数字展厅', icon: Images, group: '运营与治理' },
  { to: '/teacher/reports', label: '学情报告', icon: BarChart3, group: '运营与治理' },
  { to: '/teacher/providers', label: '模型服务', icon: Cpu, group: '运营与治理' },
];

export default function TeacherApp() {
  return (
    <Routes>
      <Route element={<TeacherLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="cards" element={<TaskCardStudio />} />
        <Route path="classes" element={<ClassesPage />} />
        <Route path="board/:id" element={<BoardPage />} />
        <Route path="review" element={<ReviewPage />} />
        <Route path="review/:id" element={<ReviewPage />} />
        <Route path="gallery" element={<GalleryManage />} />
        <Route path="reports" element={<ReportPage />} />
        <Route path="reports/:id" element={<ReportPage />} />
        <Route path="providers" element={<ProvidersPage />} />
      </Route>
    </Routes>
  );
}

function crumbOf(path) {
  if (path === '/teacher' || path === '/teacher/') return '课堂总览';
  if (path.startsWith('/teacher/cards')) return '任务卡工坊';
  if (path.startsWith('/teacher/classes')) return '班级管理';
  if (path.startsWith('/teacher/board')) return '课堂看板';
  if (path.startsWith('/teacher/review')) return '作品审核';
  if (path.startsWith('/teacher/gallery')) return '数字展厅';
  if (path.startsWith('/teacher/reports')) return '学情报告';
  if (path.startsWith('/teacher/providers')) return '模型服务';
  return '教师工作台';
}

function TeacherLayout() {
  const { session, logout } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const path = useLocation().pathname;
  const teacher = session?.teacher || { id: 1, name: '李老师', avatarColor: '#F25A2B', role: '信息科技教师' };
  const [overview, setOverview] = useState(null);
  const [notifs, setNotifs] = useState([]);
  const [unread, setUnread] = useState(0);
  const [panelOpen, setPanelOpen] = useState(false);
  const [sideOpen, setSideOpen] = useState(false);
  const refreshTimer = useRef(null);

  const refreshOverview = useCallback(async () => {
    try { const d = await api('/teacher/overview'); setOverview(d); } catch { /* ignore */ }
  }, []);
  useEffect(() => { refreshOverview(); }, [refreshOverview]);

  const addNotif = useCallback((n) => {
    setNotifs((l) => [{ id: Date.now() + Math.random(), at: Date.now(), ...n }, ...l].slice(0, 14));
    setUnread((u) => u + 1);
  }, []);

  const sse = useSSE([`teacher:${teacher.id}`, 'admin'], (name, data) => {
    if (name === 'help') {
      addNotif({ type: 'help', title: `${data.studentName} 举手求助`, text: data.message || '遇到了困难，需要老师过去看看', studentId: data.studentId, assignmentId: data.assignmentId });
      toast(`${data.studentName} 举手求助：${data.message || '需要老师帮忙'}`, { type: 'warn', title: '学生求助', duration: 5000 });
      refreshOverview();
    } else if (name === 'submit') {
      addNotif({ type: 'submit', title: `${data.studentName} 提交了作品`, text: `《${data.title}》已进入待审核队列`, assignmentId: data.assignmentId });
      refreshOverview();
    } else if (name === 'assignment' || name === 'review' || name === 'board' || name === 'phase') {
      clearTimeout(refreshTimer.current);
      refreshTimer.current = setTimeout(refreshOverview, 800);
    }
  });

  const pending = overview?.stats?.pendingReview || 0;
  const onLogout = () => { logout(); navigate('/'); };
  const closeSide = () => setSideOpen(false);

  return (
    <div className="t-shell">
      <aside className={`t-side ${sideOpen ? 'open' : ''}`}>
        <div className="t-side-head">
          <Link to="/" className="t-brand"><BrandLockup size={38} light sub /></Link>
          <button type="button" className="t-side-close" onClick={closeSide} aria-label="收起菜单"><X size={18} /></button>
        </div>
        <div className="t-school">
          <span className="t-school-dot" />
          <div><b>{overview?.school || '未来实验小学'}</b><span>{overview?.term || '2026 秋季学期'} · 示范校</span></div>
        </div>
        <nav className="t-nav">
          {['教学闭环', '运营与治理'].map((group) => (
            <div className="t-nav-group" key={group}>
              <div className="t-nav-label">{group}</div>
              {NAV.filter((n) => n.group === group).map((n) => (
                <NavLink key={n.to} to={n.to} end={n.end} onClick={closeSide} className={({ isActive }) => `t-nav-item ${isActive ? 'on' : ''}`}>
                  <n.icon size={18} />
                  <span>{n.label}</span>
                  {n.badge === 'pending' && pending > 0 && <em className="t-nav-badge">{pending}</em>}
                  <ChevronRight size={14} className="t-nav-arrow" />
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="t-side-quote">
          <div className="quote-line">“我不需要更强的建模，<br />我需要这节课顺利下课。”</div>
          <div className="quote-by">—— 李老师，五年级信息科技</div>
        </div>
        <div className="t-side-foot">
          <div className="t-teacher">
            <Avatar name={teacher.name} color={teacher.avatarColor || '#F25A2B'} size={40} />
            <div className="t-teacher-info">
              <b>{teacher.name}</b>
              <span>{teacher.role || '信息科技教师'}</span>
            </div>
            <button type="button" className="t-logout" onClick={onLogout} title="退出登录" aria-label="退出登录"><LogOut size={17} /></button>
          </div>
          <Link to="/" className="t-back-portal"><ExternalLink size={13} /> 返回门户页</Link>
        </div>
      </aside>
      {sideOpen && <div className="t-side-mask" onClick={closeSide} />}

      <div className="t-main">
        <header className="t-top">
          <div className="hstack g10">
            <button type="button" className="icon-btn ghost t-menu-btn" onClick={() => setSideOpen(true)} aria-label="打开菜单"><Menu size={19} /></button>
            <div className="t-crumb">
              <GraduationCap size={16} />
              <span>教师工作台</span>
              <i>/</i>
              <b>{crumbOf(path)}</b>
            </div>
          </div>
          <div className="hstack g10">
            <span className={`t-sse ${sse === 'online' ? 'on' : ''}`} title="实时通道状态">
              <Radio size={13} /> {sse === 'online' ? '实时连接中' : sse === 'connecting' ? '连接中…' : '网络波动，正在重连'}
            </span>
            <div className="t-bell-wrap">
              <button type="button" className="icon-btn t-bell" onClick={() => { setPanelOpen((v) => !v); setUnread(0); }} aria-label="消息">
                <Bell size={18} />
                {unread > 0 && <em>{unread > 9 ? '9+' : unread}</em>}
              </button>
              {panelOpen && (
                <>
                  <div className="t-bell-mask" onClick={() => setPanelOpen(false)} />
                  <div className="t-bell-panel card">
                    <div className="t-bell-head"><b>课堂提醒</b><span>最近 {notifs.length} 条</span></div>
                    {!notifs.length && <div className="t-bell-empty">暂时没有新消息。<br />学生举手求助或提交作品时会出现在这里。</div>}
                    {notifs.map((n) => (
                      <div className={`t-bell-item ${n.type}`} key={n.id}>
                        <span className="t-bell-dot" />
                        <div><b>{n.title}</b><p>{n.text}</p></div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
            <div className="t-top-user">
              <Avatar name={teacher.name} color={teacher.avatarColor || '#F25A2B'} size={34} />
              <span>{teacher.name}</span>
            </div>
          </div>
        </header>
        <div className="t-content">
          <Outlet context={{ overview, refreshOverview, addNotif, sse, teacher }} />
        </div>
      </div>
    </div>
  );
}
