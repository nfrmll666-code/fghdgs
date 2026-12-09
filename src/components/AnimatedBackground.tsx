export function AnimatedBackground() {
  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 select-none"
      aria-hidden="true"
    >
      {/* Diagonal chiaroscuro sunbeam echoing the Rasim Shop editorial portrait */}
      <div
        className="animate-silk-a absolute -top-1/4 -left-1/4 w-[140%] h-[58%] rotate-[-22deg] opacity-55 dark:opacity-25"
        style={{
          background:
            'linear-gradient(180deg, transparent 0%, rgba(201, 167, 110, 0.14) 38%, rgba(235, 226, 208, 0.22) 52%, transparent 100%)',
        }}
      />

      {/* Secondary warm bronze & espresso depth glow */}
      <div
        className="animate-silk-b absolute -bottom-36 -right-24 w-[460px] h-[460px] sm:w-[680px] sm:h-[680px] rounded-full opacity-45 dark:opacity-30"
        style={{
          background:
            'radial-gradient(circle at 60% 60%, rgba(181, 145, 91, 0.18), rgba(24, 21, 18, 0.08) 54%, transparent 74%)',
        }}
      />

      {/* Fine tailoring pinstripe texture (subtle echo of the blazer in the brand avatar) */}
      <div
        className="absolute inset-0 opacity-[0.025] dark:opacity-[0.03]"
        style={{
          backgroundImage:
            'repeating-linear-gradient(90deg, currentColor 0px, currentColor 1px, transparent 1px, transparent 28px)',
        }}
      />
    </div>
  );
}
