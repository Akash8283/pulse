import { LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageHeader } from '../components/Layout';
import { ThemeToggle } from '../components/ThemeToggle';
import { ProfileForm } from './ProfileForm';

export function Me() {
  const { user, logout } = useAuth();
  return (
    <div className="mx-auto w-full max-w-2xl">
      <PageHeader
        title="Profile"
        subtitle={user!.email}
        right={
          <div className="flex items-center gap-1">
          <ThemeToggle />
          <button onClick={logout} className="btn-ghost h-9 px-4 text-[13px]">
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} /> Log out
          </button>
          </div>
        }
      />
      <ProfileForm />
    </div>
  );
}

export function Setup() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="About you" subtitle="A photo and a few details make it easier to say hi." />
      <ProfileForm onboarding />
    </div>
  );
}
