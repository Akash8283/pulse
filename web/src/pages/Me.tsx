import { LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageHeader } from '../components/Layout';
import { ProfileForm } from './ProfileForm';

export function Me() {
  const { user, logout } = useAuth();
  return (
    <div>
      <PageHeader
        title="Your profile"
        subtitle={user!.email}
        right={
          <button onClick={logout} className="btn-ghost px-3 py-2 text-xs">
            <LogOut className="h-4 w-4" /> Log out
          </button>
        }
      />
      <ProfileForm />
    </div>
  );
}

export function Setup() {
  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title="Set up your profile" subtitle="A photo and a few details help people say hi" />
      <ProfileForm onboarding />
    </div>
  );
}
