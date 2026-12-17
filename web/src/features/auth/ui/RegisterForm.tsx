import { useState } from 'react';
import { useAuth } from '../lib/useAuth';

export function RegisterForm() {
  const { register } = useAuth();
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    const email = f.get('email') as string;
    const password = f.get('password') as string;
    const displayName = f.get('displayName') as string || 'User';
    try {
      await register(email, password, displayName);
    } catch {
      setError('Registration failed. Email may already be in use.');
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-3 mb-6">
      <h2 className="text-lg font-medium mb-2 text-left">Register</h2>
      {error && <p className="text-red-600 text-sm">{error}</p>}
      <input name="email" type="email" placeholder="Email" required className="input" />
      <input name="password" type="password" placeholder="Password" required className="input" />
      <input name="displayName" type="text" placeholder="Display name" required className="input" />
      <button type="submit" className="btn-primary w-full">Register</button>
    </form>
  );
}