import { useCallback, useEffect, useState } from 'react';
import App from '../../App';
import LoginPage from './LoginPage';
import ResetPasswordPage from './ResetPasswordPage';
import ToastContainer from '../common/ToastContainer';
import { toast } from '../../utils/toast';
import { syncUserTheme } from '../../utils/themes';
import { navigate } from '../../hooks/useRoute';
import { LOGIN_PATH, RESET_PATH, dashboardPath } from '../../utils/routes';
import { LOGIN_STATUS, LOGIN_SUBMIT_BASE } from './authClasses';

// Shows the login page until the server confirms a session (cookie), then the page of the address bar
// (for example /admin/task). Signed out on an /admin/... address: the login page is shown on that same address and,
// after signing in, the same page opens.
export default function AuthGate({ route }) {
    const [status, setStatus] = useState('loading');   // loading | in | out | unreachable
    const [user, setUser] = useState(null);
    // the e-mailed reset link opens /reset-password?token=<token> (links sent earlier use /?reset=<token>);
    // the token is kept here and removed from the address bar
    const [resetToken, setResetToken] = useState(() => {
        const q = new URLSearchParams(window.location.search);
        return q.get('token') || q.get('reset') || '';
    });
    useEffect(() => {
        const q = new URLSearchParams(window.location.search);
        if (q.has('token') || q.has('reset')) {
            navigate(resetToken ? RESET_PATH : window.location.pathname, { replace: true });
        }
    }, []);

    const checkSession = useCallback(async () => {
        setStatus('loading');
        try {
            const res = await fetch('/api/auth/me');
            if (res.ok) {
                const { user: u } = await res.json();
                await syncUserTheme();   // the user's saved theme is painted before the app is shown
                setUser(u);
                setStatus('in');
            } else {
                setStatus('out');
            }
        } catch {
            setStatus('unreachable');
        }
    }, []);

    useEffect(() => { checkSession(); }, [checkSession]);

    // a data request was answered with 401: the session ended
    useEffect(() => {
        const onExpired = () => {
            setUser(null);
            setStatus(s => {
                if (s === 'in') toast.warning('Your session has ended. Please sign in again.');
                return 'out';
            });
        };
        window.addEventListener('auth-expired', onExpired);
        return () => window.removeEventListener('auth-expired', onExpired);
    }, []);

    const handleLogin = async (u) => {
        await syncUserTheme();   // the theme this user chose last time, from the server
        setUser(u);
        setStatus('in');
    };

    const handleLogout = async () => {
        try {
            await fetch('/api/auth/logout', { method: 'POST' });
        } catch { /* the cookie is cleared by the server; if it was unreachable the session simply times out */ }
        setUser(null);
        setStatus('out');
        navigate(LOGIN_PATH, { replace: true });
    };

    const isScreen = route.kind === 'page' || route.kind === 'payload';   // an /admin/... address
    const needsRedirect =
        (status === 'in' && !isScreen && !resetToken) ||                  // signed in on "/", "/login", ...: go to the dashboard
        (status === 'out' && route.kind === 'root');                      // signed out on "/": go to the login address

    useEffect(() => {
        if (status === 'in' && !isScreen && !resetToken) navigate(dashboardPath(), { replace: true });
        else if (status === 'out' && route.kind === 'root' && !resetToken) navigate(LOGIN_PATH, { replace: true });
    }, [status, route.kind, isScreen, resetToken]);

    if (resetToken && status !== 'loading') {
        return <ResetPasswordPage token={resetToken} onDone={() => { setResetToken(''); navigate(LOGIN_PATH, { replace: true }); }} />;
    }
    if (status === 'in') return needsRedirect ? null : <App user={user} onLogout={handleLogout} />;
    if (status === 'out') return <LoginPage onLogin={handleLogin} route={route} />;

    return (
        <div className={LOGIN_STATUS}>
            <ToastContainer />
            {status === 'loading' ? (
                <p>Loading...</p>
            ) : (
                <div className="text-center">
                    <p>Could not reach the server.</p>
                    <button className={`${LOGIN_SUBMIT_BASE} w-auto py-2.5 px-7`} onClick={checkSession}>Try again</button>
                </div>
            )}
        </div>
    );
}
