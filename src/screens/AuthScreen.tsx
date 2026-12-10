import { useState } from 'react';
import { Mail, Lock, User, AlertCircle, CheckCircle, Loader, Eye, EyeOff, PlayCircle } from 'lucide-react';
import { registerCoach, loginCoach, resetWachtwoord, startDemo } from '../firebase/firebaseService';
import { Logo } from '../components/Navigation';
import { APP_NAAM, APP_ONDERTITEL } from '../config/app';

type Mode = 'login' | 'register' | 'reset';

const MIN_WACHTWOORD = 6;

// Vertaal Firebase-foutcodes naar begrijpelijk Nederlands
const vertaalFout = (err: any): string => {
  const code: string =
    err?.code || String(err?.message || '').match(/auth\/[a-z-]+/)?.[0] || '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mailadres of wachtwoord klopt niet.';
    case 'auth/invalid-email':
      return 'Dit is geen geldig e-mailadres.';
    case 'auth/email-already-in-use':
      return 'Er bestaat al een account met dit e-mailadres. Log in of herstel je wachtwoord.';
    case 'auth/weak-password':
      return `Kies een wachtwoord van minimaal ${MIN_WACHTWOORD} tekens.`;
    case 'auth/missing-password':
      return 'Vul je wachtwoord in.';
    case 'auth/missing-email':
      return 'Vul je e-mailadres in.';
    case 'auth/too-many-requests':
      return 'Te veel pogingen. Wacht even en probeer het opnieuw.';
    case 'auth/network-request-failed':
      return 'Geen verbinding. Controleer je internet en probeer het opnieuw.';
    case 'auth/user-disabled':
      return 'Dit account is uitgeschakeld.';
    default:
      return 'Er ging iets mis. Probeer het opnieuw.';
  }
};

const inputClass =
  'w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-base bg-white focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 disabled:opacity-50';

export default function AuthScreen() {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [toonWachtwoord, setToonWachtwoord] = useState(false);
  const [naam, setNaam] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [melding, setMelding] = useState('');

  const wisselMode = (nieuw: Mode) => {
    setMode(nieuw);
    setError('');
    setMelding('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMelding('');

    if (mode === 'register') {
      if (!naam.trim()) {
        setError('Vul je naam in.');
        return;
      }
      if (password.length < MIN_WACHTWOORD) {
        setError(`Kies een wachtwoord van minimaal ${MIN_WACHTWOORD} tekens.`);
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await loginCoach(email.trim(), password);
        // App schakelt zelf door via de auth-listener
      } else if (mode === 'register') {
        await registerCoach(email.trim(), password, naam.trim());
      } else {
        await resetWachtwoord(email.trim());
        setMelding(
          'Als er een account bij dit e-mailadres hoort, ontvang je een mail om je wachtwoord opnieuw in te stellen. Kijk ook in je spam.'
        );
      }
    } catch (err: any) {
      // Bij herstel niet verraden of het adres bestaat
      const code = err?.code || '';
      if (mode === 'reset' && code === 'auth/user-not-found') {
        setMelding(
          'Als er een account bij dit e-mailadres hoort, ontvang je een mail om je wachtwoord opnieuw in te stellen. Kijk ook in je spam.'
        );
      } else {
        setError(vertaalFout(err));
      }
    } finally {
      setLoading(false);
    }
  };

  const knopTekst =
    mode === 'login' ? 'Inloggen' : mode === 'register' ? 'Account aanmaken' : 'Herstelmail versturen';

  const wachtwoordTeKort = mode === 'register' && password.length > 0 && password.length < MIN_WACHTWOORD;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      {/* Merk, zoals in de menubalk */}
      <div className="flex items-center gap-3 mb-6">
        <Logo size={44} />
        <div>
          <p className="text-xl font-bold text-gray-900 leading-tight">{APP_NAAM}</p>
          <p className="text-sm text-gray-500 leading-tight">{APP_ONDERTITEL}</p>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl shadow-sm max-w-md w-full p-5 sm:p-6">
        {/* Header */}
        <div className="mb-5">
          <h1 className="text-xl font-bold text-gray-900">
            {mode === 'login' && 'Inloggen'}
            {mode === 'register' && 'Account aanmaken'}
            {mode === 'reset' && 'Wachtwoord vergeten'}
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            {mode === 'login' && 'Log in om je team en wedstrijden te beheren.'}
            {mode === 'register' && 'Maak een account aan voor jouw team.'}
            {mode === 'reset' && 'We sturen je een link om een nieuw wachtwoord in te stellen.'}
          </p>
        </div>

        {/* Foutmelding */}
        {error && (
          <div role="alert" className="mb-5 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {/* Succesmelding */}
        {melding && (
          <div role="status" className="mb-5 p-3 bg-green-50 border border-green-200 rounded-lg flex items-start gap-3">
            <CheckCircle className="w-5 h-5 text-green-600 mt-0.5 shrink-0" />
            <p className="text-sm text-green-700">{melding}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Naam (alleen bij registreren) */}
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-naam" className="block text-sm font-semibold text-gray-700 mb-2">
                Jouw naam
              </label>
              <div className="relative">
                <User className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
                <input
                  id="auth-naam"
                  type="text"
                  value={naam}
                  onChange={(e) => setNaam(e.target.value)}
                  placeholder="Bijv. Jan Jansen"
                  autoComplete="name"
                  required
                  className={inputClass}
                  disabled={loading}
                />
              </div>
            </div>
          )}

          {/* E-mail */}
          <div>
            <label htmlFor="auth-email" className="block text-sm font-semibold text-gray-700 mb-2">
              E-mailadres
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
              <input
                id="auth-email"
                type="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="coach@voorbeeld.nl"
                autoComplete="email"
                autoCapitalize="none"
                autoFocus
                required
                className={inputClass}
                disabled={loading}
              />
            </div>
          </div>

          {/* Wachtwoord */}
          {mode !== 'reset' && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="auth-wachtwoord" className="block text-sm font-semibold text-gray-700">
                  Wachtwoord
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => wisselMode('reset')}
                    className="text-sm text-blue-600 hover:underline"
                  >
                    Wachtwoord vergeten?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
                <input
                  id="auth-wachtwoord"
                  type={toonWachtwoord ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  minLength={mode === 'register' ? MIN_WACHTWOORD : undefined}
                  required
                  aria-describedby={mode === 'register' ? 'auth-wachtwoord-hint' : undefined}
                  className={`${inputClass} pr-12`}
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setToonWachtwoord((v) => !v)}
                  className="absolute right-2 top-1.5 p-2 text-gray-500 hover:text-gray-700"
                  aria-label={toonWachtwoord ? 'Wachtwoord verbergen' : 'Wachtwoord tonen'}
                  aria-pressed={toonWachtwoord}
                >
                  {toonWachtwoord ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {mode === 'register' && (
                <p
                  id="auth-wachtwoord-hint"
                  className={`mt-1 text-xs ${wachtwoordTeKort ? 'text-red-600' : 'text-gray-500'}`}
                >
                  Minimaal {MIN_WACHTWOORD} tekens
                  {wachtwoordTeKort && ` (nog ${MIN_WACHTWOORD - password.length})`}
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 !mt-6"
          >
            {loading && <Loader className="w-5 h-5 animate-spin" />}
            {knopTekst}
          </button>
        </form>

        {/* Wisselen tussen schermen */}
        <div className="mt-5 pt-5 border-t border-gray-100 text-center text-sm text-gray-600">
          {mode === 'login' && (
            <>
              Nog geen account?{' '}
              <button type="button" onClick={() => wisselMode('register')} className="font-semibold text-blue-600 hover:underline">
                Registreer
              </button>
            </>
          )}
          {mode === 'register' && (
            <>
              Heb je al een account?{' '}
              <button type="button" onClick={() => wisselMode('login')} className="font-semibold text-blue-600 hover:underline">
                Inloggen
              </button>
            </>
          )}
          {mode === 'reset' && (
            <button type="button" onClick={() => wisselMode('login')} className="font-semibold text-blue-600 hover:underline">
              ← Terug naar inloggen
            </button>
          )}
        </div>

        {mode === 'login' && (
          <div className="mt-5 pt-5 border-t border-gray-100">
            <button
              type="button"
              onClick={startDemo}
              className="w-full py-2.5 rounded-lg border-2 border-blue-600 text-blue-700 font-semibold flex items-center justify-center gap-2 hover:bg-blue-50"
            >
              <PlayCircle className="w-5 h-5" />
              Probeer de demo
            </button>
            <p className="text-xs text-gray-500 mt-2 text-center">
              Zonder account, met een voorbeeldteam. Bij afsluiten wordt alles gewist.
            </p>
          </div>
        )}

        {mode === 'register' && (
          <div className="mt-4 p-3 bg-blue-50 rounded-lg">
            <p className="text-xs text-gray-600">
              Bij je account wordt een team aangemaakt. Later kun je andere coaches uitnodigen.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
