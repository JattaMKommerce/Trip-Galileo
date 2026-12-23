import { useEffect, useRef, useState } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import QRCode from 'qrcode'
import Icon from '../Icons.jsx'
import SectionHead from './SectionHead.jsx'
import { saveContact } from './Hero.jsx'
import { person, vcard } from '../data.js'

const ease = [0.22, 1, 0.36, 1]

function CopyBtn({ value, label }) {
  const [done, setDone] = useState(false)
  const copy = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(value)
      setDone(true)
      setTimeout(() => setDone(false), 1600)
    } catch {
      /* clipboard unavailable */
    }
  }
  return (
    <button className={`copy ${done ? 'done' : ''}`} onClick={copy} aria-label={`Copy ${label}`}>
      <Icon name={done ? 'check' : 'copy'} size={14} />
      <span className="mono">{done ? 'Copied' : 'Copy'}</span>
    </button>
  )
}

function Field({ label, value, href, copy, delay, wide }) {
  const inner = (
    <>
      <span className="f-label mono">{label}</span>
      <span className="f-value">{value}</span>
    </>
  )
  return (
    <motion.div
      className={`field${wide ? ' wide' : ''}`}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.7, ease, delay }}
    >
      {href ? (
        <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">
          {inner}
        </a>
      ) : (
        <div>{inner}</div>
      )}
      {copy && <CopyBtn value={copy} label={label.toLowerCase()} />}
    </motion.div>
  )
}

const bars = Array.from({ length: 46 }, (_, i) => 1 + ((i * 7 + (i % 5) * 3) % 4))

export default function Ticket() {
  const [qr, setQr] = useState('')
  const ref = useRef(null)
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [4, -4]), { stiffness: 140, damping: 18 })
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-5, 5]), { stiffness: 140, damping: 18 })
  const glareX = useTransform(mx, [-0.5, 0.5], ['0%', '100%'])

  useEffect(() => {
    QRCode.toString(vcard, {
      type: 'svg',
      margin: 0,
      errorCorrectionLevel: 'M',
      color: { dark: '#0A1022', light: '#00000000' },
    }).then(setQr)
  }, [])

  const onMove = (e) => {
    if (window.matchMedia('(hover: none)').matches) return
    const r = ref.current.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width - 0.5)
    my.set((e.clientY - r.top) / r.height - 0.5)
  }

  return (
    <section className="section" id="contact">
      <SectionHead
        index="01"
        label="Contact Card"
        title="Your travel desk,"
        accent="one tap away."
        sub="Tap any detail to call, write or visit. Scan the code to save the contact straight to your phone."
      />

      <motion.div
        className="ticket-stage"
        ref={ref}
        onMouseMove={onMove}
        onMouseLeave={() => {
          mx.set(0)
          my.set(0)
        }}
        initial={{ opacity: 0, y: 60, rotateX: 18 }}
        whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 1.1, ease }}
      >
        <motion.article className="ticket" style={{ rotateX: rx, rotateY: ry }}>
          <motion.div className="ticket-glare" style={{ '--gx': glareX }} />

          <div className="ticket-main">
            <div className="ticket-top">
              <div className="t-brand">
                <span className="t-logo">
                  <Icon name="plane" size={16} />
                </span>
                <span className="mono">TripGalileo · Boarding Pass</span>
              </div>
              <span className="mono t-class">First Class Service</span>
            </div>

            <div className="route">
              <div>
                <span className="mono r-label">From</span>
                <span className="r-code">BLR</span>
                <span className="mono r-city">Bangalore</span>
              </div>
              <div className="r-path">
                <span className="r-dash" />
                <span className="r-plane">
                  <Icon name="plane" size={18} style={{ transform: 'rotate(45deg)' }} />
                </span>
                <span className="r-dash" />
              </div>
              <div className="r-end">
                <span className="mono r-label">To</span>
                <span className="r-code">ANY</span>
                <span className="mono r-city">Where you dream</span>
              </div>
            </div>

            <div className="fields">
              <Field label="Name" value={person.name} delay={0.1} />
              <Field label="Designation" value={person.role} delay={0.16} />
              <Field
                label="Contact"
                value={person.phoneDisplay}
                href={`tel:${person.phoneIntl}`}
                copy={person.phone}
                delay={0.22}
              />
              <Field
                label="Website"
                value={person.website}
                href={person.websiteUrl}
                copy={person.websiteUrl}
                delay={0.28}
              />
              <Field
                label="Email"
                value={person.email}
                href={`mailto:${person.email}`}
                copy={person.email}
                delay={0.34}
                wide
              />
            </div>
          </div>

          <div className="perf" aria-hidden="true" />

          <aside className="ticket-stub">
            <span className="mono stub-label">Scan to save</span>
            <div className="qr" dangerouslySetInnerHTML={{ __html: qr }} aria-label="QR code to save contact" role="img" />
            <button className="stub-btn mono" onClick={saveContact}>
              <Icon name="save" size={14} /> Add to contacts
            </button>
            <div className="barcode" aria-hidden="true">
              {bars.map((w, i) => (
                <span key={i} style={{ width: w }} />
              ))}
            </div>
            <span className="mono stub-seat">Seat · 01A &nbsp; Gate · TG</span>
          </aside>
        </motion.article>
      </motion.div>
    </section>
  )
}
