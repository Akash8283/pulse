import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from '../components/Avatar';
import { resizeImage } from '../lib/format';
import type { User } from '../lib/api';

const GENDERS: [NonNullable<User['gender']>, string][] = [
  ['woman', 'Woman'],
  ['man', 'Man'],
  ['non-binary', 'Non-binary'],
  ['other', 'Other'],
];
const LOOKING: [NonNullable<User['lookingFor']>, string][] = [
  ['dating', 'Dating'],
  ['friends', 'Friends'],
  ['chat', 'Just chatting'],
  ['networking', 'Networking'],
];
const INTERESTS = ['Music', 'Travel', 'Movies', 'Food', 'Fitness', 'Gaming', 'Books', 'Art', 'Tech', 'Cricket', 'Football', 'Photography', 'Dance', 'Coffee', 'Pets', 'Nature'];

export function ProfileForm({ onboarding = false }: { onboarding?: boolean }) {
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    name: user!.name,
    bio: user!.bio,
    age: user!.age ? String(user!.age) : '',
    city: user!.city,
    gender: user!.gender,
    lookingFor: user!.lookingFor,
    interests: user!.interests,
    avatarUrl: user!.avatarUrl,
  });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setSaved(false);
    setForm((f) => ({ ...f, [key]: value }));
  };

  async function pickPhoto(file?: File) {
    if (!file) return;
    try {
      set('avatarUrl', await resizeImage(file));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const age = form.age ? Number(form.age) : null;
    if (age !== null && (age < 18 || age > 100)) return setError('Age must be between 18 and 100.');
    setBusy(true);
    try {
      await updateProfile({ ...form, age });
      if (onboarding) navigate('/');
      else setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-7 px-5 pb-12 md:px-8">
      <div className="flex flex-col items-center gap-3 pt-2">
        <button type="button" onClick={() => fileRef.current?.click()} className="group relative" aria-label="Change photo">
          <Avatar user={{ name: form.name || '?', avatarUrl: form.avatarUrl }} size="lg" showStatus={false} />
          <span className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-ink-950 bg-white text-ink-950 transition group-hover:scale-105">
            <Camera className="h-3.5 w-3.5" strokeWidth={1.8} />
          </span>
        </button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pickPhoto(e.target.files?.[0])} />
        <span className="text-xs text-ink-600">Tap to {form.avatarUrl ? 'change' : 'add'} your photo</span>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2">
          <label className="label" htmlFor="pname">Name</label>
          <input id="pname" className="input" value={form.name} onChange={(e) => set('name', e.target.value)} required minLength={2} />
        </div>
        <div>
          <label className="label" htmlFor="age">Age</label>
          <input id="age" className="input" type="number" min={18} max={100} value={form.age} onChange={(e) => set('age', e.target.value)} placeholder="18+" />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="city">City</label>
        <input id="city" className="input" value={form.city} onChange={(e) => set('city', e.target.value)} placeholder="e.g. Kochi" />
      </div>

      <div>
        <span className="label">I am</span>
        <div className="flex flex-wrap gap-2">
          {GENDERS.map(([value, label]) => (
            <button type="button" key={value} onClick={() => set('gender', form.gender === value ? null : value)} className={`chip ${form.gender === value ? 'chip-on' : ''}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="label">Here for</span>
        <div className="flex flex-wrap gap-2">
          {LOOKING.map(([value, label]) => (
            <button type="button" key={value} onClick={() => set('lookingFor', form.lookingFor === value ? null : value)} className={`chip ${form.lookingFor === value ? 'chip-on' : ''}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="label" htmlFor="bio">About me</label>
        <textarea id="bio" className="input min-h-[90px] resize-none" maxLength={300} value={form.bio} onChange={(e) => set('bio', e.target.value)} placeholder="A line or two that sounds like you" />
        <div className="mt-1.5 text-right text-[11px] tabular-nums text-ink-600">{form.bio.length}/300</div>
      </div>

      <div>
        <span className="label">Interests (up to 10)</span>
        <div className="flex flex-wrap gap-2">
          {INTERESTS.map((i) => {
            const on = form.interests.includes(i);
            return (
              <button
                type="button"
                key={i}
                disabled={!on && form.interests.length >= 10}
                onClick={() => set('interests', on ? form.interests.filter((x) => x !== i) : [...form.interests, i])}
                className={`chip disabled:opacity-40 ${on ? 'chip-on' : ''}`}
              >
                {i}
              </button>
            );
          })}
        </div>
      </div>

      {error && <p className="rounded-xl border border-stop/30 bg-stop/10 px-4 py-3 text-sm text-[#e8a49d]">{error}</p>}
      {saved && <p className="rounded-xl border border-go/30 bg-go/10 px-4 py-3 text-sm text-[#9fd0b6]">Profile saved.</p>}
      <button className="btn-primary w-full" disabled={busy}>
        {busy ? 'Saving…' : onboarding ? 'Continue' : 'Save profile'}
      </button>
      {onboarding && (
        <button type="button" onClick={() => navigate('/')} className="w-full text-center text-sm text-ink-400 hover:text-white">
          Skip for now
        </button>
      )}
    </form>
  );
}
