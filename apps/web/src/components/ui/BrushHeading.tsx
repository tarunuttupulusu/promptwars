interface BrushHeadingProps {
  eyebrow?: string;
  lead?: string;
  highlight: string;
  trail?: string;
  subtitle?: string;
  align?: 'center' | 'left';
  as?: 'h1' | 'h2';
  tone?: 'blue' | 'white';
}

export function BrushHeading({
  eyebrow,
  lead,
  highlight,
  trail,
  subtitle,
  align = 'center',
  as = 'h2',
  tone = 'blue',
}: BrushHeadingProps) {
  const Tag = as;
  const alignment = align === 'center' ? 'text-center mx-auto' : 'text-left';
  const brushClass = tone === 'white' ? 'brush-highlight-white' : 'brush-highlight';

  return (
    <div className={`max-w-3xl ${alignment}`}>
      {eyebrow && (
        <p className="mb-2.5 text-[12px] font-semibold tracking-[0.02em] text-[#4B5563]">
          {eyebrow}
        </p>
      )}
      <Tag className="text-3xl font-extrabold tracking-[-0.03em] text-[#111827] sm:text-4xl lg:text-[2.85rem] lg:leading-[1.15]">
        {lead && <span className="block">{lead}</span>}
        <span className={brushClass}>{highlight}</span>
        {trail && <span className="mt-1 block">{trail}</span>}
      </Tag>
      {subtitle && (
        <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#4B5563] sm:text-[15px]">
          {subtitle}
        </p>
      )}
    </div>
  );
}
