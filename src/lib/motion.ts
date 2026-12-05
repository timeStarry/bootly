import type { Transition } from 'motion/react';

/**
 * Lumen Matrix 01 — Calibrated Instrument Motion Tokens
 * Every spring is damped for mechanical tactile clarity without rubbery overshoot.
 */
export const SPRING_DETENT: Transition = {
  type: 'spring',
  stiffness: 560,
  damping: 28,
  mass: 0.6,
};

export const SPRING_CONTROL: Transition = {
  type: 'spring',
  stiffness: 480,
  damping: 32,
  mass: 0.7,
};

export const SPRING_RAIL: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 36,
  mass: 0.75,
};

export const SPRING_PAGE: Transition = {
  type: 'spring',
  stiffness: 390,
  damping: 34,
  mass: 0.8,
};

export const SPRING_DRAG_SORT: Transition = {
  type: 'spring',
  stiffness: 440,
  damping: 34,
  mass: 0.72,
};

export const SPRING_OVERLAY: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 36,
  mass: 0.76,
};

export const EASE_INSTRUMENT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const REDUCED_TRANSITION: Transition = {
  duration: 0.1,
  ease: 'easeOut',
};
