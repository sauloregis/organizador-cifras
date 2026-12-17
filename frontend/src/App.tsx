import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { usePrefs } from './lib/prefs';
import { canEdit, isAdmin, useSession } from './lib/session';
import { startAutoSync } from './lib/sync';
import { Layout } from './components/Layout';
import { SongsPage } from './pages/SongsPage';
import { SongEditPage } from './pages/SongEditPage';
import { PdfBatchPage } from './pages/PdfBatchPage';
import { SongViewPage } from './pages/SongViewPage';
import { SetlistsPage } from './pages/SetlistsPage';
import { SetlistEditPage } from './pages/SetlistEditPage';
import { PlayPage } from './pages/PlayPage';
import { ImportPage } from './pages/ImportPage';
import { SettingsPage } from './pages/SettingsPage';
import { UsersPage } from './pages/UsersPage';
import { ChangePasswordPage, LoginPage } from './pages/AuthPages';

export function App() {
  const { theme } = usePrefs();
  const session = useSession();
  const userId = session?.user.id;

  useEffect(() => {
    // 'auto' acompanha o tema do celular, inclusive quando ele muda sozinho à noite
    const media = window.matchMedia('(prefers-color-scheme: light)');
    const apply = () => {
      const resolved = theme === 'auto' ? (media.matches ? 'light' : 'dark') : theme;
      document.documentElement.dataset.theme = resolved;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#14161c' : '#f7f5f0');
    };
    apply();
    if (theme !== 'auto') return;
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);

  useEffect(() => (userId ? startAutoSync() : undefined), [userId]);

  if (!session) return <LoginPage />;
  if (session.user.mustChangePassword) {
    return (
      <HashRouter>
        <ChangePasswordPage forced />
      </HashRouter>
    );
  }

  const editor = canEdit(session.user.role);
  const admin = isAdmin(session.user.role);

  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Navigate to="/repertorios" replace />} />
          <Route path="/repertorios" element={<SetlistsPage />} />
          <Route path="/repertorios/:id" element={<SetlistEditPage />} />
          <Route path="/musicas" element={<SongsPage />} />
          {editor && <Route path="/musicas/nova" element={<SongEditPage />} />}
          {editor && <Route path="/musicas/importar-pdf" element={<PdfBatchPage />} />}
          {editor && <Route path="/musicas/:id/editar" element={<SongEditPage />} />}
          <Route path="/ajustes" element={<SettingsPage />} />
          <Route path="/ajustes/senha" element={<ChangePasswordPage />} />
          {editor && <Route path="/importar" element={<ImportPage />} />}
          {admin && <Route path="/pessoas" element={<UsersPage />} />}
        </Route>
        <Route path="/musicas/:id" element={<SongViewPage />} />
        <Route path="/repertorios/:id/tocar" element={<PlayPage />} />
        <Route path="*" element={<Navigate to="/repertorios" replace />} />
      </Routes>
    </HashRouter>
  );
}
