import { motion } from 'framer-motion'
import Icon from '../Icons.jsx'
import { saveContact } from './Hero.jsx'
import { person } from '../data.js'

export default function Dock({ ready }) {
  return (
    <motion.nav
      className="dock"
      aria-label="Quick contact"
      initial={{ y: 120 }}
      animate={ready ? { y: 0 } : {}}
      transition={{ type: 'spring', stiffness: 160, damping: 20, delay: 2.2 }}
    >
      <a href={`tel:${person.phoneIntl}`} className="dock-btn primary">
        <Icon name="phone" size={18} />
        <span>Call</span>
      </a>
      <a href={`mailto:${person.email}`} className="dock-btn">
        <Icon name="mail" size={18} />
        <span>Email</span>
      </a>
      <a href={person.websiteUrl} target="_blank" rel="noreferrer" className="dock-btn">
        <Icon name="globe" size={18} />
        <span>Website</span>
      </a>
      <button onClick={saveContact} className="dock-btn">
        <Icon name="save" size={18} />
        <span>Save</span>
      </button>
    </motion.nav>
  )
}
