import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import Icon from '../Icons.jsx'
import SectionHead from './SectionHead.jsx'

const ease = [0.22, 1, 0.36, 1]

/*
 * The card is a damped harmonic oscillator on three axes.
 *   θ  flip angle (rotateY) — springs to the nearest face, 0° or 180°
 *   φx, φy  pointer tilt — springs toward the pointer's offset
 * Each frame integrates  a = −k(x − target) − c·v  with semi-implicit Euler,
 * which is stable for the small dt of a display frame. With c < 2√k the
 * flip slightly overshoots and settles, like a real card snapping round.
 * Lighting follows the surface normal: n = R_x(φx)·R_y(θ)·ẑ, and the glare
 * sits where the reflected light leaves the card.
 */
const K_FLIP = 90
const C_FLIP = 11
const K_TILT = 140
const C_TILT = 16

export default function VisitingCard() {
  const cardRef = useRef(null)
  const shadowRef = useRef(null)
  const glareRef = useRef(null)
  const state = useRef({
    theta: 0, vTheta: 0, target: 0,
    tx: 0, vtx: 0, txTarget: 0,
    ty: 0, vty: 0, tyTarget: 0,
    drag: null, t0: performance.now(),
  })
  const [face, setFace] = useState('front')

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf
    let last = performance.now()
    const s = state.current

    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 1 / 30)
      last = now

      if (!s.drag) {
        if (reduce) {
          s.theta = s.target
          s.vTheta = 0
        } else {
          s.vTheta += (-K_FLIP * (s.theta - s.target) - C_FLIP * s.vTheta) * dt
          s.theta += s.vTheta * dt
        }
      }

      // Idle drift: a slow Lissajous path (ratio 2:3) so the card is never quite still.
      const idle = reduce || s.drag ? 0 : 1
      const t = (now - s.t0) / 1000
      const lx = idle * 2.2 * Math.sin(t * 0.6)
      const ly = idle * 3.0 * Math.sin(t * 0.9 + Math.PI / 4)

      s.vtx += (-K_TILT * (s.tx - (s.txTarget + lx)) - C_TILT * s.vtx) * dt
      s.tx += s.vtx * dt
      s.vty += (-K_TILT * (s.ty - (s.tyTarget + ly)) - C_TILT * s.vty) * dt
      s.ty += s.vty * dt

      const el = cardRef.current
      if (el) {
        el.style.transform = `rotateX(${s.tx.toFixed(3)}deg) rotateY(${(s.theta + s.ty).toFixed(3)}deg)`

        // Surface normal z-component tells how face-on the card is.
        const th = ((s.theta + s.ty) * Math.PI) / 180
        const ph = (s.tx * Math.PI) / 180
        const nx = Math.sin(th)
        const nz = Math.cos(th) * Math.cos(ph)
        const ny = -Math.sin(ph)
        const facing = Math.abs(nz)

        if (shadowRef.current) {
          shadowRef.current.style.transform = `translateX(${(nx * -18).toFixed(2)}px) scaleX(${(0.25 + 0.75 * facing).toFixed(3)})`
          shadowRef.current.style.opacity = (0.35 + 0.45 * facing).toFixed(3)
        }
        if (glareRef.current) {
          // Light from upper-left; glare slides opposite the normal.
          const gx = 50 - nx * 160 * Math.sign(nz || 1)
          const gy = 30 + ny * 160
          glareRef.current.style.setProperty('--gx', `${gx.toFixed(1)}%`)
          glareRef.current.style.setProperty('--gy', `${gy.toFixed(1)}%`)
        }

        const showing = Math.cos(th) >= 0 ? 'front' : 'back'
        setFace((f) => (f === showing ? f : showing))
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const flip = () => {
    const s = state.current
    s.target = s.target === 0 ? 180 : 0
    s.vTheta += (s.target === 180 ? 1 : -1) * 120
  }

  const onPointerMove = (e) => {
    const s = state.current
    const r = e.currentTarget.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width - 0.5
    const py = (e.clientY - r.top) / r.height - 0.5
    if (s.drag) {
      const dx = e.clientX - s.drag.x
      s.drag.moved = Math.max(s.drag.moved, Math.abs(dx))
      // 1 card-width of drag ≈ 180°.
      s.theta = s.drag.theta + (dx / r.width) * 180
      const now = performance.now()
      s.vTheta = ((s.theta - s.drag.lastTheta) / Math.max(now - s.drag.lastT, 1)) * 1000
      s.drag.lastTheta = s.theta
      s.drag.lastT = now
      return
    }
    if (e.pointerType === 'mouse') {
      s.txTarget = -py * 10
      s.tyTarget = px * 14
    }
  }

  const onPointerDown = (e) => {
    const s = state.current
    e.currentTarget.setPointerCapture?.(e.pointerId)
    s.drag = { x: e.clientX, theta: s.theta, lastTheta: s.theta, lastT: performance.now(), moved: 0 }
  }

  const onPointerUp = () => {
    const s = state.current
    const d = s.drag
    s.drag = null
    if (!d) return
    if (d.moved < 6) {
      flip()
      return
    }
    // Project where the card would coast to, then snap to the nearest face.
    const projected = s.theta + s.vTheta * 0.18
    s.target = 180 * Math.round(projected / 180)
    // Shift by whole turns so the target is 0° or 180° and θ never winds up.
    const wrap = 360 * Math.floor(s.target / 360)
    s.theta -= wrap
    s.target -= wrap
  }

  const onLeave = () => {
    const s = state.current
    s.txTarget = 0
    s.tyTarget = 0
  }

  return (
    <section className="section" id="card">
      <SectionHead
        index="02"
        label="Visiting Card"
        title="The card,"
        accent="in your pocket."
        sub="Tap or swipe to turn it over. Download either side to share it anywhere."
      />

      <motion.div
        className="vcard-stage"
        initial={{ opacity: 0, y: 60 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 1.1, ease }}
      >
        <div
          className="vcard-hit"
          role="button"
          tabIndex={0}
          aria-label={`Visiting card, showing the ${face}. Press to turn it over.`}
          onPointerMove={onPointerMove}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={onLeave}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              flip()
            }
          }}
        >
          <div className="vcard" ref={cardRef}>
            <div className="vcard-face vcard-front">
              <picture>
                <source srcSet="./card-front.webp" type="image/webp" />
                <img src="./card-front.jpg" alt="TripGalileo visiting card, front: The Art of Luxury Holidays" draggable="false" />
              </picture>
            </div>
            <div className="vcard-face vcard-back">
              <picture>
                <source srcSet="./card-back.webp" type="image/webp" />
                <img
                  src="./card-back.jpg"
                  alt="Visiting card, back: Samreen M D, Tour Manager, +91 88847 00008, samreen.md@tripgalileo.com"
                  draggable="false"
                />
              </picture>
            </div>
            <div className="vcard-glare" ref={glareRef} aria-hidden="true" />
          </div>
          <div className="vcard-shadow" ref={shadowRef} aria-hidden="true" />
        </div>

        <div className="vcard-actions">
          <button className="btn btn-gold" onClick={flip}>
            <Icon name="flip" size={16} /> Turn over
          </button>
          <a className="btn btn-ghost" href="./card-front.jpg" download="Samreen-M-D-Card-Front.jpg">
            <Icon name="download" size={16} /> Front
          </a>
          <a className="btn btn-ghost" href="./card-back.jpg" download="Samreen-M-D-Card-Back.jpg">
            <Icon name="download" size={16} /> Back
          </a>
        </div>
        <p className="vcard-face-label mono" aria-hidden="true">
          <span className={face === 'front' ? 'on' : ''}>Front</span>
          <span className="sep" />
          <span className={face === 'back' ? 'on' : ''}>Back</span>
        </p>
      </motion.div>
    </section>
  )
}
