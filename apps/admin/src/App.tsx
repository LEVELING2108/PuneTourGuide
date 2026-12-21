import { useEffect, useState, type ReactNode } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router';
import { Layout, Page } from './components/Layout';
import { Empty } from './components/ui';
import { refreshSession } from './lib/api';
import { useCan, useSession } from './lib/hooks';
import type { Permission } from './lib/types';
import { ChangeRoleDialog, DisableAdminDialog, EnableAdminDialog, InviteDialog, SetupLinkDialog } from './pages/Admins';
import { Audit, AuditDrawer } from './pages/Audit';
import { Overview } from './pages/Overview';
import { DiscardDialog, DismissReportsDialog, FixReportsDialog, HideDialog, PlaceEditor, PublishDialog, ShowDialog } from './pages/PlaceEditor';
import { Places } from './pages/Places';
import { RoleEditor } from './pages/RoleEditor';
import { Safety, ShareDrawer, SosDrawer } from './pages/Safety';
import { Setup } from './pages/Setup';
import { SignIn } from './pages/SignIn';
import { JobDrawer, System } from './pages/System';
import { DeleteDialog, ExportDialog, ResetDialog, RestoreDialog, RevealDialog, SignOutDialog, SuspendDialog } from './pages/UserActions';
import { UserDetail } from './pages/UserDetail';
import { Users } from './pages/Users';

type Boot = 'checking' | 'ready' | 'offline';

/** On load: is there still a session (refresh cookie)? Only signed-in admins get past this. */
function RequireAdmin({ children }: { children: ReactNode }) {
  const session = useSession();
  const location = useLocation();
  const [boot, setBoot] = useState<Boot>(session ? 'ready' : 'checking');

  useEffect(() => {
    if (boot !== 'checking') return;
    refreshSession().then(
      () => setBoot('ready'),
      () => setBoot('offline')
    );
  }, [boot]);

  if (boot === 'checking') {
    return (
      <p className="boot" role="status">
        Opening the admin console…
      </p>
    );
  }
  if (boot === 'offline') {
    return (
      <div className="boot" role="alert">
        <p>Could not reach the server.</p>
        <button type="button" className="btn" onClick={() => setBoot('checking')}>
          Try again
        </button>
      </div>
    );
  }
  if (!session) return <Navigate to="/signin" replace state={{ from: location.pathname + location.search }} />;
  return <>{children}</>;
}

/** Pages a role can't use are hidden from the menu; opening one directly says so. The API refuses anyway. */
function Need({ perm, children }: { perm: Permission; children: ReactNode }) {
  const can = useCan();
  if (can(perm)) return <>{children}</>;
  return (
    <Page photo="wada" title="Not for your role">
      <section className="card">
        <Empty>
          Your role can’t open this page. Ask the Owner if you need it. <Link to="/">Back to the overview</Link>
        </Empty>
      </section>
    </Page>
  );
}

/** A dialog opened by address without the permission: only the page behind it shows. The API refuses anyway. */
function Can({ perm, children }: { perm: Permission; children: ReactNode }) {
  return useCan()(perm) ? <>{children}</> : null;
}

function NotFound() {
  return (
    <Page photo="wada" title="Page not found">
      <section className="card">
        <Empty>
          Nothing here. <Link to="/">Back to the overview</Link>
        </Empty>
      </section>
    </Page>
  );
}

/** Signed in already? The sign-in page goes straight to the console. */
function SignInRoute() {
  const session = useSession();
  return session ? <Navigate to="/" replace /> : <SignIn />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/signin" element={<SignInRoute />} />
      <Route path="/setup" element={<Setup />} />
      <Route
        element={
          <RequireAdmin>
            <Layout />
          </RequireAdmin>
        }
      >
        <Route index element={<Need perm="dashboards.view"><Overview /></Need>} />
        <Route path="users" element={<Need perm="users.view"><Users /></Need>}>
          <Route path="export" element={<Can perm="users.export"><ExportDialog /></Can>} />
        </Route>
        <Route path="users/:id" element={<Need perm="users.view"><UserDetail /></Need>}>
          <Route path="reveal/:field" element={<Can perm="users.reveal"><RevealDialog /></Can>} />
          <Route path="reset" element={<Can perm="users.suspend"><ResetDialog /></Can>} />
          <Route path="sign-out" element={<Can perm="users.suspend"><SignOutDialog /></Can>} />
          <Route path="suspend" element={<Can perm="users.suspend"><SuspendDialog /></Can>} />
          <Route path="restore" element={<Can perm="users.suspend"><RestoreDialog /></Can>} />
          <Route path="delete" element={<Can perm="users.delete"><DeleteDialog /></Can>} />
        </Route>
        <Route path="safety" element={<Need perm="dashboards.view"><Safety /></Need>}>
          <Route path="sos/:id" element={<SosDrawer />} />
          <Route path="shares/:id" element={<ShareDrawer />} />
        </Route>
        <Route path="system" element={<Need perm="dashboards.view"><System /></Need>}>
          <Route path="jobs/:id" element={<JobDrawer />} />
        </Route>
        <Route path="places" element={<Need perm="places.edit"><Places /></Need>} />
        <Route path="places/new" element={<Need perm="places.manage"><PlaceEditor /></Need>} />
        <Route path="places/:id" element={<Need perm="places.edit"><PlaceEditor /></Need>}>
          <Route path="publish" element={<Can perm="places.manage"><PublishDialog /></Can>} />
          <Route path="hide" element={<Can perm="places.manage"><HideDialog /></Can>} />
          <Route path="show" element={<Can perm="places.manage"><ShowDialog /></Can>} />
          <Route path="discard" element={<Can perm="places.manage"><DiscardDialog /></Can>} />
          <Route path="reports/:kind/fix" element={<FixReportsDialog />} />
          <Route path="reports/:kind/dismiss" element={<DismissReportsDialog />} />
        </Route>
        <Route path="audit" element={<Need perm="dashboards.view"><Audit /></Need>}>
          <Route path=":id" element={<AuditDrawer />} />
          <Route path="invite" element={<Can perm="admins.manage"><InviteDialog /></Can>} />
          <Route path="admins/:id/role" element={<Can perm="admins.manage"><ChangeRoleDialog /></Can>} />
          <Route path="admins/:id/link" element={<Can perm="admins.manage"><SetupLinkDialog /></Can>} />
          <Route path="admins/:id/disable" element={<Can perm="admins.manage"><DisableAdminDialog /></Can>} />
          <Route path="admins/:id/enable" element={<Can perm="admins.manage"><EnableAdminDialog /></Can>} />
        </Route>
        <Route path="audit/roles/:role" element={<Need perm="admins.manage"><RoleEditor /></Need>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
