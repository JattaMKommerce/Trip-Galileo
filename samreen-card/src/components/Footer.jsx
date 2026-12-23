import { motion } from 'framer-motion'
import Icon from '../Icons.jsx'
import { person, company } from '../data.js'

const ease = [0.22, 1, 0.36, 1]

export default function Footer() {
  return (
    <footer className="footer">
      <motion.h2
        className="footer-title"
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 1, ease }}
      >
        Let&rsquo;s plan your <em>next journey.</em>
      </motion.h2>

      <div className="footer-links">
        <a href={`tel:${person.phoneIntl}`} className="f-link">
          <Icon name="phone" size={18} />
          <span>
            <small className="mono">Call</small>
            {person.phoneDisplay}
          </span>
        </a>
        <a href={`mailto:${person.email}`} className="f-link">
          <Icon name="mail" size={18} />
          <span>
            <small className="mono">Email</small>
            {person.email}
          </span>
        </a>
        <a href={person.websiteUrl} target="_blank" rel="noreferrer" className="f-link">
          <Icon name="globe" size={18} />
          <span>
            <small className="mono">Website</small>
            {person.website}
          </span>
        </a>
      </div>

      <div className="footer-base mono">
        <span>
          {person.name} · {person.role}
        </span>
        <span>
          TripGalileo is a product of{' '}
          <a href={company.url} target="_blank" rel="noreferrer">
            {company.name}
          </a>
        </span>
        <span>© {new Date().getFullYear()}</span>
      </div>
    </footer>
  )
}
