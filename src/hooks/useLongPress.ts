import { useCallback, useRef } from 'react';
import type { TouchEvent as ReactTouchEvent } from 'react';

interface LongPressOptions {
  delay?: number;
  moveThreshold?: number;
  onLongPress: (coords: { x: number; y: number }) => void;
}

/**
 * Touch long-press recognizer (~450ms) that cancels cleanly on scroll/swipe movement
 * and prevents accidental link navigation after firing.
 */
export function useLongPress({
  delay = 440,
  moveThreshold = 10,
  onLongPress,
}: LongPressOptions) {
  const timerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const triggeredRef = useRef(false);

  const clear = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const onTouchStart = useCallback(
    (e: ReactTouchEvent) => {
      if (e.touches.length !== 1) return;
      const touch = e.touches[0]!;
      triggeredRef.current = false;
      startPosRef.current = { x: touch.clientX, y: touch.clientY };
      clear();
      timerRef.current = window.setTimeout(() => {
        triggeredRef.current = true;
        onLongPress({ x: touch.clientX, y: touch.clientY });
      }, delay);
    },
    [clear, delay, onLongPress],
  );

  const onTouchMove = useCallback(
    (e: ReactTouchEvent) => {
      if (!startPosRef.current || e.touches.length !== 1) {
        clear();
        return;
      }
      const touch = e.touches[0]!;
      const dx = Math.abs(touch.clientX - startPosRef.current.x);
      const dy = Math.abs(touch.clientY - startPosRef.current.y);
      if (dx > moveThreshold || dy > moveThreshold) {
        clear();
      }
    },
    [clear, moveThreshold],
  );

  const onTouchEnd = useCallback(() => {
    clear();
  }, [clear]);

  const consumeTriggered = useCallback(() => {
    if (triggeredRef.current) {
      triggeredRef.current = false;
      return true;
    }
    return false;
  }, []);

  return {
    handlers: {
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel: clear,
    },
    consumeTriggered,
  };
}
