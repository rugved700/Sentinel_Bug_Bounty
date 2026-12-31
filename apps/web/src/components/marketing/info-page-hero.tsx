import Link from 'next/link';

export interface InfoPageHeroProps {
  eyebrow: string;
  title: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
}

export function InfoPageHero({
  eyebrow,
  title,
  description,
  ctaLabel,
  ctaHref,
}: InfoPageHeroProps) {
  return (
    <section className="hero-rise pt-8 sm:pt-14">
      <div className="max-w-[740px] space-y-5">
        <p className="text-[15px] font-semibold text-link">{eyebrow}</p>
        <h1 className="font-display text-[clamp(38px,5.2vw,60px)] font-extrabold leading-[1.08] tracking-[-0.03em] text-foreground">
          {title}
        </h1>
        <p className="max-w-[58ch] text-[18px] leading-[1.65] text-muted sm:text-[19px]">
          {description}
        </p>
        <div className="pt-2">
          <Link
            href={ctaHref}
            className="inline-flex min-h-[52px] items-center justify-center rounded-[14px] bg-accent px-[26px] text-[15px] font-semibold text-white shadow-sm transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-[0_14px_28px_rgba(36,59,94,0.28)] max-[760px]:w-full motion-reduce:transform-none"
          >
            {ctaLabel}
          </Link>
        </div>
        <p className="text-[13px] text-muted">
          Demo with sample data. Not open for real vulnerability reports.
        </p>
      </div>
    </section>
  );
}
