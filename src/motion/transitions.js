// src/motion/transitions.js
// CrisisBridge centralized transition configs

export const spring = {
  type: 'spring',
  stiffness: 350,
  damping: 26,
}

export const springBouncy = {
  type: 'spring',
  stiffness: 450,
  damping: 20,
}

export const springGentle = {
  type: 'spring',
  stiffness: 200,
  damping: 30,
}

export const ease = {
  duration: 0.35,
  ease: [0.22, 1, 0.36, 1],
}

export const easeFast = {
  duration: 0.2,
  ease: [0.22, 1, 0.36, 1],
}

export const easeLayout = {
  duration: 0.3,
  ease: [0.22, 1, 0.36, 1],
}

export const slow = {
  duration: 0.6,
  ease: [0.22, 1, 0.36, 1],
}

// Standard child item transition used with stagger containers
export const staggerChild = {
  duration: 0.4,
  ease: [0.22, 1, 0.36, 1],
}

// Reduced motion versions (near-instant, preserves state changes)
export const reducedMotion = {
  duration: 0.01,
}
