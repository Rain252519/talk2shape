import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useSession } from './lib/session.jsx';

// 路由级分包：Landing、教师端、学生端、展厅、管理后台各自按需加载
const Landing = lazy(() => import('./pages/Landing.jsx'));
const TeacherApp = lazy(() => import('./pages/teacher/TeacherApp.jsx'));
const StudentApp = lazy(() => import('./pages/StudentApp.jsx'));
const AdminApp = lazy(() => import('./pages/AdminApp.jsx'));
const GalleryPage = lazy(() => import('./pages/GalleryPage.jsx'));

function RouteFallback() {
  return <div className="route-loading"><span className="route-spinner" aria-hidden="true" /><span>正在加载…</span></div>;
}

function RequireTeacher({ children }) {
  const { session } = useSession();
  const loc = useLocation();
  if (session?.role !== 'teacher') {
    // 带上登录后要回到的页面（如 /admin），登录成功后会跳回来
    return <Navigate to={`/?login=teacher&next=${encodeURIComponent(loc.pathname)}`} replace state={{ from: loc.pathname }} />;
  }
  return children;
}
function RequireStudent({ children }) {
  const { session } = useSession();
  if (session?.role !== 'student') return <Navigate to="/?login=student" replace />;
  return children;
}

export default function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/teacher/*" element={<RequireTeacher><TeacherApp /></RequireTeacher>} />
        <Route path="/student" element={<RequireStudent><StudentApp /></RequireStudent>} />
        <Route path="/admin" element={<RequireTeacher><AdminApp /></RequireTeacher>} />
        <Route path="/g/:token" element={<GalleryPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
