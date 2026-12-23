import { motion } from 'framer-motion'
import Icon from '../Icons.jsx'
import SectionHead from './SectionHead.jsx'
import { products } from '../data.js'

const ease = [0.22, 1, 0.36, 1]

function spotlight(e) {
  const r = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
}

export default function Products() {
  return (
    <section className="section" id="products">
      <SectionHead
        index="04"
        label="Our Products"
        title="One vision,"
        accent="six platforms."
        sub="Intelligent SaaS platforms across travel, automation, fintech, lending and trading."
      />

      <div className="products">
        {products.map((p, i) => (
          <motion.a
            href={p.url}
            target="_blank"
            rel="noreferrer"
            className={`product${p.parent ? ' is-parent' : ''}`}
            key={p.name}
            onMouseMove={spotlight}
            initial={{ opacity: 0, y: 50 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.8, ease, delay: (i % 3) * 0.1 }}
          >
            <div className="p-top">
              <span className="p-icon">
                <Icon name={p.icon} size={22} />
              </span>
              {p.parent ? <span className="p-badge mono">Parent product</span> : <span className="mono p-num">0{i + 1}</span>}
            </div>
            <span className="mono p-tag">{p.tag}</span>
            <h3 className="p-name">{p.name}</h3>
            <p className="p-desc">{p.desc}</p>
            <span className="p-link mono">
              {p.domain}
              <Icon name="arrow" size={15} />
            </span>
          </motion.a>
        ))}
      </div>
    </section>
  )
}
