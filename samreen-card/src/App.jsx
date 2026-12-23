import { useEffect, useState } from 'react'
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring } from 'framer-motion'
import Preloader from './components/Preloader.jsx'
import Hero from './components/Hero.jsx'
import Ticket from './components/Ticket.jsx'
import VisitingCard from './components/VisitingCard.jsx'
import Company from './components/Company.jsx'
import Products from './components/Products.jsx'
import Parent from './components/Parent.jsx'
import Footer from './components/Footer.jsx'
import Dock from './components/Dock.jsx'
import Backdrop from './components/Backdrop.jsx'

export default function App() {
  const [ready, setReady] = useState(false)
  const { scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.3 })

  useEffect(() => {
    const t = setTimeout(() => setReady(true), 1900)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    document.documentElement.style.overflow = ready ? '' : 'hidden'
  }, [ready])

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>{!ready && <Preloader key="pre" />}</AnimatePresence>
      <motion.div className="progress" style={{ scaleX: progress }} />
      <Backdrop />
      <main>
        <Hero ready={ready} />
        <Ticket />
        <VisitingCard />
        <Company />
        <Products />
        <Parent />
      </main>
      <Footer />
      <Dock ready={ready} />
    </MotionConfig>
  )
}
