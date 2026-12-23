import { motion } from 'framer-motion'
import Icon from '../Icons.jsx'

export default function Preloader() {
  return (
    <motion.div
      className="preloader"
      initial={{ clipPath: 'inset(0% 0% 0% 0%)' }}
      exit={{ clipPath: 'inset(0% 0% 100% 0%)' }}
      transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
    >
      <div className="pre-inner">
        <motion.span
          className="mono pre-label"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          TripGalileo · Now Boarding
        </motion.span>
        <div className="pre-track">
          <svg viewBox="0 0 300 60" preserveAspectRatio="none">
            <motion.path
              d="M4 50 C 90 50, 120 8, 296 10"
              fill="none"
              stroke="var(--gold)"
              strokeWidth="1.5"
              strokeDasharray="4 6"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.4, ease: 'easeInOut' }}
            />
          </svg>
          <motion.span
            className="pre-plane"
            initial={{ offsetDistance: '0%' }}
            animate={{ offsetDistance: '100%' }}
            transition={{ duration: 1.4, ease: 'easeInOut' }}
          >
            <Icon name="plane" size={20} style={{ transform: 'rotate(45deg)' }} />
          </motion.span>
        </div>
        <motion.h1
          className="pre-name"
          initial={{ opacity: 0, letterSpacing: '0.4em' }}
          animate={{ opacity: 1, letterSpacing: '0.02em' }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
        >
          Samreen <em>M D</em>
        </motion.h1>
      </div>
    </motion.div>
  )
}
