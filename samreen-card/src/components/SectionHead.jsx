import { motion } from 'framer-motion'

const ease = [0.22, 1, 0.36, 1]

export default function SectionHead({ index, label, title, accent, sub, align = 'left' }) {
  const words = title.split(' ')
  return (
    <div className={`section-head ${align}`}>
      <motion.p
        className="eyebrow mono"
        initial={{ opacity: 0, x: -16 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.7, ease }}
      >
        <span className="idx">{index}</span>
        <span className="line" />
        {label}
      </motion.p>
      <h2 className="section-title">
        {words.map((w, i) => (
          <span className="word-mask" key={i}>
            <motion.span
              initial={{ y: '105%' }}
              whileInView={{ y: '0%' }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.9, ease, delay: i * 0.06 }}
            >
              {w}
            </motion.span>
          </span>
        ))}
        {accent && (
          <span className="word-mask">
            <motion.em
              initial={{ y: '105%' }}
              whileInView={{ y: '0%' }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.9, ease, delay: words.length * 0.06 }}
            >
              {accent}
            </motion.em>
          </span>
        )}
      </h2>
      {sub && (
        <motion.p
          className="section-sub"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.8, ease, delay: 0.25 }}
        >
          {sub}
        </motion.p>
      )}
    </div>
  )
}
