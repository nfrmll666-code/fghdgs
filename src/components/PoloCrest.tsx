import { motion } from 'motion/react';

interface PoloCrestProps {
  className?: string;
  animate?: boolean;
}

export function PoloCrest({ className = 'w-9 h-9', animate = true }: PoloCrestProps) {
  return (
    <div className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
        aria-hidden="true"
      >
        <motion.circle
          cx="32"
          cy="32"
          r="29"
          stroke="currentColor"
          strokeWidth="1.35"
          className="text-[#181512] dark:text-[#C9A76E]"
          initial={animate ? { pathLength: 0.2, opacity: 0.4 } : false}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        />
        <circle
          cx="32"
          cy="32"
          r="25"
          stroke="currentColor"
          strokeWidth="0.75"
          strokeDasharray="2 3"
          className="text-[#9A7B4F]/65 dark:text-[#C9A76E]/45"
        />
        <path
          d="M21 20C21 18.8954 21.8954 18 23 18H41C42.1046 18 43 18.8954 43 20V31.5C43 39.2 36.2 44.6 32 46.5C27.8 44.6 21 39.2 21 31.5V20Z"
          className="fill-[#181512] dark:fill-[#1F1C18] stroke-[#B5915B] dark:stroke-[#C9A76E]"
          strokeWidth="1.4"
        />
        <motion.path
          d="M25 40L39 22M39 22L42 24.5"
          stroke="#C9A76E"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={animate ? { pathLength: 0 } : false}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.65, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
        />
        <text
          x="31.5"
          y="36.5"
          textAnchor="middle"
          fill="#F5F2EB"
          style={{
            fontFamily: 'Cormorant Garamond, Georgia, serif',
            fontSize: '18px',
            fontWeight: 700,
            letterSpacing: '0.02em',
          }}
        >
          R
        </text>
      </svg>
    </div>
  );
}
