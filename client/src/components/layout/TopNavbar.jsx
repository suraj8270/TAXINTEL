import { useState } from 'react';
import { Menu, Search, Bell, LogOut, UserCircle, MailWarning } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';

export default function TopNavbar({ onOpenMobileNav, pageTitle }) {
  const { dbUser, firebaseUser, logout, resendVerification } = useAuth();
  const { showToast } = useNotification();
  const [searchQuery, setSearchQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  const handleResend = async () => {
    await resendVerification();
    showToast({
      type: 'success',
      title: 'Verification Email Sent',
      message: `Check ${dbUser?.email} to verify your account.`,
    });
  };

  return (
    <header className="sticky top-0 z-30 bg-graphite/90 backdrop-blur-md border-b border-graphite-lighter">
      {firebaseUser && !firebaseUser.emailVerified && (
        <div className="bg-sunshine-soft border-b border-sunshine/30 px-4 py-1.5 flex items-center justify-between text-xs text-sunshine">
          <div className="flex items-center gap-2">
            <MailWarning className="w-3.5 h-3.5 shrink-0" />
            <span>Email verification pending. Please verify your email address.</span>
          </div>
          <button
            type="button"
            onClick={handleResend}
            className="font-semibold underline hover:text-cloud shrink-0"
          >
            Resend Link
          </button>
        </div>
      )}

      <div className="h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileNav}
            className="lg:hidden p-2 rounded-xl bg-graphite-light border border-graphite-lighter text-cloud"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-cloud tracking-tight">
              {pageTitle}
            </h2>
          </div>
        </div>

        {/* Search & User Controls */}
        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-graphite-light border border-graphite-lighter text-xs text-cloud-muted w-56 focus-within:border-sunshine">
            <Search className="w-3.5 h-3.5 text-cloud-subtle" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sections, rules..."
              className="bg-transparent focus:outline-none text-cloud w-full"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              showToast({
                type: 'info',
                title: 'Notifications',
                message: 'No unread compliance alerts right now.',
              })
            }
            className="relative p-2 rounded-xl bg-graphite-light border border-graphite-lighter text-cloud-muted hover:text-sunshine transition"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-sunshine" />
          </button>

          {/* Profile Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="flex items-center gap-2.5 pl-2.5 pr-3 py-1.5 rounded-xl bg-graphite-light border border-graphite-lighter hover:border-sunshine transition"
            >
              <UserCircle className="w-5 h-5 text-sunshine" />
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-cloud leading-none">
                  {dbUser?.fullName}
                </p>
                <p className="text-[10px] font-mono uppercase text-sunshine mt-0.5">
                  {dbUser?.role}
                </p>
              </div>
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-graphite-light border border-graphite-lighter shadow-2xl p-1.5 z-40">
                <div className="px-3 py-2 border-b border-graphite-lighter text-xs">
                  <p className="font-semibold text-cloud truncate">{dbUser?.fullName}</p>
                  <p className="text-cloud-subtle truncate text-[11px]">{dbUser?.email}</p>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full mt-1 flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-red-300 hover:bg-red-500/10 transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}