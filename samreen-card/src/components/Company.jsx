import { useEffect, useRef } from 'react'
import { animate, motion, useInView, useScroll, useTransform } from 'framer-motion'
import Icon from '../Icons.jsx'
import SectionHead from './SectionHead.jsx'
import { company } from '../data.js'

const ease = [0.22, 1, 0.36, 1]

function Count({ to, plain }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-40px' })
  useEffect(() => {
    if (!inView) return
    const from = plain ? to - 25 : 0
    const c = animate(from, to, {
      duration: 1.8,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = Math.round(v)
      },
    })
    return () => c.stop()
  }, [inView, to, plain])
  return <span ref={ref}>{plain ? to - 25 : 0}</span>
}

export default function Company() {
  const tlRef = useRef(null)
  const { scrollYProgress } = useScroll({ target: tlRef, offset: ['start 85%', 'end 55%'] })
  const fill = useTransform(scrollYProgress, [0, 1], ['0%', '100%'])

  return (
    <section className="section" id="company">
      <SectionHead index="03" label="Company Info" title="Built by" accent="Jatta M Kommerce." />

      <div className="company-grid">
        <motion.div
          className="company-intro card"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.9, ease }}
        >
          <span className="mono tag">{company.name}</span>
          <h3 className="display-sm">{company.headline}</h3>
          <p>{company.about}</p>
          <a className="link-arrow mono" href={company.url} target="_blank" rel="noreferrer">
            jattamkommerce.com <Icon name="arrow" size={15} />
          </a>
        </motion.div>

        <div className="stats">
          {company.stats.map((s, i) => (
            <motion.div
              className="stat card"
              key={s.label}
              initial={{ opacity: 0, y: 30, scale: 0.96 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.8, ease, delay: i * 0.08 }}
            >
              <span className="stat-num">
                <Count to={s.value} plain={s.plain} />
              </span>
              <span className="mono stat-label">{s.label}</span>
            </motion.div>
          ))}
        </div>
      </div>

      <motion.blockquote
        className="mission"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 1, ease }}
      >
        <span className="mono tag">Our mission</span>
        <p>
          One mission: to <em>simplify</em>, <em>automate</em>, and <em>scale</em> businesses with AI.
        </p>
      </motion.blockquote>

      <div className="timeline" ref={tlRef}>
        <div className="tl-rail">
          <motion.span className="tl-fill" style={{ '--fill': fill }} />
        </div>
        {company.timeline.map((t, i) => (
          <motion.div
            className="tl-item"
            key={t.year}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.7, ease, delay: i * 0.1 }}
          >
            <span className="tl-dot" />
            <span className="tl-year">{t.year}</span>
            <span className="tl-text">{t.text}</span>
          </motion.div>
        ))}
      </div>

      <div className="company-foot">
        <motion.div
          className="principles"
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-40px' }}
          variants={{ show: { transition: { staggerChildren: 0.06 } } }}
        >
          <span className="mono tag">Core principles</span>
          <div className="pills">
            {company.principles.map((p) => (
              <motion.span
                className="pill"
                key={p}
                variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { ease, duration: 0.6 } } }}
              >
                {p}
              </motion.span>
            ))}
          </div>
        </motion.div>

        <motion.address
          className="office card"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.8, ease }}
        >
          <span className="office-pin">
            <Icon name="pin" size={20} />
          </span>
          <div>
            <span className="mono tag">{company.office.label}</span>
            {company.office.lines.map((l) => (
              <span className="office-line" key={l}>
                {l}
              </span>
            ))}
          </div>
        </motion.address>
      </div>
    </section>
  )
}
