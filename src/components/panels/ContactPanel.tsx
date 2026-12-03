import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Mail, Github, Linkedin, FileText, MapPin, Copy, Check } from 'lucide-react'
import { GlassPanel } from '../ui/GlassPanel'
import { PlanetImage } from '../ui/PlanetImage'
import { ABOUT_CONTENT, CONTACT_CONTENT } from '../../data/portfolio'
import { PANEL_PADDING, TITLE_SPACING, staggerContainer, fadeInUp } from './shared'

const CONTACT_LINKS = [
  {
    name: 'Email',
    href: `mailto:${CONTACT_CONTENT.email}`,
    icon: Mail,
    value: CONTACT_CONTENT.email,
    label: 'Send an email',
  },
  {
    name: 'GitHub',
    href: CONTACT_CONTENT.github,
    icon: Github,
    value: 'albertshkhyan',
    label: 'View GitHub profile',
  },
  {
    name: 'LinkedIn',
    href: CONTACT_CONTENT.linkedin,
    icon: Linkedin,
    value: 'Albert Shkhyan',
    label: 'Connect on LinkedIn',
  },
  {
    name: 'Résumé',
    href: CONTACT_CONTENT.resumeSite,
    icon: FileText,
    value: 'Full résumé and project list',
    label: 'Open the full résumé site',
  },
]

export function ContactPanel() {
  return (
    <GlassPanel className={`${PANEL_PADDING} max-w-md`}>
      <motion.section
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        aria-labelledby="contact-title"
      >
        <motion.div variants={fadeInUp} className="flex items-start gap-4 mb-5">
          <PlanetImage sectionId="contact" size="lg" />
          <div className="flex-1 min-w-0">
            <h2 id="contact-title" className={`section-title ${TITLE_SPACING}`}>
              Get in Touch
            </h2>
            <p className="section-subtitle">The best ways to reach me</p>
          </div>
        </motion.div>

        <nav className="space-y-3" aria-label="Contact links">
          {CONTACT_LINKS.map((link, index) => {
            const Icon = link.icon
            const isEmail = link.href.startsWith('mailto:')
            return (
              <motion.div key={link.name} variants={fadeInUp} custom={index} className="relative">
                <motion.a
                  href={link.href}
                  // mailto opens the mail app; only web profiles open in a new tab
                  {...(isEmail ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
                  aria-label={link.label}
                  className={`flex items-center gap-4 p-4 glass-card glass-card-interactive group focus-ring ${isEmail ? 'pr-24' : ''}`}
                >
                  <div
                    className="p-2.5 rounded-lg bg-white/5 text-ink-2 group-hover:text-accent transition-colors"
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-[15px] text-ink">{link.name}</p>
                    <p className="text-[13px] text-ink-2 truncate">{link.value}</p>
                  </div>
                </motion.a>
                {isEmail && <CopyButton text={link.value} />}
              </motion.div>
            )
          })}
        </nav>

        <motion.p variants={fadeInUp} className="flex items-center gap-2 mt-4 text-[13px] text-ink-3">
          <MapPin className="w-4 h-4" aria-hidden="true" />
          <span>{ABOUT_CONTENT.location}</span>
        </motion.p>
      </motion.section>
    </GlassPanel>
  )
}

/** Copies the email address: mailto links often do nothing on desktops without a mail app. */
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      // Clipboard blocked (permissions / insecure context): the address stays selectable in the card
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? 'Email address copied' : 'Copy email address'}
      className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg
                 bg-white/5 border border-white/10 text-[12px] font-medium text-ink
                 hover:text-ink hover:bg-white/10 transition-colors focus-ring"
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
      ) : (
        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
      )}
      <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
    </button>
  )
}
