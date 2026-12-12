import { Outlet, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Home from './pages/Home.jsx';
import UrlChecker from './pages/UrlChecker.jsx';
import SmsChecker from './pages/SmsChecker.jsx';
import PasswordGenerator from './pages/PasswordGenerator.jsx';
import Login from './pages/Login.jsx';
import History from './pages/History.jsx';
import NotFound from './pages/NotFound.jsx';

function Layout() {
  return (
    <>
      <Navbar />
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="url" element={<UrlChecker />} />
        <Route path="sms" element={<SmsChecker />} />
        <Route path="password" element={<PasswordGenerator />} />
        <Route path="login" element={<Login />} />
        <Route
          path="history"
          element={
            <ProtectedRoute>
              <History />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}