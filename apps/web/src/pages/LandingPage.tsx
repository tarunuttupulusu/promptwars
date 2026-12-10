import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { FloatingPillNav } from '../components/layout/FloatingPillNav';
import { BrushHeading } from '../components/ui/BrushHeading';
import { PastelListingCard } from '../components/ui/PastelListingCard';
import { useAuth } from '../context/AuthContext';
import { foundryApi } from '../lib/api';
import { PUBLIC_PREVIEW_LISTINGS } from '../lib/demoStore';
import { useScrollReveal } from '../lib/useReveal';
import type { SafeListing } from '../types/foundry';
import {
  BoyPointingMeadow,
  CurlyArrow,
  EditorialBoyWithPlane,
  EnvelopeWorkflowArt,
  HeroCampusIllustration,
  PhilosophyBrainArt,
  PhilosophyFlagArt,
  PlushBlueShield,
  PlushCloverStar,
  ScallopedCloudDivider,
  SkyCloudsBackdrop,
  SunnyMeadowFooterArt,
} from '../components/illustrations/CloudMeadowArt';

const COLLECTION_POINTS = [
  { name: 'Library Desk', note: 'Quiet study check-in' },
  { name: 'Student Center', note: 'Main atrium intake' },
  { name: 'Tech Block', note: 'Lab & electronics desk' },
  { name: 'Hostel Gate', note: 'Evening key & ID log' },
  { name: 'Cafeteria Hub', note: 'Dining hall drop box' },
  { name: 'Sports Complex', note: 'Locker & bottle desk' },
];

const GROWTH_STEPS = [
  {
    eyebrow: 'Build your record',
    title: 'Report',
    leftCard: {
      bg: 'from-[#FFF1E6] via-[#FFE2C6] to-[#FFD1A6]',
      label: 'Lost or Found',
      sub: 'Guided intake',
      emoji: '🎒',
    },
    rightCard: {
      bg: 'from-[#E0F2FE] via-[#BAE6FD] to-[#7DD3FC]',
      label: 'Time & Area',
      sub: 'Safe zone only',
      emoji: '📍',
    },
  },
  {
    eyebrow: 'Find real matches',
    title: 'Match',
    leftCard: {
      bg: 'from-[#DCFCE7] via-[#BBF7D0] to-[#86EFAC]',
      label: 'Trait Clues',
      sub: 'Color & brand',
      emoji: '🔍',
    },
    rightCard: {
      bg: 'from-[#DBEAFE] via-[#93C5FD] to-[#60A5FA]',
      label: 'Ranked Fits',
      sub: 'Honest scores',
      emoji: '✨',
    },
  },
  {
    eyebrow: 'Prove privately',
    title: 'Verify',
    leftCard: {
      bg: 'from-[#FEF3C7] via-[#FDE68A] to-[#FACC15]',
      label: 'Hidden Mark',
      sub: 'Owner-only clue',
      emoji: '🔐',
    },
    rightCard: {
      bg: 'from-[#FCE7F3] via-[#FBCFE8] to-[#F472B6]',
      label: 'Staff Check',
      sub: 'Human review',
      emoji: '🛡️',
    },
  },
  {
    eyebrow: 'Confirm custody',
    title: 'Handover',
    leftCard: {
      bg: 'from-[#EDE9FE] via-[#DDD6FE] to-[#C4B5FD]',
      label: 'Desk Custody',
      sub: 'Locked log',
      emoji: '🏛️',
    },
    rightCard: {
      bg: 'from-[#CCFBF1] via-[#99F6E4] to-[#2DD4BF]',
      label: '6-Digit Code',
      sub: 'Atomic return',
      emoji: '🔑',
    },
  },
];

export function LandingPage() {
  const navigate = useNavigate();
  const { me, activeMembership, demoModeEnabled } = useAuth();
  const [liveListings, setLiveListings] = useState<SafeListing[] | null>(null);
  const growthReveal = useScrollReveal(0.12);
  const gridReveal = useScrollReveal(0.1);
  const envelopeReveal = useScrollReveal(0.15);
  const zigzagReveal = useScrollReveal(0.15);
  const philosophyReveal = useScrollReveal(0.15);

  useEffect(() => {
    if (!me || !activeMembership) {
      setLiveListings(null);
      return;
    }
    let cancelled = false;
    foundryApi
      .getListings({ campus_id: activeMembership.campus_id })
      .then((items) => {
        if (!cancelled && items.length > 0) {
          setLiveListings(items.slice(0, 6));
        }
      })
      .catch(() => {
        if (!cancelled) setLiveListings(null);
      });
    return () => {
      cancelled = true;
    };
  }, [me, activeMembership]);

  const featuredListings = liveListings ?? PUBLIC_PREVIEW_LISTINGS;

  return (
    <div className="min-h-screen bg-white text-[#111827]">
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#111827] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* SECTION 1 & 2: Sky-Blue Cloud Hero + Floating Pill Navigation */}
      <main id="landing-main">
      <section className="bg-sky-hero relative overflow-hidden pb-6 pt-3 sm:pb-10">
        <SkyCloudsBackdrop />

        <FloatingPillNav />

        <div className="relative z-10 mx-auto max-w-5xl px-4 pt-9 text-center sm:px-6 sm:pt-12">
          {/* Overlapping avatar context pill */}
          <div className="hero-stagger-1 mx-auto inline-flex items-center gap-2.5 rounded-full border border-white/90 bg-white/85 px-3.5 py-1.5 shadow-sm backdrop-blur-sm">
            <div className="flex -space-x-2" aria-hidden="true">
              <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#FDBA74] text-[10px] font-bold text-[#7C2D12]">
                A
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#93C5FD] text-[10px] font-bold text-[#1E3A8A]">
                B
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#86EFAC] text-[10px] font-bold text-[#14532D]">
                S
              </span>
            </div>
            <span className="text-xs font-semibold text-[#374151]">
              {demoModeEnabled ? 'Demo Campus · NIAT × CDU Hyderabad' : 'NIAT × CDU Hyderabad · Verified Campus'}
            </span>
          </div>

          <h1 className="hero-stagger-2 mx-auto mt-6 max-w-4xl text-4xl font-extrabold leading-[1.06] tracking-[-0.035em] text-[#111827] sm:text-5xl lg:text-[3.5rem]">
            Report Smarter. Match Faster.
            <span className="block">Recover Safely.</span>
          </h1>

          <p className="hero-stagger-3 mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#374151] sm:text-[15px]">
            Report a lost or found item, see which clues connect it to a match, and work with campus
            staff to verify ownership and arrange pickup.
          </p>

          <div className="hero-stagger-4 mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={demoModeEnabled ? '/auth?demo=guided' : '/board'}
              className="cta-pill-dark inline-flex items-center gap-2 px-7 py-3 text-sm font-semibold"
            >
              {demoModeEnabled ? 'Try the demo' : 'Explore Board'}
              {demoModeEnabled && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
            </Link>
            <Link
              to={demoModeEnabled ? '/board' : '/report/new'}
              className="rounded-full border border-white/90 bg-white/90 px-6 py-3 text-sm font-semibold text-[#111827] shadow-sm backdrop-blur-sm transition hover:-translate-y-0.5 hover:bg-white"
            >
              {demoModeEnabled ? 'Explore Board' : 'Report Item'}
            </Link>
          </div>
          {demoModeEnabled && (
            <Link
              to="/report/new"
              className="mt-2 inline-flex rounded-sm px-2 py-1.5 text-sm font-semibold text-[#1E3A8A] underline-offset-4 hover:underline"
            >
              Report Item
            </Link>
          )}

          <div className="hero-stagger-art mt-7">
            <HeroCampusIllustration />
          </div>
        </div>
      </section>

      {/* SECTION 3: Campus Collection Marquee + Editorial Statement + Boy with Paper Airplane */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pb-20">
        <p className="text-center text-xs font-semibold tracking-[0.04em] text-[#6B7280]">
          Campus Collection Points
        </p>

        {/* Fading-edge continuous marquee matching ref_02 */}
        <div className="marquee-mask mt-5 overflow-hidden py-2">
          <div className="animate-marquee items-center gap-12 sm:gap-16">
            {[...COLLECTION_POINTS, ...COLLECTION_POINTS].map((point, i) => (
              <div
                key={`${point.name}-${i}`}
                className="flex shrink-0 items-center gap-2.5 text-[#111827]/75 transition hover:text-[#111827]"
              >
                <Building2 className="h-4 w-4 text-[#3B82F6]" />
                <span className="text-base font-extrabold tracking-tight sm:text-lg">
                  {point.name}
                </span>
                <span className="hidden text-xs font-medium text-[#6B7280] sm:inline">
                  · {point.note}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Centered Editorial Quote with die-cut sticker pills */}
        <div className="relative mx-auto mt-14 max-w-4xl">
          <blockquote className="mx-auto max-w-3xl text-center text-[1.75rem] font-bold leading-[1.3] tracking-[-0.03em] text-[#111827] sm:text-[2.65rem]">
            <span className="mr-2 font-serif text-4xl text-slate-300 sm:text-5xl">“</span>
            Platform that{' '}
            <span className="sticker-pill mx-1 inline-flex -space-x-2 px-2 py-1 align-middle">
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white bg-[#FDBA74] text-[10px] font-bold text-[#7C2D12]">
                A
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white bg-[#93C5FD] text-[10px] font-bold text-[#1E3A8A]">
                B
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white bg-[#86EFAC] text-[10px] font-bold text-[#14532D]">
                C
              </span>
            </span>{' '}
            helps curious{' '}
            <span className="sticker-pill mx-1 inline-flex items-center bg-[#FEF3C7] px-2.5 py-1 align-middle text-[#D97706]">
              <Sparkles className="h-5 w-5" />
            </span>{' '}
            campuses reunite items faster and recover{' '}
            <span className="sticker-pill mx-1 inline-flex items-center bg-[#DBEAFE] px-2.5 py-1 align-middle text-[#2563EB]">
              <ShieldCheck className="h-5 w-5" />
            </span>{' '}
            safely
          </blockquote>

          {/* Matching and custody details around the editorial illustration */}
          <div className="mt-12 grid grid-cols-1 items-end gap-8 md:grid-cols-[1fr_auto_1fr]">
            <dl className="space-y-5">
              <div>
                <dt className="text-base font-extrabold tracking-tight text-[#111827]">Matching clues</dt>
                <dd className="mt-1 text-sm leading-relaxed text-[#4B5563]">
                  See how item details, campus area, and timing support a match, and which clues are
                  missing or conflict.
                </dd>
              </div>
              <div>
                <dt className="text-base font-extrabold tracking-tight text-[#111827]">Staff handover</dt>
                <dd className="mt-1 text-sm leading-relaxed text-[#4B5563]">
                  Campus staff log where they hold the item, review private ownership clues, and
                  verify a pickup code before recording the return.
                </dd>
              </div>
            </dl>

            {/* Center 3D Boy with Sunglasses & Paper Airplane */}
            <div className="flex justify-center">
              <EditorialBoyWithPlane />
            </div>

            {/* Right caption + Join Now CTA */}
            <div className="flex flex-col items-start gap-4 md:items-start">
              <p className="text-xs leading-relaxed text-[#4B5563]">
                Private clues, raw photos, and contact details stay off the public discovery board
                while same-campus members verify ownership safely.
              </p>
              <Link to="/auth" className="cta-pill-dark px-6 py-2.5 text-sm font-semibold">
                Join Now
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: "Why does it matter?" — 4-Column Growth Grid + Meadow Crest */}
      <section
        ref={growthReveal.ref}
        className="relative overflow-hidden bg-gradient-to-b from-white via-[#F3F9FF] to-[#CBE6FF]/75 pt-14 sm:pt-20"
      >
        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
          <BrushHeading
            eyebrow="Why does it matter?"
            highlight="Recovery Built for Real Campuses"
            subtitle="Foundry replaces scattered noticeboards with four clear checkpoints so rightful owners get belongings back without exposing private details."
          />

          <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {GROWTH_STEPS.map((step, idx) => (
              <div
                key={step.title}
                style={{ '--reveal-delay': `${idx * 85}ms` } as React.CSSProperties}
                className={`reveal-item ${
                  growthReveal.visible ? 'is-visible' : ''
                } cloud-card flex flex-col justify-between p-5 transition duration-200 hover:-translate-y-1`}
              >
                <div>
                  <p className="text-[11px] font-medium text-[#6B7280]">{step.eyebrow}</p>
                  <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-[#111827]">
                    {step.title}
                  </h3>
                </div>

                {/* Overlapping dual tilted mini-cards matching ref_03 */}
                <div className="relative mt-7 flex h-40 items-end justify-center pt-2">
                  <div
                    className={`relative z-10 -mr-4 flex h-32 w-28 -rotate-6 flex-col justify-between rounded-2xl bg-gradient-to-br ${step.leftCard.bg} p-3 shadow-md transition-transform duration-300 hover:rotate-0`}
                  >
                    <span className="text-xl" aria-hidden="true">
                      {step.leftCard.emoji}
                    </span>
                    <div>
                      <p className="text-[11px] font-extrabold text-[#111827]">
                        {step.leftCard.label}
                      </p>
                      <p className="text-[9px] font-medium text-[#374151]">{step.leftCard.sub}</p>
                    </div>
                  </div>
                  <div
                    className={`relative z-20 -ml-2 mb-2 flex h-32 w-28 rotate-6 flex-col justify-between rounded-2xl bg-gradient-to-br ${step.rightCard.bg} p-3 shadow-lg transition-transform duration-300 hover:rotate-0`}
                  >
                    <span className="text-xl" aria-hidden="true">
                      {step.rightCard.emoji}
                    </span>
                    <div>
                      <p className="text-[11px] font-extrabold text-[#111827]">
                        {step.rightCard.label}
                      </p>
                      <p className="text-[9px] font-medium text-[#374151]">{step.rightCard.sub}</p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Boy pointing up + Start Reporting pill over sunny grassy meadow strip matching ref_03 */}
          <div className="relative mt-8 flex flex-col items-center justify-center gap-4 pt-2 sm:flex-row sm:items-end sm:gap-8">
            <div className="relative z-20 mb-8 flex flex-col items-center sm:mb-14">
              <Link
                to="/report/new"
                className="cta-pill-dark inline-flex items-center gap-2 px-7 py-3 text-sm font-semibold"
              >
                Start Reporting
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="relative z-10 -mb-6 sm:-mb-8">
              <BoyPointingMeadow className="h-52 w-auto sm:h-64" />
            </div>
          </div>
        </div>

        {/* Sunny green grass meadow hill crest with daisy petals at bottom edge */}
        <div className="pointer-events-none relative z-20 -mt-10 w-full overflow-hidden leading-none" aria-hidden="true">
          <svg viewBox="0 0 1440 120" fill="none" preserveAspectRatio="none" className="h-16 w-full sm:h-24">
            <defs>
              <linearGradient id="sectionGrassCrest" x1="0" y1="0" x2="0" y2="120" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#9CE04B" />
                <stop offset="100%" stopColor="#5FA82D" />
              </linearGradient>
            </defs>
            <path
              d="M0 92C260 22 520 12 740 34C980 58 1220 28 1440 86V120H0V92Z"
              fill="url(#sectionGrassCrest)"
            />
            <circle cx="340" cy="64" r="5" fill="#FFFFFF" fillOpacity="0.9" />
            <circle cx="465" cy="52" r="4" fill="#FFFFFF" fillOpacity="0.85" />
            <circle cx="620" cy="48" r="5.5" fill="#FFFFFF" fillOpacity="0.9" />
            <circle cx="930" cy="66" r="4.5" fill="#FFFFFF" fillOpacity="0.9" />
            <circle cx="1110" cy="72" r="5" fill="#FFFFFF" fillOpacity="0.85" />
          </svg>
        </div>
      </section>

      {/* SECTION 5: Safe Discovery Board Preview Grid (3x2 Pastel Cards) */}
      <section ref={gridReveal.ref} className="bg-gradient-to-b from-white via-white to-[#F2F8FF] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <BrushHeading
            eyebrow="Safe Discovery Board"
            highlight="Items Waiting to Return Home"
            subtitle={
              liveListings
                ? `Showing live approved listings for ${activeMembership?.campus_name ?? 'your campus'}. Private clues and contact details stay hidden.`
                : demoModeEnabled
                  ? 'Only same-campus approved members view the full live board. Below are fictional demo previews showing how safe item cards hide private details.'
                  : 'Only verified same-campus members view the full live inventory. Preview cards below illustrate how safe listings protect private details.'
            }
          />

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featuredListings.map((item, idx) => (
              <div
                key={item.report_id}
                style={{ '--reveal-delay': `${idx * 70}ms` } as React.CSSProperties}
                className={`reveal-item ${gridReveal.visible ? 'is-visible' : ''}`}
              >
                <PastelListingCard
                  listing={item}
                  index={idx}
                  highlighted={idx === 1}
                  actionLabel="Inspect"
                  onInspect={() => navigate('/board')}
                />
              </div>
            ))}
          </div>

          <div className="mt-11 text-center">
            <Link
              to="/board"
              className="cta-pill-dark inline-flex items-center gap-2 px-7 py-3 text-sm font-semibold"
            >
              Explore All Items
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 6: Scalloped Cloud Wave + White Envelope Card Stack */}
      <section ref={envelopeReveal.ref} className="bg-white">
        <ScallopedCloudDivider />
        <div className="bg-sky-band px-4 pb-20 pt-4 sm:px-6 sm:pb-28">
          <div className="mx-auto max-w-5xl">
            <BrushHeading
              eyebrow="How Recovery Works"
              lead="Recovery"
              highlight="Built Around Real Proof"
              tone="white"
              subtitle="Every claim passes through private verification, physical desk custody, and an atomic 6-digit pickup session."
            />
            <div
              className={`reveal-item mt-6 ${envelopeReveal.visible ? 'is-visible' : ''}`}
            >
              <EnvelopeWorkflowArt />
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 7: Zig-Zag 2-Column Showcase with Plush 3D Icons & Curly Arrows */}
      <section ref={zigzagReveal.ref} className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-5xl space-y-20 px-4 sm:px-6">
          {/* Row 1: Text + Curly Arrow + Plush Orange Clover matching ref_07 top */}
          <div className="grid grid-cols-1 items-center gap-10 md:grid-cols-[1.05fr_auto_1fr]">
            <div className={`reveal-item ${zigzagReveal.visible ? 'is-visible' : ''}`}>
              <h3 className="text-2xl font-extrabold tracking-tight text-[#111827] sm:text-4xl">
                Privacy-First Verification
              </h3>
              <p className="mt-3.5 text-sm leading-relaxed text-[#4B5563] sm:text-[15px]">
                Students submit non-public distinguishing details — like a sticker inside an ear cup
                or notebook inscription — directly to staff review. Neither public boards nor finders
                can read private claim answers.
              </p>
              <Link
                to="/claims"
                className="cta-pill-dark mt-6 inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold"
              >
                <Lock className="h-4 w-4" />
                Submit a Claim
              </Link>
            </div>

            <div className="hidden justify-center md:flex">
              <CurlyArrow className="h-20 w-28" />
            </div>

            <div className="flex justify-center">
              <PlushCloverStar className="h-52 w-52 sm:h-64 sm:w-64" />
            </div>
          </div>

          {/* Row 2: Plush Blue Shield + Curly Arrow + Text matching ref_07 bottom */}
          <div className="grid grid-cols-1 items-center gap-10 md:grid-cols-[1fr_auto_1.05fr]">
            <div className="order-1 flex justify-center">
              <PlushBlueShield className="h-52 w-52 sm:h-64 sm:w-64" />
            </div>

            <div className="order-2 hidden justify-center md:flex">
              <CurlyArrow className="h-20 w-28" flip />
            </div>

            <div
              style={{ '--reveal-delay': '120ms' } as React.CSSProperties}
              className={`reveal-item order-3 ${zigzagReveal.visible ? 'is-visible' : ''}`}
            >
              <h3 className="text-2xl font-extrabold tracking-tight text-[#111827] sm:text-4xl">
                Custody-Tracked Handover
              </h3>
              <p className="mt-3.5 text-sm leading-relaxed text-[#4B5563] sm:text-[15px]">
                Items cannot enter collection until campus desk staff log physical custody. Once
                approved, claimants generate a 15-minute 6-digit pickup code that closes both lost
                and found reports in one atomic transaction.
              </p>
              <Link
                to="/staff"
                className="cta-pill-dark mt-6 inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold"
              >
                <KeyRound className="h-4 w-4" />
                View Custody Desk
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 8: "Our Philosophy" — 2 Large Sky-Cloud Cards */}
      <section
        ref={philosophyReveal.ref}
        className="bg-gradient-to-b from-white via-[#EAF5FF] to-[#D4ECFF] py-16 sm:py-24"
      >
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <BrushHeading
            eyebrow="Our Philosophy"
            highlight="More Than a Noticeboard"
            trail="— A Smarter Way to Recover."
            subtitle="Clear custody state, honest matching uncertainty, and strict campus boundaries ensure lost belongings return to the right person."
          />

          <div className="mt-12 grid grid-cols-1 gap-7 md:grid-cols-2">
            <div
              className={`reveal-item ${
                philosophyReveal.visible ? 'is-visible' : ''
              } cloud-card flex flex-col items-center rounded-[28px] p-9 text-center transition duration-200 hover:-translate-y-1`}
            >
              <PhilosophyBrainArt className="h-40 w-40" />
              <h3 className="mt-5 text-xl font-extrabold tracking-tight text-[#111827]">
                Evidence-Backed Matching
              </h3>
              <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-[#4B5563]">
                Candidate cards highlight supporting, conflicting, and missing clues—and abstain
                honestly when no strong match exists.
              </p>
              <Link
                to="/reports"
                className="cta-pill-dark mt-7 inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold"
              >
                Explore Matches
              </Link>
            </div>

            <div
              style={{ '--reveal-delay': '100ms' } as React.CSSProperties}
              className={`reveal-item ${
                philosophyReveal.visible ? 'is-visible' : ''
              } cloud-card flex flex-col items-center rounded-[28px] p-9 text-center transition duration-200 hover:-translate-y-1`}
            >
              <PhilosophyFlagArt className="h-40 w-40" />
              <h3 className="mt-5 text-xl font-extrabold tracking-tight text-[#111827]">
                Custody That&apos;s Clear
              </h3>
              <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-[#4B5563]">
                Track whether a found item is awaiting deposit, locked at the campus desk, reserved
                for pickup, or returned with a receipt.
              </p>
              <Link
                to="/staff"
                className="cta-pill-dark mt-7 inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold"
              >
                Open Staff Desk
              </Link>
            </div>
          </div>
        </div>
      </section>
      </main>

      {/* SECTION 9: Sunny Meadow & Grassy Sky Footer */}
      <footer className="bg-meadow-footer pt-8">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
          <div className="inline-flex flex-wrap items-center justify-center gap-4 rounded-full bg-white/90 px-6 py-2.5 text-xs font-semibold text-[#111827] shadow-sm backdrop-blur-sm sm:gap-6">
            <Link to="/board" className="hover:underline">
              Discovery
            </Link>
            <Link to="/report/new" className="hover:underline">
              Report Item
            </Link>
            <Link to="/claims" className="hover:underline">
              My Claims
            </Link>
            <Link to="/staff" className="hover:underline">
              Staff Desk
            </Link>
            <Link to="/auth" className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {demoModeEnabled ? 'Demo Mode Info' : 'Campus Sign In'}
            </Link>
          </div>
          <p className="mt-3 text-xs font-medium text-[#374151]">
            {demoModeEnabled
              ? 'Foundry · Lost & Found Detective · Demo campus data is fictional and clearly separated from live APIs.'
              : 'Foundry · Lost & Found Detective · NIAT × CDU Hyderabad · Privacy-first campus recovery.'}
          </p>
        </div>

        <SunnyMeadowFooterArt hasPhoto />
      </footer>
    </div>
  );
}
