// src/components/ui/GlassCard.jsx
// Reusable glassmorphism card component with 3 depth levels

export default function GlassCard({ children, level = 1, className = '', onClick, hover = false }) {
  const levels = {
    1: 'glass-1',
    2: 'glass-2',
    3: 'glass-3',
  }

  return (
    <div
      onClick={onClick}
      className={ounded-2xl    }
    >
      {children}
    </div>
  )
}
