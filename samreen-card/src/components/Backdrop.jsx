import { motion, useScroll, useTransform } from 'framer-motion'

export default function Backdrop() {
  const { scrollYProgress } = useScroll()
  const y1 = useTransform(scrollYProgress, [0, 1], ['0vh', '-40vh'])
  const y2 = useTransform(scrollYProgress, [0, 1], ['0vh', '30vh'])

  return (
    <div className="backdrop" aria-hidden="true">
      <motion.span className="blob b1" style={{ y: y1 }} />
      <motion.span className="blob b2" style={{ y: y2 }} />
      <span className="blob b3" />
      <span className="grid" />
      <svg className="flightpath" viewBox="0 0 1440 900" preserveAspectRatio="none">
        <path d="M-40 760 C 300 640, 420 180, 820 240 S 1300 120, 1500 60" />
      </svg>
      <span className="grain" />
    </div>
  )
}
