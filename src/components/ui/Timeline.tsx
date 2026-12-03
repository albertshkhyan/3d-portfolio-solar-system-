import { motion } from 'framer-motion'
import { Calendar, MapPin, Building2 } from 'lucide-react'
import type { Experience } from '../../types'

interface TimelineProps {
  experiences: Experience[]
}

const itemVariants = {
  hidden: { opacity: 0, x: -20 },
  visible: { opacity: 1, x: 0 },
}

export function Timeline({ experiences }: TimelineProps) {
  return (
    <ol 
      className="timeline" 
      role="list" 
      aria-label="Work experience timeline"
    >
      <div className="timeline-line" aria-hidden="true" />
      
      {experiences.map((exp, index) => {
        const highlights = Array.isArray(exp.description) ? exp.description : [exp.description]

        return (
          <motion.li
            key={index}
            variants={itemVariants}
            initial="hidden"
            animate="visible"
            transition={{ 
              delay: index * 0.1, 
              type: 'spring', 
              damping: 25, 
              stiffness: 200 
            }}
            className="relative mb-8 last:mb-0"
            aria-label={`${exp.title} at ${exp.company}, ${exp.period}`}
          >
            <motion.div
              data-current={index === 0 || undefined}
              className="timeline-dot top-5"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: index * 0.1 + 0.2, type: 'spring' }}
              aria-hidden="true"
            />
            
            <article className="glass-card p-4 sm:p-5 @container">
              {/* Title and dates side by side when the card is wide enough, stacked otherwise */}
              <header className="flex flex-col gap-2 mb-3 @xs:flex-row @xs:items-start @xs:justify-between @xs:gap-4">
                <div className="min-w-0">
                  <h3 className="card-title text-ink mb-1">{exp.title}</h3>
                  <div className="flex items-center gap-1.5 text-accent">
                    <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="text-[13px] font-medium">{exp.company}</span>
                  </div>
                </div>
                
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-3 shrink-0 @xs:flex-col @xs:items-end">
                  <time className="flex items-center gap-1.5">
                    <Calendar className="w-3 h-3" aria-hidden="true" />
                    <span>{exp.period}</span>
                  </time>
                  {exp.location && (
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3 h-3" aria-hidden="true" />
                      <span>{exp.location}</span>
                    </div>
                  )}
                </div>
              </header>

              <ul className="space-y-1.5 text-[13px] text-ink-2 leading-relaxed" role="list">
                {highlights.map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <span
                      className="mt-[0.6em] h-1 w-1 shrink-0 rounded-full bg-ink-3"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              {exp.technologies && exp.technologies.length > 0 && (
                <ul 
                  className="flex flex-wrap gap-1.5 mt-4 pt-3 border-t border-line"
                  role="list"
                  aria-label="Technologies used"
                >
                  {exp.technologies.map((tech: string, i: number) => (
                    <li
                      key={i}
                      className="px-2 py-0.5 text-[11px] font-medium 
                                 bg-white/5 text-ink-2 rounded-md
                                 hover:bg-white/10 hover:text-ink
                                 transition-colors duration-150"
                    >
                      {tech}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </motion.li>
        )
      })}
    </ol>
  )
}
