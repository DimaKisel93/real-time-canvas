import { useState } from 'react';
import { useAuth } from '../lib/useAuth';

export function LoginForm() {
  const { login } = useAuth();
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    const email = f.get('email') as string;
    const password = f.get('password') as string;
    try {
      await login(email, password);
    } catch {
      setError('Invalid email or password');
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-3 mb-6">
      <h2 className="text-lg font-medium mb-2 text-left">Login</h2>
      {error && <p className="text-red-600 text-sm">{error}</p>}
      <input name="email" type="email" placeholder="Email" required className="input" />
      <input name="password" type="password" placeholder="Password" required className="input" />
      <button type="submit" className="btn-primary w-full">Login</button>
    </form>
  );
}