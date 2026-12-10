export function FoundryCloverLogo({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <circle cx="18" cy="8.8" r="5" fill="#111827" />
      <circle cx="18" cy="27.2" r="5" fill="#111827" />
      <circle cx="8.8" cy="18" r="5" fill="#111827" />
      <circle cx="27.2" cy="18" r="5" fill="#111827" />
      <circle cx="18" cy="18" r="3" fill="#111827" />
      <circle cx="18" cy="18" r="1.4" fill="#FFFFFF" />
    </svg>
  );
}

export function SkyCloudsBackdrop({ className = '' }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden="true">
      {/* Soft luminous cloud mist puffs matching reference sky */}
      <div className="animate-cloud-slow absolute -left-24 top-10 h-56 w-[28rem] rounded-full bg-white/55 blur-3xl" />
      <div className="animate-cloud-delayed absolute right-[-4rem] top-16 h-64 w-[32rem] rounded-full bg-white/60 blur-3xl" />
      <div className="animate-cloud-slow absolute left-1/3 top-44 h-44 w-96 rounded-full bg-white/45 blur-3xl" />
      <div className="animate-cloud-delayed absolute left-[12%] bottom-16 h-52 w-[26rem] rounded-full bg-white/65 blur-2xl" />
      <div className="animate-cloud-slow absolute right-[10%] bottom-14 h-52 w-[26rem] rounded-full bg-white/65 blur-2xl" />
      <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-white via-white/80 to-transparent" />
    </div>
  );
}

export function ScallopedCloudDivider({ flip = false }: { flip?: boolean }) {
  return (
    <div className={`w-full overflow-hidden leading-none ${flip ? 'rotate-180' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 1440 124" fill="none" preserveAspectRatio="none" className="h-16 w-full sm:h-24">
        <path
          d="M0 78C48 34 128 32 184 72C236 20 330 16 392 66C448 16 544 16 602 68C662 12 764 12 824 66C886 18 982 18 1040 68C1102 16 1196 18 1254 66C1314 26 1392 30 1440 68V124H0V78Z"
          fill="#BBE1FF"
        />
      </svg>
    </div>
  );
}

export function HeroCampusIllustration() {
  return (
    <div className="relative mx-auto max-w-5xl select-none">
      <div
        className="relative overflow-hidden"
        style={{
          maskImage:
            'radial-gradient(ellipse 92% 95% at 50% 62%, rgba(0,0,0,1) 60%, rgba(0,0,0,0) 99%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 92% 95% at 50% 62%, rgba(0,0,0,1) 60%, rgba(0,0,0,0) 99%)',
        }}
      >
        <img
          src="/images/hero-students.jpg"
          alt="Joyful 3D campus students pointing upward toward Foundry recovery board"
          className="mx-auto block h-auto w-full object-cover object-top"
          loading="eager"
        />
      </div>
      {/* Soft white cloud mist across bottom seam */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white via-white/80 to-transparent"
        aria-hidden="true"
      />
    </div>
  );
}

export function EditorialBoyWithPlane() {
  return (
    <div className="relative mx-auto flex w-48 flex-col items-center sm:w-56">
      {/* Dashed loop trail + crisp blue paper airplane */}
      <svg
        viewBox="0 0 140 90"
        fill="none"
        className="-mb-3 ml-14 h-20 w-32"
        aria-hidden="true"
      >
        <path
          d="M14 78C26 60 48 64 42 48C36 34 20 44 28 56C38 68 74 52 94 26"
          stroke="#111827"
          strokeWidth="1.75"
          strokeDasharray="4 4"
          strokeLinecap="round"
        />
        <g transform="translate(86, 6) rotate(-14)">
          <path d="M2 18L42 4L24 30L18 20L2 18Z" fill="#60A5FA" />
          <path d="M42 4L18 20L24 30L30 22L42 4Z" fill="#3B82F6" />
          <path d="M18 20L42 4L22 26Z" fill="#93C5FD" />
        </g>
      </svg>
      <img
        src="/images/boy-paper-plane.png"
        alt="3D student wearing sunglasses looking up at a paper airplane"
        className="h-52 w-auto object-contain drop-shadow-[0_14px_24px_rgba(15,23,42,0.08)]"
      />
    </div>
  );
}

export function BoyPointingMeadow({ className = 'h-56 w-auto' }: { className?: string }) {
  return (
    <img
      src="/images/boy-pointing-meadow.png"
      alt="3D student with glasses and backpack pointing up"
      className={`select-none object-contain drop-shadow-[0_14px_26px_rgba(15,23,42,0.12)] ${className}`}
    />
  );
}

export function IsometricItemArt({
  category,
  title = '',
  className = 'h-36 w-36',
}: {
  category: string;
  title?: string;
  className?: string;
}) {
  const lower = `${category} ${title}`.toLowerCase();

  if (lower.includes('headphone') || lower.includes('earbud') || lower.includes('audio')) {
    return (
      <svg viewBox="0 0 180 150" fill="none" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="isoHpBand" x1="40" y1="22" x2="140" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="55%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <linearGradient id="isoHpCup" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
          <linearGradient id="isoHpPad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>
        </defs>
        {/* Ambient floor shadow */}
        <ellipse cx="90" cy="128" rx="52" ry="12" fill="#0F172A" fillOpacity="0.1" />
        {/* Floating glass card behind */}
        <rect x="44" y="34" width="92" height="68" rx="16" fill="#FFFFFF" fillOpacity="0.72" />
        {/* Headband */}
        <path
          d="M48 82V70C48 44.5 66.8 25 90 25C113.2 25 132 44.5 132 70V82"
          stroke="url(#isoHpBand)"
          strokeWidth="15"
          strokeLinecap="round"
        />
        <path
          d="M53 72C53 49 69.5 31 90 31C110.5 31 127 49 127 72"
          stroke="#64748B"
          strokeWidth="4"
          strokeLinecap="round"
          strokeOpacity="0.45"
        />
        {/* Left & Right 3D ear cups */}
        <rect x="30" y="72" width="28" height="44" rx="14" fill="url(#isoHpPad)" />
        <rect x="35" y="77" width="18" height="34" rx="9" fill="url(#isoHpCup)" />
        <rect x="122" y="72" width="28" height="44" rx="14" fill="url(#isoHpPad)" />
        <rect x="127" y="77" width="18" height="34" rx="9" fill="url(#isoHpCup)" />
        {/* Floating 3D audio badge */}
        <g transform="translate(122, 22)">
          <rect width="34" height="34" rx="11" fill="#FDE047" />
          <rect x="2" y="2" width="30" height="30" rx="9" fill="#FACC15" fillOpacity="0.35" />
          <path d="M12 21V13M17 24V10M22 20V14" stroke="#111827" strokeWidth="2.8" strokeLinecap="round" />
        </g>
        {/* Floating heart/pin pill */}
        <g transform="translate(22, 34)">
          <rect width="32" height="26" rx="10" fill="#FB7185" />
          <circle cx="16" cy="13" r="4.5" fill="#FFFFFF" />
        </g>
      </svg>
    );
  }

  if (lower.includes('bottle') || lower.includes('drink') || lower.includes('flask')) {
    return (
      <svg viewBox="0 0 180 150" fill="none" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="isoFlaskBody" x1="60" y1="40" x2="120" y2="124" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="45%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#94A3B8" />
          </linearGradient>
          <linearGradient id="isoFlaskBand" x1="60" y1="74" x2="120" y2="96" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
        </defs>
        <ellipse cx="90" cy="130" rx="46" ry="11" fill="#0F172A" fillOpacity="0.1" />
        <rect x="42" y="42" width="96" height="68" rx="18" fill="#FFFFFF" fillOpacity="0.72" />
        {/* Cap & ring */}
        <rect x="70" y="18" width="40" height="16" rx="6" fill="#1E293B" />
        <rect x="76" y="34" width="28" height="9" rx="3" fill="#64748B" />
        {/* Brushed flask cylinder */}
        <rect x="62" y="43" width="56" height="80" rx="18" fill="url(#isoFlaskBody)" />
        <rect x="70" y="51" width="12" height="62" rx="6" fill="#FFFFFF" fillOpacity="0.78" />
        <rect x="62" y="75" width="56" height="22" fill="url(#isoFlaskBand)" />
        {/* Floating verification pill & droplet */}
        <g transform="translate(114, 34)">
          <circle cx="16" cy="16" r="16" fill="#34D399" />
          <path d="M10 16.5L14 20.5L22 12.5" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <g transform="translate(30, 68)">
          <rect width="34" height="28" rx="10" fill="#38BDF8" />
          <path d="M17 7C17 7 23 14 23 18C23 21.3 20.3 24 17 24C13.7 24 11 21.3 11 18C11 14 17 7 17 7Z" fill="#FFFFFF" />
        </g>
      </svg>
    );
  }

  if (lower.includes('notebook') || lower.includes('stationery') || lower.includes('book')) {
    return (
      <svg viewBox="0 0 180 150" fill="none" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="isoBookCover" x1="48" y1="24" x2="128" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>
        </defs>
        <ellipse cx="90" cy="130" rx="48" ry="11" fill="#0F172A" fillOpacity="0.1" />
        {/* Tilted white sketch cards behind */}
        <rect x="44" y="28" width="84" height="84" rx="14" transform="rotate(-7 44 28)" fill="#FFFFFF" />
        <rect x="54" y="26" width="76" height="92" rx="14" fill="url(#isoBookCover)" />
        <rect x="66" y="42" width="48" height="26" rx="6" fill="#FFFFFF" />
        <rect x="72" y="50" width="32" height="5" rx="2.5" fill="#93C5FD" />
        <rect x="72" y="59" width="22" height="4" rx="2" fill="#CBD5E1" />
        {[34, 50, 66, 82, 98].map((y) => (
          <rect key={y} x="46" y={y} width="16" height="7" rx="3.5" fill="#E2E8F0" />
        ))}
        {/* Floating yellow pencil */}
        <g transform="translate(114, 56) rotate(24)">
          <rect width="14" height="48" rx="5" fill="#FBBF24" />
          <rect y="38" width="14" height="10" rx="3" fill="#FB7185" />
          <path d="M2 0L7 -11L12 0H2Z" fill="#FDE68A" />
        </g>
        {/* Floating checkmark */}
        <g transform="translate(26, 48)">
          <rect width="30" height="30" rx="10" fill="#FB923C" />
          <path d="M9 15.5L13 19.5L21 11.5" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  if (lower.includes('key') || lower.includes('card') || lower.includes('lanyard') || lower.includes('document')) {
    return (
      <svg viewBox="0 0 180 150" fill="none" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="isoLanyard" x1="70" y1="16" x2="110" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F472B6" />
            <stop offset="100%" stopColor="#DB2777" />
          </linearGradient>
        </defs>
        <ellipse cx="90" cy="130" rx="46" ry="11" fill="#0F172A" fillOpacity="0.1" />
        <path d="M70 22C70 13 110 13 110 22L97 62H83L70 22Z" fill="url(#isoLanyard)" />
        <rect x="82" y="57" width="16" height="13" rx="4" fill="#94A3B8" />
        <rect x="48" y="68" width="84" height="54" rx="14" fill="#FFFFFF" />
        <rect x="52" y="72" width="76" height="46" rx="10" fill="#F8FAFC" />
        <circle cx="72" cy="95" r="12" fill="#93C5FD" />
        <circle cx="72" cy="92" r="4.5" fill="#1E3A8A" />
        <rect x="92" y="87" width="28" height="6" rx="3" fill="#1E293B" />
        <rect x="92" y="98" width="20" height="5" rx="2.5" fill="#94A3B8" />
        {/* Floating key pill */}
        <g transform="translate(118, 38)">
          <circle cx="15" cy="15" r="15" fill="#A855F7" />
          <circle cx="13" cy="13" r="4" stroke="#FFFFFF" strokeWidth="2.5" />
          <path d="M16 16L22 22" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  if (lower.includes('glass') || lower.includes('accessor')) {
    return (
      <svg viewBox="0 0 180 150" fill="none" className={className} aria-hidden="true">
        <ellipse cx="90" cy="128" rx="50" ry="11" fill="#0F172A" fillOpacity="0.1" />
        <rect x="34" y="42" width="112" height="68" rx="18" fill="#FFFFFF" fillOpacity="0.72" />
        <path d="M36 74L58 46M144 74L122 46" stroke="#78350F" strokeWidth="6" strokeLinecap="round" />
        <rect x="34" y="70" width="48" height="34" rx="14" fill="#FEF3C7" stroke="#92400E" strokeWidth="5.5" />
        <rect x="98" y="70" width="48" height="34" rx="14" fill="#FEF3C7" stroke="#92400E" strokeWidth="5.5" />
        <path d="M44 78L58 96" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeOpacity="0.85" />
        <path d="M108 78L122 96" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeOpacity="0.85" />
        <path d="M82 84C87 79 93 79 98 84" stroke="#92400E" strokeWidth="5.5" strokeLinecap="round" />
        <g transform="translate(124, 24)">
          <circle cx="15" cy="15" r="15" fill="#FACC15" />
          <path d="M15 7L17.2 12.8L23 15L17.2 17.2L15 23L12.8 17.2L7 15L12.8 12.8L15 7Z" fill="#FFFFFF" />
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 180 150" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="isoBank" x1="52" y1="26" x2="128" y2="122" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
      </defs>
      <ellipse cx="90" cy="130" rx="48" ry="11" fill="#0F172A" fillOpacity="0.1" />
      <rect x="36" y="40" width="108" height="70" rx="18" fill="#FFFFFF" fillOpacity="0.72" />
      <rect x="54" y="24" width="72" height="98" rx="18" fill="url(#isoBank)" />
      <rect x="61" y="31" width="58" height="84" rx="13" fill="#1E293B" />
      <circle cx="90" cy="64" r="18" fill="#38BDF8" fillOpacity="0.22" />
      <path d="M92 50L81 66H91L88 80L100 63H90L92 50Z" fill="#38BDF8" />
      <circle cx="76" cy="98" r="3.5" fill="#4ADE80" />
      <circle cx="88" cy="98" r="3.5" fill="#4ADE80" />
      <circle cx="100" cy="98" r="3.5" fill="#4ADE80" />
      <g transform="translate(118, 28)">
        <rect width="34" height="34" rx="11" fill="#818CF8" />
        <path d="M12 18L17 12L22 18M17 12V24" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

export function EnvelopeWorkflowArt() {
  const cards = [
    {
      rotate: '-rotate-6 sm:-translate-y-1',
      title: 'Private verification clue',
      body: 'Submit a hidden detail only the true owner knows — kept invisible to public boards and finder views.',
      author: 'Alice · Lost Item',
      role: 'Verified campus student',
      initials: 'AL',
      avatarTone: 'bg-[#FFE4CC] text-[#9A3412]',
    },
    {
      rotate: 'rotate-0 sm:-translate-y-4',
      title: 'Staff custody checkpoint',
      body: 'Campus desk staff verify physical custody and compare private clues before reserving the item.',
      author: 'Sam · Staff Desk',
      role: 'NIAT × CDU Custody Lead',
      initials: 'SM',
      avatarTone: 'bg-[#DBEAFE] text-[#1E40AF]',
    },
    {
      rotate: 'rotate-6 sm:-translate-y-1',
      title: '6-digit pickup handover',
      body: 'A single-use 15-minute code confirms pickup and closes both lost and found reports atomically.',
      author: 'Ada · Campus Admin',
      role: 'Audit trail confirmed',
      initials: 'AD',
      avatarTone: 'bg-[#DCFCE7] text-[#166534]',
    },
  ];

  return (
    <div className="relative mx-auto max-w-5xl pt-10">
      {/* White curly arrow swooping from upper right matching ref_06 */}
      <svg
        viewBox="0 0 130 96"
        fill="none"
        className="pointer-events-none absolute -top-2 right-6 z-30 hidden h-20 w-28 text-white drop-shadow-sm sm:block md:right-16"
        aria-hidden="true"
      >
        <path
          d="M12 14C46 10 80 26 70 46C62 62 42 46 54 32C68 18 104 38 98 76M86 67L98 80L110 66"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Outer layered white envelope structure */}
      <div className="relative mx-auto max-w-4xl">
        {/* Back Envelope Top Flap */}
        <svg
          viewBox="0 0 900 180"
          fill="none"
          preserveAspectRatio="none"
          className="mx-auto -mb-20 h-32 w-full drop-shadow-[0_-10px_28px_rgba(37,99,235,0.08)] sm:-mb-24 sm:h-40"
          aria-hidden="true"
        >
          <path
            d="M12 180L416 20C438 10 462 10 484 20L888 180H12Z"
            fill="#F4F9FF"
          />
        </svg>

        {/* Back Envelope Body behind cards */}
        <div className="relative rounded-t-[2.2rem] bg-[#F4F9FF] px-4 pt-4 sm:px-8">
          {/* 3 Tilted Cards tucked inside envelope */}
          <div className="relative z-10 grid grid-cols-1 gap-5 pb-10 sm:grid-cols-3 sm:gap-5 sm:pb-16">
            {cards.map((card) => (
              <div
                key={card.title}
                className={`cloud-card relative flex flex-col justify-between p-5 transition-transform duration-300 hover:-translate-y-2 ${card.rotate}`}
              >
                {/* 3D Glossy Gold Star Accent perched on top-left corner */}
                <svg
                  viewBox="0 0 44 44"
                  fill="none"
                  className="absolute -left-3 -top-4 h-10 w-10 drop-shadow-[0_6px_12px_rgba(245,158,11,0.35)]"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="goldStar3d" x1="6" y1="4" x2="38" y2="40" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#FEF08A" />
                      <stop offset="50%" stopColor="#FACC15" />
                      <stop offset="100%" stopColor="#D97706" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M22 4L27.4 15.2L39.6 16.9L30.8 25.4L32.9 37.5L22 31.7L11.1 37.5L13.2 25.4L4.4 16.9L16.6 15.2L22 4Z"
                    fill="url(#goldStar3d)"
                    stroke="#F59E0B"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                </svg>

                <div>
                  <h3 className="mt-1 text-[16px] font-extrabold leading-snug tracking-tight text-[#111827]">
                    {card.title}
                  </h3>
                  <p className="mt-2.5 text-[12px] leading-relaxed text-[#6B7280]">{card.body}</p>
                </div>

                <div className="mt-5 flex items-center gap-2.5 pt-2">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${card.avatarTone}`}
                  >
                    {card.initials}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-bold text-[#111827]">{card.author}</p>
                    <p className="truncate text-[10px] font-medium text-[#6B7280]">{card.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Front Envelope V-Fold Pocket overlapping bottom of cards (z-20) */}
        <div className="relative z-20 -mt-10 overflow-hidden rounded-b-[2.2rem] bg-white shadow-[0_26px_60px_rgba(37,99,235,0.14)] sm:-mt-14">
          <svg
            viewBox="0 0 900 180"
            fill="none"
            preserveAspectRatio="none"
            className="block h-24 w-full sm:h-36"
            aria-hidden="true"
          >
            <path d="M0 0L450 112L900 0V180H0V0Z" fill="#FFFFFF" />
            <path d="M0 0L450 112L900 0" stroke="#DBEAFE" strokeWidth="3" fill="none" />
            <path d="M0 178L340 84" stroke="#F1F5F9" strokeWidth="2" />
            <path d="M900 178L560 84" stroke="#F1F5F9" strokeWidth="2" />
          </svg>
          <div className="bg-white px-6 pb-6 pt-1 text-center">
            <p className="text-xs font-medium text-[#6B7280]">
              Illustrative recovery sequence · Every approval and handover is staff-verified and logged in the audit trail.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PlushCloverStar({ className = 'h-56 w-56' }: { className?: string }) {
  return (
    <img
      src="/images/plush-orange-star.png"
      alt="3D plush orange clover cushion icon"
      className={`animate-plush-float select-none object-contain drop-shadow-[0_18px_32px_rgba(194,65,12,0.14)] ${className}`}
    />
  );
}

export function PlushBlueShield({ className = 'h-56 w-56' }: { className?: string }) {
  return (
    <img
      src="/images/plush-blue-shield.png"
      alt="3D plush blue shield cushion icon"
      className={`animate-plush-float select-none object-contain drop-shadow-[0_18px_32px_rgba(29,78,216,0.14)] ${className}`}
      style={{ animationDelay: '1.2s' }}
    />
  );
}

export function CurlyArrow({ className = 'h-20 w-24', flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 110 80"
      fill="none"
      className={`${className} ${flip ? '-scale-x-100' : ''}`}
      aria-hidden="true"
    >
      <path
        d="M96 48C82 22 52 14 42 36C34 52 58 58 62 38C66 20 34 22 14 52M10 38L12 56L28 48"
        stroke="#111827"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PhilosophyFlagArt({ className = 'h-36 w-36' }: { className?: string }) {
  return (
    <img
      src="/images/philosophy-podium.png"
      alt="3D glossy sky-blue stepped podium with checkmarks and golden flag"
      className={`select-none object-contain drop-shadow-[0_14px_24px_rgba(59,130,246,0.15)] ${className}`}
    />
  );
}

export function PhilosophyBrainArt({ className = 'h-36 w-36' }: { className?: string }) {
  return (
    <img
      src="/images/philosophy-brain.png"
      alt="3D glossy translucent sky-blue brain icon"
      className={`select-none object-contain drop-shadow-[0_14px_24px_rgba(59,130,246,0.15)] ${className}`}
    />
  );
}

export function SunnyMeadowFooterArt({ hasPhoto = true }: { hasPhoto?: boolean }) {
  return (
    <div className="relative w-full overflow-hidden">
      {hasPhoto ? (
        <div
          className="relative mx-auto w-full"
          style={{
            maskImage: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 18%, rgba(0,0,0,1) 100%)',
            WebkitMaskImage:
              'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 18%, rgba(0,0,0,1) 100%)',
          }}
        >
          <img
            src="/images/meadow-footer.jpg"
            alt="Three 3D campus students sitting on a sunlit green meadow beside a treehouse"
            className="block max-h-[540px] w-full object-cover object-center"
          />
          {/* Rich green bottom gradient so the giant white Foundry wordmark pops cleanly */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#62A931] via-[#6EB53B]/75 to-transparent"
            aria-hidden="true"
          />
        </div>
      ) : (
        <svg
          viewBox="0 0 1440 360"
          fill="none"
          preserveAspectRatio="xMidYMax slice"
          className="h-64 w-full sm:h-80"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="meadowHill1" x1="0" y1="200" x2="0" y2="360" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#8FD14F" />
              <stop offset="100%" stopColor="#5FA830" />
            </linearGradient>
            <linearGradient id="meadowHill2" x1="0" y1="240" x2="0" y2="360" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#77BD42" />
              <stop offset="100%" stopColor="#4F9724" />
            </linearGradient>
          </defs>
          {/* Flying birds */}
          <path d="M210 66C218 58 226 58 234 66C242 58 250 58 258 66" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M295 92C301 86 307 86 313 92C319 86 325 86 331 92" stroke="#94A3B8" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M980 58C988 50 996 50 1004 58C1012 50 1020 50 1028 58" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
          {/* Lush tree & yellow birdhouse on right (matching ref_09) */}
          <circle cx="1290" cy="108" r="96" fill="#A3E635" />
          <circle cx="1220" cy="138" r="68" fill="#84CC16" />
          <circle cx="1355" cy="132" r="64" fill="#65A30D" />
          <rect x="1285" y="168" width="24" height="92" rx="6" fill="#78350F" />
          <path d="M1230 154L1250 138L1270 154V180H1230V154Z" fill="#FBBF24" />
          <rect x="1244" y="162" width="12" height="10" rx="2" fill="#78350F" />
          {/* Rolling hills */}
          <path d="M0 245C260 185 520 198 760 228C1010 258 1240 184 1440 222V360H0V245Z" fill="url(#meadowHill1)" />
          <path d="M0 272C340 230 680 242 980 264C1190 278 1340 252 1440 262V360H0V272Z" fill="url(#meadowHill2)" />
        </svg>
      )}

      {/* Giant bold crisp white Foundry wordmark spanning bottom meadow */}
      <div className="pointer-events-none relative z-10 -mt-20 select-none overflow-hidden bg-[#62A931] px-4 pb-6 pt-2 text-center sm:-mt-28 sm:pb-8">
        <span className="block text-[19vw] font-extrabold leading-[0.88] tracking-[-0.045em] text-white drop-shadow-[0_14px_34px_rgba(22,101,52,0.28)] sm:text-[14.5vw]">
          Foundry
        </span>
      </div>
    </div>
  );
}
