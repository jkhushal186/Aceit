import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';

interface SplashViewProps {
  onEmailSignIn: (email: string) => void;
  onPhoneSignIn: (phone: string) => void;
  onGuestLogin: () => void;
}

type AuthTab = 'gmail' | 'phone';

const GreenLiquidFill: React.FC = () => (
  <span
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 overflow-hidden rounded-[8px]"
  >
    <span className="animate-liquid-rise absolute inset-x-0 bottom-0 h-[150%] flex flex-col justify-end">
      {/* Dual-layer animated wave crest */}
      <span className="relative block w-full h-[18px] shrink-0 overflow-hidden">
        <svg
          viewBox="0 0 240 20"
          preserveAspectRatio="none"
          className="animate-fluid-wave-slow absolute inset-0 w-[200%] h-full"
        >
          <path
            d="M0,10 Q30,2 60,10 T120,10 T180,10 T240,10 L240,20 L0,20 Z"
            fill="#22c55e"
            fillOpacity="0.65"
          />
        </svg>
        <svg
          viewBox="0 0 240 20"
          preserveAspectRatio="none"
          className="animate-fluid-wave absolute inset-0 w-[200%] h-full"
        >
          <path
            d="M0,12 Q30,19 60,12 T120,12 T180,12 T240,12 L240,20 L0,20 Z"
            fill="#16a34a"
          />
        </svg>
      </span>
      {/* Rising liquid body */}
      <span className="block w-full flex-1 bg-gradient-to-t from-[#15803d] via-[#16a34a] to-[#16a34a]" />
    </span>
  </span>
);

export const SplashView: React.FC<SplashViewProps> = ({
  onEmailSignIn,
  onPhoneSignIn,
  onGuestLogin,
}) => {
  const [activeTab, setActiveTab] = useState<AuthTab>('gmail');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [formError, setFormError] = useState('');
  const [fillingTarget, setFillingTarget] = useState<'email' | 'phone' | null>(null);

  const emailRef = useRef<HTMLInputElement>(null);
  const submitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (submitTimerRef.current !== null) {
        window.clearTimeout(submitTimerRef.current);
      }
    };
  }, []);

  const triggerLiquidSignIn = (target: 'email' | 'phone', callback: () => void) => {
    if (fillingTarget) return;
    setFormError('');
    setFillingTarget(target);
    submitTimerRef.current = window.setTimeout(() => {
      callback();
    }, 980);
  };

  const handleGoogleButtonClick = () => {
    if (fillingTarget) return;
    const email = emailInput.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setActiveTab('gmail');
      setFormError('Enter your Gmail & password below to continue');
      requestAnimationFrame(() => emailRef.current?.focus());
      return;
    }
    if (passwordInput.length < 6) {
      setActiveTab('gmail');
      setFormError('Password must be at least 6 characters');
      return;
    }
    setActiveTab('gmail');
    setPasswordInput('');
    triggerLiquidSignIn('email', () => onEmailSignIn(email));
  };

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (fillingTarget) return;
    const email = emailInput.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFormError('Enter a valid Gmail address');
      return;
    }
    if (passwordInput.length < 6) {
      setFormError('Password must be at least 6 characters');
      return;
    }
    setPasswordInput('');
    triggerLiquidSignIn('email', () => onEmailSignIn(email));
  };

  const handlePhoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (fillingTarget) return;
    const digits = phoneInput.replace(/\D/g, '');
    if (digits.length !== 10) {
      setFormError('Enter a valid 10-digit mobile number');
      return;
    }
    triggerLiquidSignIn('phone', () => onPhoneSignIn(digits));
  };

  const isEmailFilling = fillingTarget === 'email';
  const isPhoneFilling = fillingTarget === 'phone';
  const isBusy = fillingTarget !== null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#f3f6f9]">
      {/* Full-bleed Ace of Spades trading chart background */}
      <img
        src="/assets/welcome-bg.jpg"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-[76%_50%] pointer-events-none select-none"
      />

      {/* Centered hero crest, staggered wordmark, and crisp white sign-in card */}
      <div className="welcome-overlay absolute inset-0 overflow-auto flex flex-col items-center py-4">
        <div className="flex-none w-full flex flex-col items-center justify-center pb-[18px] bg-[radial-gradient(ellipse_60%_55%_at_50%_50%,rgba(243,246,249,0.9)_45%,rgba(243,246,249,0)_100%)]">
          <svg
            viewBox="0 0 700 880"
            role="img"
            aria-label="Ace it logo"
            className="welcome-crest-svg block"
          >
            <path d="M355 188L498 461L374 648L590 713L454 749L370 670L362 760L354 865L345 760L338 670L268 749L119 723L332 648L208 463Z" />
            <path fill="#dcdcdc" d="M350 244L467 446L350 325L233 445Z" />
            <path fill="#ab9708" d="M233 445L350 565L468 445L350 648Z" />
            <g strokeWidth="14" strokeLinecap="round" fill="none">
              <path
                stroke="#b92c48"
                d="M156 245L204 267M205 162L245 196M290 99L315 144"
              />
              <path
                stroke="#1c1c1c"
                d="M410 101L390 147M495 154L455 193M547 249L504 276"
              />
            </g>
          </svg>

          <b className="welcome-wordmark">
            <span className="welcome-wordmark-char welcome-delay-a">A</span>
            <span className="welcome-wordmark-char welcome-delay-c">c</span>
            <span className="welcome-wordmark-char welcome-delay-e">e</span>
            <i className="welcome-wordmark-it">
              <span className="welcome-wordmark-char welcome-delay-it">it</span>
            </i>
          </b>
        </div>

        {/* Auth Card */}
        <div className="welcome-join-card flex-none box-border bg-white rounded-[12px] p-3 pb-2.5 shadow-[0_1px_2px_rgba(11,12,15,0.04)]">
          {/* Google Sign-In button on top (requires entered credentials) */}
          <button
            type="button"
            disabled={isBusy}
            onClick={handleGoogleButtonClick}
            className="w-full h-[40px] px-3 border border-[#d5d9df] rounded-[8px] bg-white text-[#111] font-medium flex items-center justify-center gap-2.5 cursor-pointer hover:bg-[#f8f9fb] active:scale-[0.985] disabled:opacity-70 disabled:cursor-default transition-all"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-[18px] h-[18px] shrink-0"
              aria-hidden="true"
            >
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>Login with Google / Gmail</span>
          </button>

          {/* Divider + Gmail / Mobile No. tabs */}
          <div className="flex justify-center gap-5 mt-3 pt-2 pb-2 border-t border-b border-[#e6e9ed] text-[#b0b6bf]">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setActiveTab('gmail');
                setFormError('');
              }}
              className={`bg-transparent border-0 border-b-2 py-1 px-0 cursor-pointer disabled:cursor-default transition-colors ${
                activeTab === 'gmail'
                  ? 'text-[#111] font-extrabold border-[#111]'
                  : 'text-[#8a919b] font-medium border-transparent hover:text-[#4b5563]'
              }`}
            >
              Gmail
            </button>
            <span className="self-center select-none">/</span>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setActiveTab('phone');
                setFormError('');
              }}
              className={`bg-transparent border-0 border-b-2 py-1 px-0 cursor-pointer disabled:cursor-default transition-colors ${
                activeTab === 'phone'
                  ? 'text-[#111] font-extrabold border-[#111]'
                  : 'text-[#8a919b] font-medium border-transparent hover:text-[#4b5563]'
              }`}
            >
              Mobile No.
            </button>
          </div>

          {/* Tabbed Sign-In Form */}
          {activeTab === 'gmail' ? (
            <form onSubmit={handleEmailSubmit} className="flex flex-col gap-2.5 mt-3" noValidate>
              <input
                ref={emailRef}
                type="email"
                autoComplete="email"
                disabled={isBusy}
                value={emailInput}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="name@gmail.com"
                className="w-full h-[40px] px-3 rounded-[8px] border border-[#d5d9df] bg-white text-[#111] placeholder:text-[#8a919b] outline-none focus:border-[#111] disabled:bg-[#f8f9fb] transition-colors"
              />
              <input
                type="password"
                autoComplete="current-password"
                disabled={isBusy}
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="Password (6+ chars)"
                className="w-full h-[40px] px-3 rounded-[8px] border border-[#d5d9df] bg-white text-[#111] placeholder:text-[#8a919b] outline-none focus:border-[#111] disabled:bg-[#f8f9fb] transition-colors"
              />
              {formError && (
                <p className="m-0 text-[12px] leading-4 text-[#b4232f]">
                  {formError}
                </p>
              )}
              <button
                type="submit"
                disabled={isBusy}
                className="relative overflow-hidden w-full h-[42px] rounded-[8px] bg-[#000] text-white font-semibold cursor-pointer hover:bg-[#1d1f24] active:scale-[0.985] disabled:cursor-default transition-transform flex items-center justify-center"
              >
                {isEmailFilling && <GreenLiquidFill />}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  {isEmailFilling ? (
                    <>
                      <Check className="w-4 h-4 stroke-[2.6]" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    'Sign In with Gmail'
                  )}
                </span>
              </button>
            </form>
          ) : (
            <form onSubmit={handlePhoneSubmit} className="flex flex-col gap-2.5 mt-3" noValidate>
              <div className="flex gap-2">
                <div className="h-[40px] px-2.5 flex items-center justify-center rounded-[8px] border border-[#d5d9df] bg-[#f8f9fb] text-[#111] font-semibold shrink-0">
                  +91
                </div>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  disabled={isBusy}
                  value={phoneInput}
                  onChange={(e) => {
                    setPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10));
                    if (formError) setFormError('');
                  }}
                  placeholder="Enter mobile number"
                  className="flex-1 min-w-0 h-[40px] px-3 rounded-[8px] border border-[#d5d9df] bg-white text-[#111] placeholder:text-[#8a919b] outline-none focus:border-[#111] disabled:bg-[#f8f9fb] transition-colors"
                />
              </div>
              {formError && (
                <p className="m-0 text-[12px] leading-4 text-[#b4232f]">
                  {formError}
                </p>
              )}
              <button
                type="submit"
                disabled={isBusy}
                className="relative overflow-hidden w-full h-[42px] rounded-[8px] bg-[#000] text-white font-semibold cursor-pointer hover:bg-[#1d1f24] active:scale-[0.985] disabled:cursor-default transition-transform flex items-center justify-center"
              >
                {isPhoneFilling && <GreenLiquidFill />}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  {isPhoneFilling ? (
                    <>
                      <Check className="w-4 h-4 stroke-[2.6]" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    'Continue'
                  )}
                </span>
              </button>
            </form>
          )}

          {/* Sequential left-to-right-arriving brand tagline */}
          <div className="ace-trade-tagline mt-3 mb-1" aria-label="Trade with an Edge. Trade with ACE.">
            <div className="ace-trade-tagline-line ace-trade-tagline-first">
              Trade with an Edge
            </div>
            <div className="ace-trade-tagline-line ace-trade-tagline-second">
              Trade with ACE
            </div>
          </div>

          {/* Small guest login option */}
          <div className="mt-2.5 text-center">
            <button
              type="button"
              disabled={isBusy}
              onClick={onGuestLogin}
              className="bg-transparent border-0 p-1 text-[11.5px] font-medium text-[#6b7280] hover:text-[#111] underline underline-offset-2 cursor-pointer disabled:opacity-50 disabled:cursor-default transition-colors"
            >
              Login as a guest
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
