import { motion } from 'framer-motion'
import MathGlobe from './MathGlobe.jsx'
import Icon from '../Icons.jsx'
import SectionHead from './SectionHead.jsx'
import { tripgalileo, person } from '../data.js'

const ease = [0.22, 1, 0.36, 1]

function GlobeCard() {
  return (
    <motion.div
      className="globe-card"
      initial={{ opacity: 0, scale: 0.88 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 1.2, ease }}
    >
      <MathGlobe />
      <div className="globe-tag mono">
        <span className="pulse" /> Live routes from Bangalore · drag to spin
      </div>
    </motion.div>
  )
}

export default function Parent() {
  return (
    <section className="section parent" id="tripgalileo">
      <SectionHead index="05" label="Parent Product" title="Travel, beautifully" accent="handled." />

      <div className="parent-grid">
        <GlobeCard />

        <div className="parent-copy">
          <motion.div
            className="tg-logo"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, ease }}
          >
            <span className="tg-mark">
              <Icon name="plane" size={20} />
            </span>
            <span className="tg-word">
              Trip<em>Galileo</em>
            </span>
          </motion.div>

          <motion.h3
            className="display-sm"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, ease, delay: 0.1 }}
          >
            {tripgalileo.tagline}
          </motion.h3>

          <motion.p
            className="parent-intro"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, ease, delay: 0.2 }}
          >
            {tripgalileo.intro}
          </motion.p>

          <div className="offerings">
            {tripgalileo.offerings.map((o, i) => (
              <motion.div
                className="offering"
                key={o.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-30px' }}
                transition={{ duration: 0.7, ease, delay: 0.1 + i * 0.08 }}
              >
                <span className="o-icon">
                  <Icon name={o.icon} size={20} />
                </span>
                <div>
                  <h4>{o.title}</h4>
                  <p>{o.text}</p>
                </div>
              </motion.div>
            ))}
          </div>

          <motion.a
            className="btn btn-gold"
            href={person.websiteUrl}
            target="_blank"
            rel="noreferrer"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, ease, delay: 0.3 }}
          >
            Explore tripgalileo.com <Icon name="arrow" size={17} />
          </motion.a>
        </div>
      </div>

      <div className="marquee" aria-label="Popular destinations">
        <div className="marquee-track">
          {[0, 1].map((k) => (
            <div className="marquee-group" key={k} aria-hidden={k === 1}>
              {tripgalileo.destinations.map((d) => (
                <span className="dest" key={d}>
                  {d}
                  <span className="dest-star">✦</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
