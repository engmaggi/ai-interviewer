import Image from "next/image";
import Link from "next/link";

import { Logo } from "@/components/shared/logo";
import { buttonVariants } from "@/components/ui/button";

/**
 * Public landing page (Figma "Orbit Landing Page / Desktop", node 91:4).
 * Signed-in users never see it: the proxy redirects `/` to `/overview`.
 * Figma has the desktop frame only; mobile and tablet follow the Orbit
 * responsive rules (16px gutters, full-width actions below 640px).
 */
export default function PublicHomePage() {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-landing-backdrop text-white">
      <Image
        src="/images/landing-hero.png"
        alt=""
        fill
        priority
        sizes="100vw"
        className="-z-20 object-cover"
      />
      <div aria-hidden className="absolute inset-0 -z-10 bg-landing-overlay" />

      <header className="flex items-center justify-between gap-4 px-4 pt-6 pb-4 sm:px-8 sm:pt-8 lg:px-16 lg:pb-5">
        <Logo className="text-[20px] leading-none font-bold tracking-[2px] text-white uppercase" />
        <p className="hidden font-mono text-[10px] font-medium tracking-[1px] text-landing-tagline sm:block">
          AI-POWERED FRONTEND CAREER ASSESSMENT
        </p>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center gap-6 px-4 pt-10 pb-16 text-center sm:gap-7 sm:px-6 sm:pb-20">
        <p className="font-mono text-[11px] font-medium tracking-[2px] text-landing-eyebrow sm:text-[12px]">
          A NEW WAY TO SEE YOUR POTENTIAL
        </p>

        <h1 className="max-w-[900px] text-[40px] leading-[48px] font-bold sm:text-[52px] sm:leading-[62px] lg:text-[64px] lg:leading-[76px]">
          Know your level.
          <br />
          Own your next move.
        </h1>

        <p className="max-w-[650px] text-[16px] leading-[26px] text-landing-quote italic sm:text-[19px] sm:leading-[30px]">
          “Understand your strengths, uncover your gaps, and take the next step
          in your frontend career.”
        </p>

        <div className="flex w-full max-w-sm flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row sm:gap-4">
          <Link
            href="/register"
            className={buttonVariants({
              size: "lg",
              className: "w-full sm:w-[156px]",
            })}
          >
            Try it now
          </Link>
          <Link
            href="/sign-in"
            className={buttonVariants({
              variant: "outline",
              size: "lg",
              className: "w-full sm:w-[132px]",
            })}
          >
            Sign in
          </Link>
        </div>
      </section>
    </main>
  );
}
