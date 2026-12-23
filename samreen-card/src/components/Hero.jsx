import { useEffect, useRef, useState } from 'react'
import { motion, useAnimationFrame, useMotionValue, useSpring, useTransform } from 'framer-motion'
import Icon from '../Icons.jsx'
import { person, vcard } from '../data.js'

const ease = [0.22, 1, 0.36, 1]

export function saveContact() {
  const blob = new Blob([vcard], { type: 'text/vcard;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'Samreen-M-D-TripGalileo.vcf'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Typewriter({ text, start, delay = 0 }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!start) return
    let i = 0
    let iv
    const t = setTimeout(() => {
      iv = setInterval(() => {
        i += 1
        setN(i)
        if (i >= text.length) clearInterval(iv)
      }, 85)
    }, delay)
    return () => {
      clearTimeout(t)
      clearInterval(iv)
    }
  }, [start, text, delay])
  return (
    <span className="typewriter" aria-label={text}>
      <span aria-hidden="true">{text.slice(0, n)}</span>
      <span className="caret" aria-hidden="true" />
    </span>
  )
}

function SplitName({ word, start, delay, italic }) {
  return (
    <span className={`name-word${italic ? ' italic' : ''}`} aria-hidden="true">
      {word.split('').map((ch, i) => (
        <span className="char-mask" key={i}>
          <motion.span
            className="char"
            initial={{ y: '110%', rotate: 8 }}
            animate={start ? { y: '0%', rotate: 0 } : {}}
            transition={{ duration: 0.9, ease, delay: delay + i * 0.045 }}
          >
            {ch === ' ' ? ' ' : ch}
          </motion.span>
        </span>
      ))}
    </span>
  )
}

/*
  3D elliptical orbit:
    P(t) = R(φ) · [a·cos t, b·sin t]        (ellipse tilted by φ)
    depth z(t) = sin t                     (front half when z > 0)
    heading θ(t) = atan2(P'(t))            (plane always faces along the tangent)
    scale(t) = 0.72 + 0.38·(z + 1)/2       (perspective: bigger when closer)
  The plane passes behind the photo on the back half, in front of it on the front half.
*/
const TILT = (-16 * Math.PI) / 180

function Orbit({ start, host }) {
  const [size, setSize] = useState({ w: 0, h: 0 })
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rot = useMotionValue(0)
  const sc = useMotionValue(1)
  const zi = useMotionValue(6)

  useEffect(() => {
    const el = host.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.offsetWidth, h: el.offsetHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [host])

  const a = size.w * 0.66
  const b = size.h * 0.14
  const c = Math.cos(TILT)
  const s = Math.sin(TILT)

  useAnimationFrame((time) => {
    if (!a) return
    const t = (time / 1000) * 0.6
    const ex = a * Math.cos(t)
    const ey = b * Math.sin(t)
    x.set(ex * c - ey * s)
    y.set(ex * s + ey * c)
    const dx = -a * Math.sin(t)
    const dy = b * Math.cos(t)
    const heading = Math.atan2(dx * s + dy * c, dx * c - dy * s)
    rot.set((heading * 180) / Math.PI + 45)
    const z = Math.sin(t)
    sc.set(0.72 + 0.38 * ((z + 1) / 2))
    zi.set(z > 0 ? 6 : 1)
  })

  const deg = (TILT * 180) / Math.PI
  const ring = (front) => (
    <svg className={`orbit-svg ${front ? 'front' : 'back'}`} width={size.w} height={size.h} aria-hidden="true">
      <defs>
        <clipPath id={front ? 'orbit-front' : 'orbit-back'}>
          <rect x={-size.w} y={front ? 0 : -size.h} width={size.w * 2} height={size.h} />
        </clipPath>
      </defs>
      <g transform={`translate(${size.w / 2} ${size.h / 2}) rotate(${deg})`}>
        <ellipse
          rx={a}
          ry={b}
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="3 6"
          clipPath={`url(#${front ? 'orbit-front' : 'orbit-back'})`}
        />
      </g>
    </svg>
  )

  if (!size.w) return null
  // .orbit is a plain box (no transform/opacity) so its children share the portrait's
  // stacking context: back ring under the photo, front ring + plane over it.
  const show = { initial: { opacity: 0 }, animate: start ? { opacity: 1 } : {}, transition: { duration: 1.2, delay: 0.9 } }
  return (
    <div className="orbit">
      <motion.div className="orbit-layer back" {...show}>{ring(false)}</motion.div>
      <motion.div className="orbit-layer front" {...show}>{ring(true)}</motion.div>
      <motion.span className="orbit-plane" style={{ x, y, rotate: rot, scale: sc, zIndex: zi }} {...show}>
        <Icon name="plane" size={20} />
      </motion.span>
    </div>
  )
}

function Portrait({ start }) {
  const ref = useRef(null)
  const tiltRef = useRef(null)
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [7, -7]), { stiffness: 120, damping: 16 })
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-9, 9]), { stiffness: 120, damping: 16 })

  const onMove = (e) => {
    const r = ref.current.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width - 0.5)
    my.set((e.clientY - r.top) / r.height - 0.5)
  }
  const onLeave = () => {
    mx.set(0)
    my.set(0)
  }

  return (
    <div className="portrait-wrap" ref={ref} onMouseMove={onMove} onMouseLeave={onLeave}>
      <motion.div className="portrait-tilt" ref={tiltRef} style={{ rotateX: rx, rotateY: ry }}>
        <Orbit start={start} host={tiltRef} />

        {/* offset gold frame */}
        <motion.div
          className="frame-ghost"
          initial={{ opacity: 0, x: 0, y: 0 }}
          animate={start ? { opacity: 1, x: 18, y: 18 } : {}}
          transition={{ duration: 1.1, ease, delay: 0.9 }}
        />

        {/* arch photo with curtain reveal */}
        <motion.div
          className="portrait"
          initial={{ clipPath: 'inset(100% 0% 0% 0%)' }}
          animate={start ? { clipPath: 'inset(0% 0% 0% 0%)' } : {}}
          transition={{ duration: 1.3, ease: [0.76, 0, 0.24, 1], delay: 0.15 }}
        >
          <motion.picture
            initial={{ scale: 1.35 }}
            animate={start ? { scale: 1 } : {}}
            transition={{ duration: 1.8, ease, delay: 0.15 }}
          >
            <source srcSet="./samreen.webp" type="image/webp" />
            <img src="./samreen.jpg" alt="Samreen M D, Tour Manager at TripGalileo" width="900" height="988" />
          </motion.picture>
          <div className="portrait-sheen" />
        </motion.div>

        {/* floating chips */}
        <motion.div
          className="chip chip-a"
          initial={{ opacity: 0, x: -30 }}
          animate={start ? { opacity: 1, x: 0 } : {}}
          transition={{ duration: 0.8, ease, delay: 1.4 }}
        >
          <span className="pulse" /> Available for bookings
        </motion.div>
        <motion.div
          className="chip chip-b"
          initial={{ opacity: 0, x: 30 }}
          animate={start ? { opacity: 1, x: 0 } : {}}
          transition={{ duration: 0.8, ease, delay: 1.6 }}
        >
          <Icon name="globe" size={15} /> Domestic &amp; International
        </motion.div>
      </motion.div>
    </div>
  )
}

export default function Hero({ ready }) {
  const [shared, setShared] = useState(false)

  const share = async () => {
    const data = { title: 'Samreen M D · Tour Manager', text: 'Samreen M D, Tour Manager at TripGalileo', url: location.href }
    try {
      if (navigator.share) await navigator.share(data)
      else {
        await navigator.clipboard.writeText(location.href)
        setShared(true)
        setTimeout(() => setShared(false), 2000)
      }
    } catch {
      /* user cancelled */
    }
  }

  const fade = (d) => ({
    initial: { opacity: 0, y: 24 },
    animate: ready ? { opacity: 1, y: 0 } : {},
    transition: { duration: 0.9, ease, delay: d },
  })

  return (
    <section className="hero" id="top">
      <motion.header className="topbar" {...fade(0.1)}>
        <a href="#top" className="brand">
          <span className="brand-mark">S</span>
          <span className="mono">Samreen M D</span>
        </a>
        <nav className="topnav mono">
          <a href="#contact">Contact</a>
          <a href="#card">Card</a>
          <a href="#company">Company</a>
          <a href="#products">Products</a>
          <a href="#tripgalileo">TripGalileo</a>
        </nav>
      </motion.header>

      <div className="hero-grid">
        <Portrait start={ready} />

        <div className="hero-copy">
          <motion.p className="eyebrow mono" {...fade(0.5)}>
            <span className="line" /> TripGalileo · Travel Desk
          </motion.p>

          <h1 className="name" aria-label={person.name}>
            <SplitName word={person.first} start={ready} delay={0.55} />
            <SplitName word={person.last} start={ready} delay={0.85} italic />
          </h1>

          <motion.div className="role" {...fade(1.1)}>
            <span className="role-dot" />
            <Typewriter text={person.role} start={ready} delay={1300} />
          </motion.div>

          <motion.p className="hero-intro" {...fade(1.35)}>
            Your personal point of contact for curated holidays, flawless itineraries and stress-free journeys,
            from the first enquiry to the trip home.
          </motion.p>

          <motion.ul className="quick" {...fade(1.5)}>
            <li>
              <a href={`tel:${person.phoneIntl}`}>
                <Icon name="phone" size={17} />
                <span>{person.phoneDisplay}</span>
              </a>
            </li>
            <li>
              <a href={`mailto:${person.email}`}>
                <Icon name="mail" size={17} />
                <span>{person.email}</span>
              </a>
            </li>
            <li>
              <a href={person.websiteUrl} target="_blank" rel="noreferrer">
                <Icon name="globe" size={17} />
                <span>{person.website}</span>
              </a>
            </li>
          </motion.ul>

          <motion.div className="actions" {...fade(1.65)}>
            <a className="btn btn-gold" href={`tel:${person.phoneIntl}`}>
              <Icon name="phone" size={17} /> Call now
            </a>
            <button className="btn btn-ghost" onClick={saveContact}>
              <Icon name="save" size={17} /> Save contact
            </button>
            <button className="btn btn-icon" onClick={share} aria-label="Share this card">
              <Icon name={shared ? 'check' : 'share'} size={18} />
            </button>
          </motion.div>
        </div>
      </div>

      <motion.a
        href="#contact"
        className="scroll-cue mono"
        initial={{ opacity: 0 }}
        animate={ready ? { opacity: 1 } : {}}
        transition={{ delay: 2.2, duration: 0.8 }}
      >
        <span className="scroll-line" /> Scroll
      </motion.a>
    </section>
  )
}
