import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  ChevronRight,
  Landmark,
  Phone,
  RotateCw,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UserRound,
  X,
} from 'lucide-react';
import type { SectorInfo, UserProfile } from '../types/trading';

export interface RocketPositionRow {
  id: string;
  instrumentId: string;
  symbol: string;
  qty: number;
  product: 'CNC' | 'MIS';
  avgPrice: number;
  livePrice: number;
  currency: '₹' | '$';
  pnl: number;
}

interface RocketPanelProps {
  topSectors: SectorInfo[];
  underperformingSectors: SectorInfo[];
  showArrows: boolean;
  onSelectSectorStock: (stockId: string) => void;
  onOpenSector: (sector: SectorInfo) => void;
  onOpenPositions: () => void;
  totalGain: number;
  totalGainPercent: number;
  positionsCount: number;
  positionRows?: RocketPositionRow[];
  currency?: '₹' | '$';
  onSquareOffAll?: () => void;
  boostFire?: boolean;
  compact?: boolean;
  onboardingMode: boolean;
  onSetOnboardingMode: (open: boolean) => void;
  onCompleteOnboarding: (profile: UserProfile) => void;
  onGuestLogin: () => void;
  userProfile: UserProfile | null;
  isDark?: boolean;
}

type StageNum = 1 | 2 | 3 | 4;

type CarouselSlide =
  | { kind: 'home' }
  | { kind: 'positions' }
  | {
      kind: 'sector';
      group: 'top' | 'weak';
      rank: number;
      sector: SectorInfo;
    };

const TOP_PALETTES: Array<{ left: [string, string, string]; right: [string, string, string]; stroke: string; line: string }> = [
  { left: ['#064E3B', '#059669', '#84CC16'], right: ['#047857', '#10B981', '#FACC15'], stroke: '#A7F3D0', line: '#FEF08A' },
  { left: ['#0C4A6E', '#0284C7', '#14B8A6'], right: ['#0369A1', '#06B6D4', '#34D399'], stroke: '#BAE6FD', line: '#99F6E4' },
  { left: ['#134E4A', '#0D9488', '#22C55E'], right: ['#0F766E', '#10B981', '#6EE7B7'], stroke: '#99F6E4', line: '#BBF7D0' },
  { left: ['#1E3A8A', '#2563EB', '#10B981'], right: ['#1D4ED8', '#0EA5E9', '#34D399'], stroke: '#BFDBFE', line: '#A7F3D0' },
];

const WEAK_PALETTES: Array<{ left: [string, string, string]; right: [string, string, string]; stroke: string; line: string }> = [
  { left: ['#4C0519', '#9F1239', '#EA580C'], right: ['#881337', '#E11D48', '#F59E0B'], stroke: '#FECDD3', line: '#FDE047' },
  { left: ['#581C87', '#9D174D', '#E11D48'], right: ['#701A75', '#BE123C', '#FB7185'], stroke: '#F5D0FE', line: '#FECDD3' },
  { left: ['#7C2D12', '#C2410C', '#DC2626'], right: ['#9A3412', '#E11D48', '#F97316'], stroke: '#FED7AA', line: '#FCA5A5' },
  { left: ['#3B0764', '#6B21A8', '#BE123C'], right: ['#4C1D95', '#86198F', '#E11D48'], stroke: '#E9D5FF', line: '#FBCFE8' },
];

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const INCOME_OPTS = ['< ₹5L', '₹5–10L', '₹10–25L', '> ₹25L'];
const EXP_OPTS = ['Beginner', '1–3 yrs', '3+ yrs'];

export const RocketPanel: React.FC<RocketPanelProps> = ({
  topSectors,
  underperformingSectors,
  showArrows,
  onSelectSectorStock,
  onOpenSector,
  totalGain,
  totalGainPercent,
  positionsCount,
  positionRows = [],
  currency = '₹',
  onSquareOffAll,
  boostFire = false,
  compact = false,
  onboardingMode,
  onSetOnboardingMode,
  onCompleteOnboarding,
  onGuestLogin,
  userProfile,
  isDark = false,
}) => {
  // Ordered priority slides: [0] Rocket Home/Onboarding -> [1..topCount] Top -> [topCount+1..topCount+weakCount] Weak -> [last] Positions list
  const { slides, topCount, weakCount, positionsSlideIdx } = useMemo(() => {
    const topSorted = [...topSectors].sort((a, b) => b.changePercent - a.changePercent);
    const weakSorted = [...underperformingSectors].sort((a, b) => a.changePercent - b.changePercent);
    const list: CarouselSlide[] = [
      { kind: 'home' },
      ...topSorted.map((sector, i): CarouselSlide => ({
        kind: 'sector',
        group: 'top',
        rank: i + 1,
        sector,
      })),
      ...weakSorted.map((sector, i): CarouselSlide => ({
        kind: 'sector',
        group: 'weak',
        rank: i + 1,
        sector,
      })),
      { kind: 'positions' },
    ];
    return {
      slides: list,
      topCount: topSorted.length,
      weakCount: weakSorted.length,
      positionsSlideIdx: list.length - 1,
    };
  }, [topSectors, underperformingSectors]);

  const totalSlides = slides.length;
  const [spinCount, setSpinCount] = useState(0);
  const [activeIdx, setActiveIdx] = useState(0);
  const [frontSlotIdx, setFrontSlotIdx] = useState(0);
  const [backSlotIdx, setBackSlotIdx] = useState(Math.min(1, totalSlides - 1));
  const dragStartX = useRef<number | null>(null);
  const didDragRef = useRef(false);
  const [dragAngleOffset, setDragAngleOffset] = useState(0);

  // Stage-wise inline onboarding state (lives directly inside the triangle!)
  const [activeModalStage, setActiveModalStage] = useState<StageNum | null>(null);
  const [completedStage, setCompletedStage] = useState<number>(
    userProfile?.kycComplete ? 4 : 0,
  );
  const [authMode, setAuthMode] = useState<'choose' | 'google' | 'phone' | 'otp'>('choose');
  const [authMethod, setAuthMethod] = useState<'google' | 'phone' | 'guest'>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [email, setEmail] = useState(userProfile?.email || '');
  const [fullName, setFullName] = useState(
    userProfile && userProfile.authMethod !== 'guest' ? userProfile.fullName : '',
  );
  const [pan, setPan] = useState(userProfile?.pan || '');
  const [dob, setDob] = useState(userProfile?.dob || '');
  const [bankAccount, setBankAccount] = useState(userProfile?.bankAccount || '');
  const [ifsc, setIfsc] = useState(userProfile?.ifsc || '');
  const [incomeRange, setIncomeRange] = useState('₹5–10L');
  const [experience, setExperience] = useState('1–3 yrs');
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shockwaveKey, setShockwaveKey] = useState(0);

  const safeActiveIdx = activeIdx < totalSlides ? activeIdx : 0;
  const activeSlide = slides[safeActiveIdx] ?? { kind: 'home' };
  const rotationDeg = spinCount * 180;
  const currentStage = Math.min(4, completedStage + 1) as StageNum;
  const showOnboardingStack = onboardingMode && safeActiveIdx === 0;

  // Continuous 3D half-turn flip putting target slide onto whichever physical face turns into view
  const rotateToSlot = (targetIdx: number, direction: 1 | -1 = 1) => {
    const normalized = ((targetIdx % totalSlides) + totalSlides) % totalSlides;
    if (normalized === safeActiveIdx) return;
    const nextSpin = spinCount + direction;
    if (Math.abs(nextSpin % 2) === 0) {
      setFrontSlotIdx(normalized);
    } else {
      setBackSlotIdx(normalized);
    }
    setActiveIdx(normalized);
    setSpinCount(nextSpin);
  };

  useEffect(() => {
    if (onboardingMode && safeActiveIdx !== 0) {
      const nextSpin = spinCount + 1;
      if (Math.abs(nextSpin % 2) === 0) {
        setFrontSlotIdx(0);
      } else {
        setBackSlotIdx(0);
      }
      setActiveIdx(0);
      setSpinCount(nextSpin);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onboardingMode]);

  const cycleTopPriority = () => {
    setActiveModalStage(null);
    if (topCount === 0) return;
    if (safeActiveIdx >= 1 && safeActiveIdx < topCount) {
      rotateToSlot(safeActiveIdx + 1, 1);
    } else if (safeActiveIdx === topCount) {
      rotateToSlot(0, 1);
    } else {
      rotateToSlot(1, 1);
    }
  };

  const cycleWeakPriority = () => {
    setActiveModalStage(null);
    const weakStart = topCount + 1;
    const weakEnd = topCount + weakCount;
    if (weakStart > weakEnd) return;
    if (safeActiveIdx >= weakStart && safeActiveIdx < weakEnd) {
      rotateToSlot(safeActiveIdx + 1, -1);
    } else if (safeActiveIdx === weakEnd) {
      rotateToSlot(0, -1);
    } else {
      rotateToSlot(weakStart, -1);
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (showOnboardingStack || activeModalStage !== null) return;
    dragStartX.current = e.clientX;
    didDragRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragStartX.current === null) return;
    const dx = e.clientX - dragStartX.current;
    if (Math.abs(dx) > 8) didDragRef.current = true;
    setDragAngleOffset(Math.max(-45, Math.min(45, dx * 0.45)));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (dragStartX.current === null) return;
    const dx = e.clientX - dragStartX.current;
    dragStartX.current = null;
    setDragAngleOffset(0);

    // Horizontal swipe direction selects its matching sector family:
    // drag right -> top-performing sectors; drag left -> underperforming sectors.
    if (dx > 36) {
      if (topCount === 0) return;
      const nextTopIdx =
        activeSlide.kind === 'sector' && activeSlide.group === 'top'
          ? safeActiveIdx === topCount
            ? 0
            : safeActiveIdx + 1
          : 1;
      rotateToSlot(nextTopIdx, 1);
    } else if (dx < -36) {
      if (weakCount === 0) return;
      const weakStart = topCount + 1;
      const weakEnd = topCount + weakCount;
      const nextWeakIdx =
        activeSlide.kind === 'sector' && activeSlide.group === 'weak'
          ? safeActiveIdx === weakEnd
            ? 0
            : safeActiveIdx + 1
          : weakStart;
      rotateToSlot(nextWeakIdx, -1);
    }
  };

  const buildSparklinePaths = (values: number[]) => {
    const safeVals = values.length > 1 ? values : [1, 1];
    const min = Math.min(...safeVals);
    const max = Math.max(...safeVals);
    const span = max - min || 1;
    const w = 136;
    const h = 42;
    const pad = 4;
    const pts = safeVals.map((v, i) => ({
      x: pad + (i / (safeVals.length - 1)) * (w - pad * 2),
      y: pad + (1 - (v - min) / span) * (h - pad * 2),
    }));
    const line = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L${pts[pts.length - 1].x.toFixed(1)},${h} L${pts[0].x.toFixed(1)},${h} Z`;
    return { line, area, last: pts[pts.length - 1] };
  };

  const triggerBlast = () => setShockwaveKey((k) => k + 1);

  const openStage = (s: StageNum) => {
    if (s > completedStage + 1) {
      setActiveModalStage((completedStage + 1) as StageNum);
    } else {
      setActiveModalStage(s);
    }
    setError(null);
    setAuthMode('choose');
  };

  const handleGoogleSelect = (name: string, mail: string) => {
    setAuthMethod('google');
    setFullName(name);
    setEmail(mail);
    setCompletedStage((c) => Math.max(c, 1));
    setError(null);
    triggerBlast();
    setActiveModalStage(2);
  };

  const handleVerifyOtp = () => {
    if (otp.replace(/\D/g, '').length < 4) {
      setError('Enter any 4 digits for OTP.');
      return;
    }
    setAuthMethod('phone');
    setCompletedStage((c) => Math.max(c, 1));
    setError(null);
    triggerBlast();
    setActiveModalStage(2);
  };

  const handlePanNext = () => {
    const cleanPan = pan.trim().toUpperCase();
    if (fullName.trim().length < 2) {
      setError('Enter your full name as per PAN.');
      return;
    }
    if (!PAN_REGEX.test(cleanPan)) {
      setError('Enter valid PAN (e.g. ABCDE1234F).');
      return;
    }
    if (dob.trim().length < 6) {
      setError('Enter DOB (DD/MM/YYYY).');
      return;
    }
    setPan(cleanPan);
    setCompletedStage((c) => Math.max(c, 2));
    setError(null);
    triggerBlast();
    setActiveModalStage(3);
  };

  const handleKycNext = () => {
    if (!email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (bankAccount.replace(/\D/g, '').length < 8) {
      setError('Enter valid bank account number.');
      return;
    }
    if (ifsc.trim().length < 6) {
      setError('Enter valid IFSC code.');
      return;
    }
    setCompletedStage((c) => Math.max(c, 3));
    setError(null);
    triggerBlast();
    setActiveModalStage(4);
  };

  const handleLaunch = () => {
    if (!acceptedTerms) {
      setError('Confirm declaration to launch.');
      return;
    }
    setCompletedStage(4);
    setActiveModalStage(null);
    setError(null);
    triggerBlast();
    onCompleteOnboarding({
      authMethod,
      fullName: fullName.trim() || 'Ace Investor',
      email: email.trim(),
      phone: phone.trim(),
      pan: pan.trim().toUpperCase(),
      dob: dob.trim(),
      bankAccount: bankAccount.trim(),
      ifsc: ifsc.trim().toUpperCase(),
      incomeRange,
      experience,
      nominee: '',
      kycComplete: true,
    });
  };

  // Render the default Rocket Home / Inline 4-stage Onboarding face
  const renderRocketHomeFace = (faceKey: 'front' | 'back') => {
    const showStack = onboardingMode;
    const wingLeftId = `wingLeft_${faceKey}`;
    const wingRightId = `wingRight_${faceKey}`;
    const fuelId = `fuelShimmer_${faceKey}`;
    const clipId = `rocketClip_${faceKey}`;

    const gainPos = totalGain >= 0;
    const gainSpark = gainPos
      ? [18, 22, 20, 26, 25, 31, 34, 38]
      : [34, 31, 32, 26, 27, 21, 18, 14];
    const gainPaths = buildSparklinePaths(gainSpark);

    return (
      <div className="relative w-full h-full flex items-center justify-center">
        <svg
          viewBox="0 0 320 356"
          className="w-full h-full drop-shadow-[0_16px_26px_rgba(13,14,18,0.22)]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id={wingLeftId} x1="160" y1="6" x2="20" y2="338" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={showStack ? '#1E1B4B' : gainPos ? '#064E3B' : '#4C0519'} />
              <stop offset="50%" stopColor={showStack ? '#8E2E42' : gainPos ? '#047857' : '#9F1239'} />
              <stop offset="100%" stopColor={showStack ? '#EA580C' : gainPos ? '#10B981' : '#EA580C'} />
            </linearGradient>
            <linearGradient id={wingRightId} x1="160" y1="6" x2="300" y2="338" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={showStack ? '#312E81' : gainPos ? '#065F46' : '#881337'} />
              <stop offset="52%" stopColor={showStack ? '#6B0F33' : gainPos ? '#10B981' : '#E11D48'} />
              <stop offset="100%" stopColor={showStack ? '#D97706' : gainPos ? '#84CC16' : '#F59E0B'} />
            </linearGradient>
            <linearGradient id={`gainArea_${faceKey}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={gainPos ? '#FEF08A' : '#FECDD3'} stopOpacity="0.46" />
              <stop offset="100%" stopColor={gainPos ? '#FEF08A' : '#FECDD3'} stopOpacity="0" />
            </linearGradient>
            <linearGradient id={fuelId} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.45" />
              <stop offset="35%" stopColor="#F97316" stopOpacity="0.35" />
              <stop offset="70%" stopColor="#EC4899" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#FACC15" stopOpacity="0.5" />
            </linearGradient>
            <clipPath id={clipId}>
              <polygon points="160,4 10,308 106,264 160,348 214,264 310,308" />
            </clipPath>
          </defs>

          <polygon
            points="160,4 10,308 106,264 160,348"
            fill={`url(#${wingLeftId})`}
            onClick={() => !showStack && !didDragRef.current && rotateToSlot(positionsSlideIdx, 1)}
            className={!showStack ? 'cursor-pointer' : ''}
          />
          <polygon
            points="160,4 310,308 214,264 160,348"
            fill={`url(#${wingRightId})`}
            onClick={() => !showStack && !didDragRef.current && rotateToSlot(positionsSlideIdx, 1)}
            className={!showStack ? 'cursor-pointer' : ''}
          />

          <g clipPath={`url(#${clipId})`}>
            {showStack && (
              <rect
                x="0"
                y={348 - (Math.max(1, completedStage) / 4) * 326}
                width="320"
                height="352"
                fill={`url(#${fuelId})`}
                className="transition-all duration-700 ease-out"
              />
            )}
            <rect
              x="-80"
              y="0"
              width="66"
              height="364"
              fill="#FFFFFF"
              opacity={showStack ? '0.12' : '0.22'}
              className="animate-sheen-sweep"
            />
          </g>

          <line
            x1="160"
            y1="4"
            x2="160"
            y2="348"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            opacity="0.45"
          />

          <polygon
            points="160,4 10,308 106,264 160,348 214,264 310,308"
            fill="none"
            stroke={showStack ? '#FBBF24' : gainPos ? '#A7F3D0' : '#FECDD3'}
            strokeWidth="1.6"
            strokeOpacity="0.72"
          />
        </svg>

        {showStack ? (
          <div className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-end pb-[26%] px-2">
            <button
              type="button"
              onClick={() => onSetOnboardingMode(false)}
              className="mb-1 text-[7.5px] font-bold tracking-wider uppercase text-white/90 hover:text-white bg-black/30 backdrop-blur-xs px-2 py-[2px] rounded-full cursor-pointer transition-colors whitespace-nowrap"
            >
              Skip to Rocket
            </button>

            <button
              type="button"
              onClick={() => openStage(4)}
              className={`w-[34%] min-w-[78px] ${
                compact ? 'h-[22px] mb-1 text-[8px]' : 'h-[28px] mb-1.5 text-[9.5px]'
              } px-1.5 rounded-full flex items-center justify-center gap-1 font-extrabold text-white transition-all cursor-pointer active:scale-95 shadow-md ${
                completedStage >= 4
                  ? 'bg-gradient-to-r from-[#16A34A] to-[#059669]'
                  : currentStage === 4
                  ? 'bg-gradient-to-r from-[#F59E0B] via-[#EA580C] to-[#E11D48] animate-stage-glow'
                  : 'bg-gradient-to-r from-[#F59E0B]/75 to-[#E11D48]/75 opacity-85'
              }`}
            >
              <Sparkles className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">4. Launch</span>
            </button>

            <button
              type="button"
              onClick={() => openStage(3)}
              className={`w-[45%] min-w-[104px] ${
                compact ? 'h-[24px] mb-1 text-[8.5px]' : 'h-[31px] mb-1.5 text-[10px]'
              } px-2 rounded-full flex items-center justify-center gap-1 font-bold text-white transition-all cursor-pointer active:scale-95 shadow-md ${
                completedStage >= 3
                  ? 'bg-gradient-to-r from-[#16A34A] to-[#0D9488]'
                  : currentStage === 3
                  ? 'bg-gradient-to-r from-[#6366F1] via-[#8B5CF6] to-[#EC4899] animate-stage-glow'
                  : 'bg-gradient-to-r from-[#4F46E5]/85 to-[#7C3AED]/85 opacity-85 hover:opacity-100'
              }`}
            >
              {completedStage >= 3 ? (
                <Check className="w-3 h-3 shrink-0 stroke-[3]" />
              ) : (
                <Landmark className="w-3 h-3 shrink-0" />
              )}
              <span className="truncate">3. Bank &amp; KYC</span>
            </button>

            <button
              type="button"
              onClick={() => openStage(2)}
              className={`w-[56%] min-w-[128px] ${
                compact ? 'h-[26px] mb-1 text-[8.5px]' : 'h-[34px] mb-1.5 text-[10.5px]'
              } px-2 rounded-full flex items-center justify-center gap-1 font-bold text-white transition-all cursor-pointer active:scale-95 shadow-md ${
                completedStage >= 2
                  ? 'bg-gradient-to-r from-[#16A34A] to-[#10B981]'
                  : currentStage === 2
                  ? 'bg-gradient-to-r from-[#E11D48] via-[#F97316] to-[#F59E0B] animate-stage-glow'
                  : 'bg-gradient-to-r from-[#BE123C]/90 to-[#EA580C]/90 opacity-90 hover:opacity-100'
              }`}
            >
              {completedStage >= 2 ? (
                <Check className="w-3 h-3 shrink-0 stroke-[3]" />
              ) : (
                <ShieldCheck className="w-3 h-3 shrink-0" />
              )}
              <span className="truncate">
                {completedStage >= 2 && pan ? `PAN: ${pan}` : '2. PAN & DOB'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => openStage(1)}
              className={`w-[68%] min-w-[154px] ${
                compact ? 'h-[28px] text-[8.5px]' : 'h-[38px] text-[10.5px]'
              } px-2.5 rounded-full flex items-center justify-center gap-1 font-extrabold text-white transition-all cursor-pointer active:scale-95 shadow-lg ${
                completedStage >= 1
                  ? 'bg-gradient-to-r from-[#15803D] to-[#059669]'
                  : 'bg-gradient-to-r from-[#0F766E] via-[#059669] to-[#2563EB] animate-stage-glow'
              }`}
            >
              {completedStage >= 1 ? (
                <>
                  <Check className="w-3 h-3 stroke-[3] shrink-0" />
                  <span className="truncate">
                    {authMethod === 'google' ? email || 'Google Verified' : `+91 ${phone}`}
                  </span>
                </>
              ) : (
                <>
                  <Phone className="w-3 h-3 shrink-0" />
                  <span className="truncate">1. Google · Phone · Guest</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => !didDragRef.current && rotateToSlot(positionsSlideIdx, 1)}
            className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-end pb-[24%] px-3 text-center cursor-pointer active:scale-97 transition-transform"
            aria-label="Flip triangle to inspect open positions row-wise"
          >
            <span className="inline-flex items-center gap-1 px-2.5 py-[2px] rounded-full bg-black/30 backdrop-blur-xs text-white text-[8px] font-extrabold uppercase tracking-wider mb-1">
              {gainPos ? (
                <TrendingUp className="w-2.5 h-2.5 text-[#86EFAC]" />
              ) : (
                <TrendingDown className="w-2.5 h-2.5 text-[#FCA5A5]" />
              )}
              <span>Total Gain</span>
            </span>

            <div className="text-[22px] font-extrabold font-mono tabular-nums text-white leading-none drop-shadow-sm mt-0.5">
              {gainPos ? '+' : '-'}
              {currency}
              {Math.abs(totalGain).toLocaleString('en-IN', {
                maximumFractionDigits: currency === '$' ? 2 : 0,
              })}
            </div>

            <span
              className="mt-1.5 px-2.5 py-[2px] rounded-full text-[9.5px] font-extrabold font-mono tabular-nums bg-black/28"
              style={{ color: gainPos ? '#FEF08A' : '#FECDD3' }}
            >
              {gainPos ? '+' : ''}
              {totalGainPercent.toFixed(2)}%
            </span>

            <svg viewBox="0 0 136 42" className="w-[132px] h-[34px] mt-1.5 overflow-visible">
              <path d={gainPaths.area} fill={`url(#gainArea_${faceKey})`} />
              <path
                d={gainPaths.line}
                fill="none"
                stroke={gainPos ? '#FEF08A' : '#FECDD3'}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx={gainPaths.last.x}
                cy={gainPaths.last.y}
                r="3.4"
                fill="#FFFFFF"
                stroke={gainPos ? '#FEF08A' : '#FECDD3'}
                strokeWidth="1.5"
              />
            </svg>

            <span className="inline-flex items-center gap-1 text-[8.5px] font-semibold text-white/90 mt-1">
              <RotateCw className="w-2.5 h-2.5" />
              <span>
                {positionsCount} {positionsCount === 1 ? 'Holding' : 'Holdings'} · Tap to flip
              </span>
            </span>
          </button>
        )}
      </div>
    );
  };

  // Render the flipped Positions List face strictly inside the triangle silhouette
  const renderPositionsFace = (faceKey: 'front' | 'back') => {
    const gainPos = totalGain >= 0;
    const pLeftId = `posLeft_${faceKey}`;
    const pRightId = `posRight_${faceKey}`;

    return (
      <div className="relative w-full h-full flex items-center justify-center">
        <svg
          viewBox="0 0 320 356"
          className="w-full h-full drop-shadow-[0_16px_26px_rgba(13,14,18,0.26)]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id={pLeftId} x1="160" y1="6" x2="20" y2="338" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="55%" stopColor={gainPos ? '#064E3B' : '#4C0519'} />
              <stop offset="100%" stopColor={gainPos ? '#059669' : '#9F1239'} />
            </linearGradient>
            <linearGradient id={pRightId} x1="160" y1="6" x2="300" y2="338" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="55%" stopColor={gainPos ? '#065F46' : '#881337'} />
              <stop offset="100%" stopColor={gainPos ? '#047857' : '#BE123C'} />
            </linearGradient>
          </defs>
          <polygon points="160,4 10,308 106,264 160,348" fill={`url(#${pLeftId})`} />
          <polygon points="160,4 310,308 214,264 160,348" fill={`url(#${pRightId})`} />
          <line x1="160" y1="4" x2="160" y2="348" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.22" />
          <polygon
            points="160,4 10,308 106,264 160,348 214,264 310,308"
            fill="none"
            stroke={gainPos ? '#6EE7B7' : '#FDA4AF'}
            strokeWidth="1.5"
            strokeOpacity="0.72"
          />
        </svg>

        {/* Row-wise Positions List tucked cleanly inside the triangle walls */}
        <div className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-end pb-[24%] px-2 text-center">
          <button
            type="button"
            onClick={() => rotateToSlot(0, -1)}
            className="inline-flex items-center gap-1 px-2 py-[2px] rounded-full bg-black/38 hover:bg-black/55 text-white text-[8px] font-extrabold uppercase tracking-wider mb-1 cursor-pointer transition-colors"
            aria-label="Flip back to total gain"
          >
            <RotateCw className="w-2.5 h-2.5" />
            <span>Back · {positionsCount} Open</span>
          </button>

          <div
            className={`text-[13px] font-extrabold font-mono tabular-nums leading-none mb-1.5 ${
              gainPos ? 'text-[#86EFAC]' : 'text-[#FECDD3]'
            }`}
          >
            {gainPos ? '+' : '-'}
            {currency}
            {Math.abs(totalGain).toLocaleString('en-IN', {
              maximumFractionDigits: currency === '$' ? 2 : 0,
            })}
          </div>

          <div className="w-[70%] max-w-[218px] max-h-[118px] overflow-y-auto no-scrollbar space-y-1 px-0.5">
            {positionRows.length === 0 ? (
              <div className="rounded-lg bg-black/28 px-2 py-3 text-[9px] font-semibold text-white/85">
                No open positions yet
              </div>
            ) : (
              positionRows.map((row) => {
                const up = row.pnl >= 0;
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => !didDragRef.current && onSelectSectorStock(row.instrumentId)}
                    className="w-full rounded-lg bg-black/36 hover:bg-black/55 border border-white/15 px-2 py-1 flex items-center justify-between gap-1 text-left cursor-pointer transition-colors active:scale-97"
                  >
                    <div className="min-w-0 leading-tight">
                      <div className="text-[9.5px] font-extrabold text-white truncate">
                        {row.symbol}
                      </div>
                      <div className="text-[7.5px] font-mono text-white/75">
                        {row.qty > 0 ? `+${row.qty}` : row.qty} · {row.product}
                      </div>
                    </div>
                    <div
                      className={`text-[9.5px] font-extrabold font-mono tabular-nums shrink-0 ${
                        up ? 'text-[#86EFAC]' : 'text-[#FDA4AF]'
                      }`}
                    >
                      {up ? '+' : '-'}
                      {row.currency}
                      {Math.abs(row.pnl).toFixed(row.currency === '$' ? 2 : 0)}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {positionRows.length > 0 && onSquareOffAll && (
            <button
              type="button"
              onClick={() => {
                onSquareOffAll();
                rotateToSlot(0, -1);
              }}
              className="mt-1.5 px-2.5 py-[2.5px] rounded-full bg-[#E11D48]/90 hover:bg-[#BE123C] text-white text-[8px] font-extrabold cursor-pointer transition-colors shadow-xs"
            >
              Exit All
            </button>
          )}
        </div>
      </div>
    );
  };

  // Render ONE dedicated priority sector strictly inside the folded paper-plane rocket silhouette
  const renderSectorTriangle = (
    slide: Extract<CarouselSlide, { kind: 'sector' }>,
    faceKey: 'front' | 'back',
    slotIdx: number,
  ) => {
    const isTop = slide.group === 'top';
    const paletteList = isTop ? TOP_PALETTES : WEAK_PALETTES;
    const palette = paletteList[(slide.rank - 1) % paletteList.length];
    const sec = slide.sector;
    const pos = sec.changePercent >= 0;
    const spark = buildSparklinePaths(sec.sparkline);
    const groupSize = isTop ? topCount : totalSlides - 1 - topCount;
    const nextIsSameGroup = slide.rank < groupSize;

    const wingLeftId = `secLeft_${faceKey}`;
    const wingRightId = `secRight_${faceKey}`;
    const clipId = `secClip_${faceKey}`;
    const areaId = `secArea_${faceKey}`;

    return (
      <div className="relative w-full h-full flex items-center justify-center">
        <svg
          viewBox="0 0 320 356"
          className="w-full h-full drop-shadow-[0_14px_26px_rgba(13,14,18,0.2)]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id={wingLeftId} x1="160" y1="4" x2="18" y2="338" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={palette.left[0]} />
              <stop offset="52%" stopColor={palette.left[1]} />
              <stop offset="100%" stopColor={palette.left[2]} />
            </linearGradient>
            <linearGradient id={wingRightId} x1="160" y1="4" x2="302" y2="338" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={palette.right[0]} />
              <stop offset="52%" stopColor={palette.right[1]} />
              <stop offset="100%" stopColor={palette.right[2]} />
            </linearGradient>
            <linearGradient id={areaId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={palette.line} stopOpacity="0.48" />
              <stop offset="100%" stopColor={palette.line} stopOpacity="0" />
            </linearGradient>
            <clipPath id={clipId}>
              <polygon points="160,4 10,308 106,264 160,348 214,264 310,308" />
            </clipPath>
          </defs>

          <polygon points="160,4 10,308 106,264 160,348" fill={`url(#${wingLeftId})`} />
          <polygon points="160,4 310,308 214,264 160,348" fill={`url(#${wingRightId})`} />

          <g clipPath={`url(#${clipId})`}>
            <rect
              x="-80"
              y="0"
              width="66"
              height="364"
              fill="#FFFFFF"
              opacity="0.16"
              className="animate-sheen-sweep"
            />
          </g>

          <line x1="160" y1="4" x2="160" y2="348" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.4" />
          <polygon
            points="160,4 10,308 106,264 160,348 214,264 310,308"
            fill="none"
            stroke={palette.stroke}
            strokeWidth="1.5"
            strokeOpacity="0.72"
          />
        </svg>

        {/* Single dedicated priority sector centered strictly inside the sloped triangle walls — tap anywhere to open full sorted list */}
        <button
          type="button"
          onClick={() => !didDragRef.current && onOpenSector(sec)}
          className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-end pb-[24%] px-3 text-center cursor-pointer active:scale-97 transition-transform"
          aria-label={`Open ${sec.name} stocks sorted by gain`}
        >
          {/* Priority Rank Badge tucked below nose cone */}
          <span className="inline-flex items-center gap-0.5 px-2 py-[1.5px] rounded-full bg-black/30 backdrop-blur-xs text-white text-[8px] font-extrabold uppercase tracking-wider mb-1">
            {isTop ? (
              <TrendingUp className="w-2.5 h-2.5 text-[#86EFAC]" />
            ) : (
              <TrendingDown className="w-2.5 h-2.5 text-[#FCA5A5]" />
            )}
            <span>
              #{slide.rank} {isTop ? 'Top' : 'Weak'}
            </span>
          </span>

          {/* Sector Name */}
          <div className="text-[13.5px] font-extrabold text-white leading-tight drop-shadow-xs max-w-[122px] truncate">
            {sec.name.replace('Nifty ', '')}
          </div>

          {/* Bold % Change */}
          <div
            className="text-[20px] font-extrabold font-mono tabular-nums leading-none mt-0.5 drop-shadow-sm"
            style={{ color: palette.line }}
          >
            {pos ? '+' : ''}
            {sec.changePercent.toFixed(2)}%
          </div>

          {/* Area Sparkline inside widest belly of triangle */}
          <svg viewBox="0 0 136 42" className="w-[116px] h-[30px] mt-1.5 overflow-visible">
            <path d={spark.area} fill={`url(#${areaId})`} />
            <path
              d={spark.line}
              fill="none"
              stroke={palette.line}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx={spark.last.x} cy={spark.last.y} r="3.4" fill="#FFFFFF" stroke={palette.line} strokeWidth="1.5" />
          </svg>

          {/* Advances · Declines */}
          <div className="text-[8.5px] font-mono tabular-nums font-bold text-white/95 mt-1">
            {sec.advances} Adv · {sec.declines} Dec
          </div>
          <div className="text-[7.5px] font-semibold text-white/80 mt-0.5">
            Tap to view stocks
          </div>
        </button>
      </div>
    );
  };

  const renderFaceContent = (slotIdx: number, faceKey: 'front' | 'back') => {
    const slide = slides[slotIdx] ?? { kind: 'home' };
    if (slide.kind === 'home') {
      return renderRocketHomeFace(faceKey);
    }
    if (slide.kind === 'positions') {
      return renderPositionsFace(faceKey);
    }
    return renderSectorTriangle(slide, faceKey, slotIdx);
  };

  const activeIsWeak = activeSlide.kind === 'sector' && activeSlide.group === 'weak';
  const activeIsTop = activeSlide.kind === 'sector' && activeSlide.group === 'top';

  return (
    <div className="relative w-full h-full flex items-end justify-center select-none min-h-0">
      {/* Left curved label: Underperforming sectors — cycles Weak #1 -> #N -> Home */}
      <button
        type="button"
        onClick={cycleWeakPriority}
        className={`absolute left-2.5 z-30 flex flex-col items-start transition-all duration-200 cursor-pointer group min-h-[44px] justify-center ${
          showArrows ? 'top-[25%]' : 'top-[32%]'
        } ${activeIsWeak ? 'opacity-100 scale-105' : 'opacity-90 hover:opacity-100'}`}
        aria-label="Rotate rocket to next underperforming sector"
      >
        {showArrows && (
          <svg
            viewBox="0 0 86 44"
            className={`w-[46px] h-[24px] mb-0.5 transition-colors ${
              isDark
                ? 'text-slate-400/70 group-hover:text-[#FB7185]'
                : 'text-[#B4B6C0] group-hover:text-[#E11D48]'
            }`}
            fill="none"
          >
            <path
              d="M78 38 C32 42, -2 24, 24 8"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <path
              d="M14 7 L25 7 L22 18"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
        <span
          className={`text-[8.5px] font-bold tracking-tight leading-[1.15] text-left transition-colors ${
            activeIsWeak
              ? isDark
                ? 'text-[#FB7185]'
                : 'text-[#E11D48]'
              : isDark
              ? 'text-slate-200'
              : 'text-[#18181B]'
          }`}
        >
          Underperforming
          <br />
          sectors
          {activeIsWeak && activeSlide.kind === 'sector' && (
            <span className="ml-1 font-mono text-[8px]">#{activeSlide.rank}</span>
          )}
        </span>
      </button>

      {/* Right curved label: Top performing sectors — cycles Top #1 -> #N -> Home */}
      <button
        type="button"
        onClick={cycleTopPriority}
        className={`absolute right-2.5 z-30 flex flex-col items-end transition-all duration-200 cursor-pointer group min-h-[44px] justify-center ${
          showArrows ? 'top-[25%]' : 'top-[32%]'
        } ${activeIsTop ? 'opacity-100 scale-105' : 'opacity-90 hover:opacity-100'}`}
        aria-label="Rotate rocket to next top performing sector"
      >
        {showArrows && (
          <svg
            viewBox="0 0 86 44"
            className={`w-[46px] h-[24px] mb-0.5 transition-colors ${
              isDark
                ? 'text-slate-400/70 group-hover:text-[#4ADE80]'
                : 'text-[#B4B6C0] group-hover:text-[#15803D]'
            }`}
            fill="none"
          >
            <path
              d="M8 38 C54 42, 88 24, 62 8"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <path
              d="M72 7 L61 7 L64 18"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
        <span
          className={`text-[8.5px] font-bold tracking-tight leading-[1.15] text-right transition-colors ${
            activeIsTop
              ? isDark
                ? 'text-[#4ADE80]'
                : 'text-[#15803D]'
              : isDark
              ? 'text-slate-200'
              : 'text-[#18181B]'
          }`}
        >
          Top performing
          <br />
          sectors
          {activeIsTop && activeSlide.kind === 'sector' && (
            <span className="ml-1 font-mono text-[8px]">#{activeSlide.rank}</span>
          )}
        </span>
      </button>

      {/* Central Continuous 3D Rotating Rocket Triangle Carousel */}
      <div
        className="rocket-perspective relative w-full h-full flex flex-col items-center justify-end touch-pan-y cursor-grab active:cursor-grabbing min-h-0"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {shockwaveKey > 0 && (
          <span
            key={shockwaveKey}
            className="pointer-events-none absolute left-1/2 top-[56%] w-40 h-40 rounded-full border-2 border-white/60 animate-shockwave"
          />
        )}

        <div className="animate-rocket-hover relative h-full flex items-end justify-center pb-0">
          {/* Volumetric billowing smoke plume directly below triangle base (pure cool mist, NO fire) */}
          <div
            className={`pointer-events-none absolute left-1/2 bottom-1 -translate-x-1/2 w-44 h-20 z-0 transition-transform duration-300 ${
              boostFire ? 'scale-125' : 'scale-100'
            }`}
            aria-hidden="true"
          >
            {/* Soft contact mist anchor right under the apex */}
            <span
              className="absolute left-1/2 top-0 -translate-x-1/2 w-16 h-6 rounded-full blur-[6px]"
              style={{
                background: isDark
                  ? 'radial-gradient(ellipse at center, rgba(226,232,240,0.62) 0%, rgba(148,163,184,0.28) 55%, transparent 100%)'
                  : 'radial-gradient(ellipse at center, rgba(100,108,122,0.52) 0%, rgba(140,148,162,0.26) 55%, transparent 100%)',
              }}
            />
            <span
              className="animate-smoke-1 absolute left-1/2 top-0 w-11 h-8 rounded-full blur-[5px]"
              style={{
                background: isDark
                  ? 'radial-gradient(circle at 45% 40%, rgba(248,250,252,0.82) 0%, rgba(203,213,225,0.45) 55%, transparent 100%)'
                  : 'radial-gradient(circle at 45% 40%, rgba(255,255,255,0.88) 0%, rgba(116,124,138,0.56) 52%, transparent 100%)',
              }}
            />
            <span
              className="animate-smoke-2 absolute left-1/2 top-0.5 w-10 h-8 rounded-full blur-[6px]"
              style={{
                background: isDark
                  ? 'radial-gradient(circle at 55% 45%, rgba(226,232,240,0.74) 0%, rgba(148,163,184,0.38) 58%, transparent 100%)'
                  : 'radial-gradient(circle at 55% 45%, rgba(241,245,249,0.82) 0%, rgba(107,114,128,0.50) 56%, transparent 100%)',
              }}
            />
            <span
              className="animate-smoke-3 absolute left-1/2 top-0.5 w-10 h-8 rounded-full blur-[6px]"
              style={{
                background: isDark
                  ? 'radial-gradient(circle at 45% 45%, rgba(226,232,240,0.74) 0%, rgba(148,163,184,0.38) 58%, transparent 100%)'
                  : 'radial-gradient(circle at 45% 45%, rgba(241,245,249,0.82) 0%, rgba(107,114,128,0.50) 56%, transparent 100%)',
              }}
            />
            <span
              className="animate-smoke-4 absolute left-1/2 top-0 w-12 h-9 rounded-full blur-[7px]"
              style={{
                background: isDark
                  ? 'radial-gradient(circle at 50% 42%, rgba(255,255,255,0.76) 0%, rgba(148,163,184,0.32) 60%, transparent 100%)'
                  : 'radial-gradient(circle at 50% 42%, rgba(255,255,255,0.84) 0%, rgba(124,132,146,0.48) 58%, transparent 100%)',
              }}
            />
            <span
              className="animate-smoke-5 absolute left-1/2 top-1 w-9 h-7 rounded-full blur-[5px]"
              style={{
                background: isDark
                  ? 'radial-gradient(circle at 50% 40%, rgba(203,213,225,0.68) 0%, rgba(100,116,139,0.30) 60%, transparent 100%)'
                  : 'radial-gradient(circle at 50% 40%, rgba(148,156,168,0.58) 0%, rgba(107,114,128,0.28) 62%, transparent 100%)',
              }}
            />
            <span
              className="animate-smoke-6 absolute left-1/2 top-1 w-9 h-7 rounded-full blur-[5px]"
              style={{
                background: isDark
                  ? 'radial-gradient(circle at 50% 40%, rgba(203,213,225,0.68) 0%, rgba(100,116,139,0.30) 60%, transparent 100%)'
                  : 'radial-gradient(circle at 50% 40%, rgba(148,156,168,0.58) 0%, rgba(107,114,128,0.28) 62%, transparent 100%)',
              }}
            />
            <span
              className="animate-smoke-7 absolute left-1/2 top-0.5 w-8 h-6 rounded-full blur-[5px]"
              style={{
                background: isDark
                  ? 'radial-gradient(circle at 50% 45%, rgba(248,250,252,0.64) 0%, rgba(148,163,184,0.26) 60%, transparent 100%)'
                  : 'radial-gradient(circle at 50% 45%, rgba(100,108,122,0.50) 0%, rgba(148,156,168,0.24) 64%, transparent 100%)',
              }}
            />
          </div>

          <div
            className={`rocket-3d-stage relative z-10 h-full aspect-[320/356] ${
              compact ? 'max-h-[312px] max-w-[280px]' : 'max-h-[420px] max-w-[378px]'
            }`}
            style={{
              transform: `rotateY(${rotationDeg + dragAngleOffset}deg)`,
            }}
          >
            {/* Physical Face A (0 deg mod 360) */}
            <div className="rocket-backface-hidden absolute inset-0 flex items-center justify-center">
              {renderFaceContent(frontSlotIdx, 'front')}
            </div>

            {/* Physical Face B (180 deg mod 360) */}
            <div
              className="rocket-backface-hidden absolute inset-0 flex items-center justify-center"
              style={{ transform: 'rotateY(180deg)' }}
            >
              {renderFaceContent(backSlotIdx, 'back')}
            </div>
          </div>
        </div>
      </div>


      {/* IN-PLACE INLINE STAGE EDITOR — pops smoothly right over the triangle (NOT a separate page!) */}
      {activeModalStage !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px] animate-fade-in">
          <div className="w-full max-w-[344px] rounded-[24px] bg-[#FAFBF2] border border-black/10 shadow-2xl overflow-hidden animate-screen-enter">
            {/* Vibrant Stage Header Bar */}
            <div
              className={`px-4 py-3 text-white flex items-center justify-between ${
                activeModalStage === 1
                  ? 'bg-gradient-to-r from-[#0F766E] via-[#059669] to-[#2563EB]'
                  : activeModalStage === 2
                  ? 'bg-gradient-to-r from-[#E11D48] via-[#F97316] to-[#F59E0B]'
                  : activeModalStage === 3
                  ? 'bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#EC4899]'
                  : 'bg-gradient-to-r from-[#F59E0B] via-[#EA580C] to-[#8E2E42]'
              }`}
            >
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-white/80">
                  Rocket Stage {activeModalStage} of 4
                </div>
                <div className="text-[15px] font-extrabold leading-tight">
                  {activeModalStage === 1
                    ? 'Sign In to Board'
                    : activeModalStage === 2
                    ? 'PAN Verification'
                    : activeModalStage === 3
                    ? 'Bank & KYC Details'
                    : 'Ready for Liftoff'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModalStage(null)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer"
                aria-label="Close stage editor"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              {/* STAGE 1 CONTENT */}
              {activeModalStage === 1 && authMode === 'choose' && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setAuthMode('google')}
                    className="w-full h-11 rounded-xl bg-white border border-black/15 hover:bg-neutral-50 flex items-center justify-center gap-2.5 text-[13px] font-semibold text-[#0D0E12] shadow-xs cursor-pointer"
                  >
                    <svg viewBox="0 0 24 24" className="w-4.5 h-4.5">
                      <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                      <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
                      <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z" />
                      <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                    </svg>
                    <span>Continue with Google</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAuthMode('phone')}
                    className="w-full h-11 rounded-xl bg-[#0D0E12] text-white text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Continue with Phone No</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveModalStage(null);
                      onGuestLogin();
                    }}
                    className="w-full h-10 rounded-xl bg-[#EDEFD9] border border-black/10 text-[#0D0E12] text-[12.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserRound className="w-3.5 h-3.5 text-[#8E2E42]" />
                    <span>Login as Guest</span>
                  </button>
                </div>
              )}

              {activeModalStage === 1 && authMode === 'google' && (
                <div className="space-y-2">
                  {[
                    { name: 'Khushal J.', email: 'jkhushal186@gmail.com', init: 'KJ' },
                    { name: 'Ace Demo', email: 'demo@aceit.app', init: 'AD' },
                  ].map((acct) => (
                    <button
                      key={acct.email}
                      type="button"
                      onClick={() => handleGoogleSelect(acct.name, acct.email)}
                      className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-white border border-black/10 text-left hover:bg-[#EDEFD9]/60 cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-full bg-[#6B0F33] text-white text-[11px] font-bold flex items-center justify-center">
                        {acct.init}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[12.5px] font-bold text-[#0D0E12] truncate">{acct.name}</div>
                        <div className="text-[10.5px] text-[#6B7280] truncate">{acct.email}</div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#6B7280]" />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setAuthMode('choose')}
                    className="w-full text-[11px] font-semibold text-[#6B7280] pt-1 cursor-pointer"
                  >
                    Back
                  </button>
                </div>
              )}

              {activeModalStage === 1 && authMode === 'phone' && (
                <div className="space-y-2.5">
                  <div className="flex items-center h-11 rounded-xl border border-black/15 bg-white px-3 gap-2">
                    <span className="font-mono font-bold text-[13px] pr-2 border-r border-black/10">+91</span>
                    <input
                      type="tel"
                      maxLength={10}
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value.replace(/\D/g, ''));
                        setError(null);
                      }}
                      placeholder="9876543210"
                      className="w-full bg-transparent font-mono font-bold text-[14px] outline-none"
                    />
                  </div>
                  {error && <p className="text-[11px] text-[#DC2626]">{error}</p>}
                  <button
                    type="button"
                    onClick={() => {
                      if (phone.length !== 10) {
                        setError('Enter 10-digit mobile number.');
                        return;
                      }
                      setError(null);
                      setAuthMode('otp');
                    }}
                    className="w-full h-10 rounded-xl bg-[#059669] text-white font-bold text-[13px] cursor-pointer"
                  >
                    Send OTP
                  </button>
                </div>
              )}

              {activeModalStage === 1 && authMode === 'otp' && (
                <div className="space-y-2.5">
                  <p className="text-[11px] text-[#6B7280]">Enter 4-digit OTP for +91 {phone}</p>
                  <input
                    type="tel"
                    maxLength={4}
                    value={otp}
                    onChange={(e) => {
                      setOtp(e.target.value.replace(/\D/g, ''));
                      setError(null);
                    }}
                    placeholder="• • • •"
                    className="w-full h-11 rounded-xl border border-black/15 bg-white text-center font-mono font-bold text-[18px] tracking-[0.5em] outline-none"
                  />
                  {error && <p className="text-[11px] text-[#DC2626]">{error}</p>}
                  <button
                    type="button"
                    onClick={handleVerifyOtp}
                    className="w-full h-10 rounded-xl bg-[#15803D] text-white font-bold text-[13px] cursor-pointer"
                  >
                    Verify &amp; Fuel Stage 2
                  </button>
                </div>
              )}

              {/* STAGE 2 CONTENT — PAN */}
              {activeModalStage === 2 && (
                <div className="space-y-2.5">
                  <div className="flex justify-end -mt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setFullName(fullName || 'Khushal Jain');
                        setPan('ABCDE1234F');
                        setDob('14/08/1996');
                        setError(null);
                      }}
                      className="text-[10.5px] font-bold text-[#E11D48] cursor-pointer"
                    >
                      Auto-fill demo
                    </button>
                  </div>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Full Name as per PAN"
                    className="w-full h-10 rounded-xl border border-black/15 bg-white px-3 text-[13px] outline-none"
                  />
                  <div className="grid grid-cols-5 gap-2">
                    <input
                      type="text"
                      maxLength={10}
                      value={pan}
                      onChange={(e) => setPan(e.target.value.toUpperCase())}
                      placeholder="ABCDE1234F"
                      className="col-span-3 h-10 rounded-xl border border-black/15 bg-white px-3 text-[12.5px] font-mono font-bold uppercase outline-none"
                    />
                    <input
                      type="text"
                      maxLength={10}
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      placeholder="DD/MM/YYYY"
                      className="col-span-2 h-10 rounded-xl border border-black/15 bg-white px-2 text-[11.5px] font-mono outline-none"
                    />
                  </div>
                  {error && <p className="text-[11px] text-[#DC2626]">{error}</p>}
                  <button
                    type="button"
                    onClick={handlePanNext}
                    className="w-full h-10 rounded-xl bg-gradient-to-r from-[#E11D48] to-[#F97316] text-white font-bold text-[13px] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Verify PAN &amp; Ascend</span>
                    <ArrowUp className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* STAGE 3 CONTENT — BANK & KYC */}
              {activeModalStage === 3 && (
                <div className="space-y-2.5">
                  <div className="flex justify-end -mt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEmail(email || 'investor@aceit.app');
                        setBankAccount('50100428910324');
                        setIfsc('HDFC0001234');
                        setError(null);
                      }}
                      className="text-[10.5px] font-bold text-[#7C3AED] cursor-pointer"
                    >
                      Auto-fill demo
                    </button>
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email Address"
                    className="w-full h-9.5 rounded-xl border border-black/15 bg-white px-3 text-[12.5px] outline-none"
                  />
                  <div className="grid grid-cols-5 gap-2">
                    <input
                      type="text"
                      value={bankAccount}
                      onChange={(e) => setBankAccount(e.target.value.replace(/\D/g, ''))}
                      placeholder="Bank A/C No"
                      className="col-span-3 h-9.5 rounded-xl border border-black/15 bg-white px-3 text-[12px] font-mono outline-none"
                    />
                    <input
                      type="text"
                      maxLength={11}
                      value={ifsc}
                      onChange={(e) => setIfsc(e.target.value.toUpperCase())}
                      placeholder="IFSC"
                      className="col-span-2 h-9.5 rounded-xl border border-black/15 bg-white px-2 text-[11.5px] font-mono uppercase outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {INCOME_OPTS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setIncomeRange(opt)}
                        className={`py-1.5 rounded-lg text-[9.5px] font-bold border cursor-pointer ${
                          incomeRange === opt
                            ? 'bg-[#0D0E12] text-white border-[#0D0E12]'
                            : 'bg-white text-[#4B5563] border-black/10'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    {EXP_OPTS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setExperience(opt)}
                        className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                          experience === opt
                            ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                            : 'bg-white text-[#4B5563] border-black/10'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {error && <p className="text-[11px] text-[#DC2626]">{error}</p>}
                  <button
                    type="button"
                    onClick={handleKycNext}
                    className="w-full h-10 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#EC4899] text-white font-bold text-[13px] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Lock KYC &amp; Fuel Apex</span>
                    <ArrowUp className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* STAGE 4 CONTENT — LAUNCH */}
              {activeModalStage === 4 && (
                <div className="space-y-3">
                  <div className="space-y-1.5 text-[11.5px]">
                    <div className="flex items-center gap-2 text-[#15803D] font-bold">
                      <Check className="w-4 h-4" />
                      <span>Account: {authMethod === 'google' ? email : `+91 ${phone}`}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[#15803D] font-bold">
                      <Check className="w-4 h-4" />
                      <span>PAN: {pan} · {fullName}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[#15803D] font-bold">
                      <Check className="w-4 h-4" />
                      <span>Bank: ••{bankAccount.slice(-4)} · {ifsc}</span>
                    </div>
                  </div>
                  <label className="flex items-start gap-2 text-[10.5px] text-[#4B5563] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 accent-[#15803D]"
                    />
                    <span>I confirm all KYC details are accurate and ready to trade on Ace it.</span>
                  </label>
                  {error && <p className="text-[11px] text-[#DC2626]">{error}</p>}
                  <button
                    type="button"
                    onClick={handleLaunch}
                    className="w-full h-11 rounded-xl bg-gradient-to-r from-[#F59E0B] via-[#EA580C] to-[#8E2E42] text-white font-extrabold text-[13.5px] flex items-center justify-center gap-2 shadow-md cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-[#FEF08A]" />
                    <span>Ignite &amp; Start Investing</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
