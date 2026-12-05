import { AnimatePresence, motion } from 'motion/react';
import { REDUCED_TRANSITION, SPRING_OVERLAY } from '@/lib/motion';

interface ToastProps {
  message: string | null;
  reducedMotion: boolean;
}

/**
 * L6 Telemetry Confirmation Toast (2px radius + 2px left --accent-primary status bar)
 */
export function Toast({ message, reducedMotion }: ToastProps) {
  return (
    <div
      className="fixed top-4 inset-x-0 flex justify-center pointer-events-none px-4"
      style={{ zIndex: 'var(--z-toast)' }}
      role="status"
      aria-live="polite"
    >
      <AnimatePresence>
        {message && (
          <motion.div
            key={message}
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={reducedMotion ? REDUCED_TRANSITION : SPRING_OVERLAY}
            className="lm-panel rounded-[2px] pl-3 pr-3.5 py-2 flex items-center gap-2.5 text-[12px] font-medium whitespace-nowrap"
            style={{
              color: 'var(--text-primary)',
              borderLeft: '2px solid var(--accent-primary)',
            }}
          >
            <span
              className="w-1.5 h-1.5 rotate-45 shrink-0"
              style={{ background: 'var(--accent-primary)' }}
              aria-hidden="true"
            />
            <span>{message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
