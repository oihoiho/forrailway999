import { useEffect, useState, type CSSProperties } from 'react';
import { capabilities, projects, site, intro, type Project } from '../data/portfolio';
import { ArrowDown, ArrowRight, ArrowUpRight } from './Icons';

interface PortfolioProps {
  reducedMotion: boolean;
}

function ProjectRow({ project, reverse }: { project: Project; reverse: boolean }) {
  const linkProps = project.external
    ? { target: '_blank', rel: 'noreferrer noopener' }
    : {};

  return (
    <article
      className={`project reveal${reverse ? ' project--reverse' : ''}`}
      aria-labelledby={`project-title-${project.id}`}
    >
      <div className="project-meta">
        <div className="project-topline">
          <span className="project-index">{project.index}</span>
          <span className="project-category">{project.category}</span>
        </div>
        <h3 id={`project-title-${project.id}`} className="project-name">
          {project.name}
        </h3>
        <p className="project-desc">{project.description}</p>
        <dl className="project-details">
          <div className="project-detail">
            <dt>Role</dt>
            <dd>{project.role}</dd>
          </div>
          <div className="project-detail">
            <dt>Technologies</dt>
            <dd>
              <ul className="tech-list" aria-label={`Technologies used for ${project.name}`}>
                {project.technologies.map((tech) => (
                  <li key={tech}>{tech}</li>
                ))}
              </ul>
            </dd>
          </div>
        </dl>
        <a className="project-link" href={project.href} {...linkProps}>
          <span>{project.linkLabel}</span>
          <ArrowUpRight />
        </a>
      </div>

      <div className="project-media">
        <a
          className="project-visual"
          href={project.href}
          aria-label={`${project.linkLabel}: ${project.name}`}
          tabIndex={-1}
          {...linkProps}
        >
          <div className="project-frame">
            <img
              src={project.image}
              alt={project.imageAlt}
              width={1440}
              height={1000}
              loading="lazy"
              decoding="async"
            />
            <span className="project-sheen" aria-hidden="true" />
          </div>
        </a>
        {project.previewNote ? <p className="project-note">{project.previewNote}</p> : null}
      </div>
    </article>
  );
}

export default function Portfolio({ reducedMotion }: PortfolioProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>('.reveal'));
    if (reducedMotion || !('IntersectionObserver' in window)) {
      elements.forEach((el) => el.classList.add('is-inview'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-inview');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [reducedMotion]);

  const mailtoHref = `mailto:${site.email}?subject=${encodeURIComponent('Project enquiry')}&body=${encodeURIComponent(
    'Hello Max,\n\nI have a project in mind.\n\nWhat I want to build:\n\nTimeline:\n\nThanks,',
  )}`;

  const copyEmail = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(site.email);
      } else {
        const temp = document.createElement('textarea');
        temp.value = site.email;
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        temp.remove();
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = mailtoHref;
    }
  };

  const replayFilm = () => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <main id="portfolio" className="portfolio">
      <section id="intro" className="portfolio-hero" aria-labelledby="intro-title">
        <div className="container hero-inner">
          <div className="hero-reveal">
            <p className="eyebrow hero-eyebrow">
              <span className="eyebrow-line" aria-hidden="true" />
              {intro.eyebrow}
            </p>
            <h1 id="intro-title" className="hero-title">
              <span className="hero-line">{intro.headingLead}</span>
              <span className="hero-line">{intro.headingQuiet}</span>
              <span className="hero-line">
                <em>{intro.headingItalic}</em>
              </span>
            </h1>
            <div className="hero-lower">
              <p className="hero-body">{intro.body}</p>
              <div className="hero-actions">
                <a className="btn btn-solid" href="#work">
                  Explore selected work
                  <ArrowDown size={14} />
                </a>
                <a className="btn btn-line" href={mailtoHref}>
                  Start a conversation
                  <ArrowUpRight size={14} />
                </a>
              </div>
            </div>
          </div>

          <div className="hero-foot hero-reveal">
            <span className="hero-foot-note">{intro.note}</span>
            <a className="hero-scroll" href="#work">
              <span>Scroll to explore</span>
              <span className="hero-scroll-line" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <section id="work" className="section work-section" aria-labelledby="work-title">
        <div className="container">
          <header className="section-head reveal">
            <p className="eyebrow">
              <span className="eyebrow-num">01</span>
              Selected work
            </p>
            <h2 id="work-title" className="section-title">
              Work made to be <em>experienced.</em>
            </h2>
            <p className="section-lede">
              Websites, interfaces and digital structures — each shaped around a clear idea and built to feel
              effortless.
            </p>
          </header>

          <div className="projects">
            {projects.map((project, index) => (
              <ProjectRow key={project.id} project={project} reverse={index % 2 === 1} />
            ))}
          </div>
        </div>
      </section>

      <section id="capabilities" className="section capabilities-section" aria-labelledby="capabilities-title">
        <div className="container capabilities-layout">
          <div className="capabilities-intro reveal">
            <p className="eyebrow">
              <span className="eyebrow-num">02</span>
              Capabilities
            </p>
            <h2 id="capabilities-title" className="section-title">
              From first sketch to <em>final deploy.</em>
            </h2>
            <p className="section-lede">
              Seven disciplines, one continuous process. I move between design and code so the idea survives every
              handover.
            </p>
            <a className="text-link" href="#contact">
              <span>Discuss a project</span>
              <ArrowRight />
            </a>
          </div>

          <ol className="capabilities-list">
            {capabilities.map((capability, index) => (
              <li
                key={capability.index}
                className="capability reveal"
                style={{ '--delay': `${Math.min(index * 45, 270)}ms` } as CSSProperties}
              >
                <span className="capability-index">{capability.index}</span>
                <div className="capability-main">
                  <h3>{capability.title}</h3>
                  <p className="capability-desc">{capability.description}</p>
                  <p className="capability-detail">{capability.detail}</p>
                </div>
                <span className="capability-plus" aria-hidden="true">
                  +
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="contact" className="section contact-section" aria-labelledby="contact-title">
        <div className="container">
          <div className="contact-inner reveal">
            <p className="eyebrow">
              <span className="eyebrow-num">03</span>
              Contact
            </p>
            <h2 id="contact-title" className="contact-title">
              It starts with an idea.
              <br />
              <em>Let’s build yours.</em>
            </h2>
            <p className="contact-lede">
              Have a website, interface or interactive experience in mind? Tell me what you want to make — and what it
              should make people feel.
            </p>

            <div className="contact-primary">
              <a className="contact-email" href={mailtoHref}>
                {site.email}
                <ArrowUpRight size={22} />
              </a>
              <button type="button" className="copy-button" onClick={copyEmail}>
                {copied ? 'Copied' : 'Copy email'}
              </button>
            </div>

            <div className="contact-profiles">
              <span className="profiles-label">Elsewhere</span>
              <div className="profiles-list">
                {site.profiles.map((profile) => (
                  <a
                    key={profile.label}
                    href={profile.href}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="profile-link"
                  >
                    <span>{profile.label}</span>
                    <ArrowUpRight size={13} />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span className="footer-copy">© 2026 {site.name}</span>
          <span className="footer-note">Designed and built from particles.</span>
          <button type="button" className="footer-replay" onClick={replayFilm}>
            <span>Replay the film</span>
            <span aria-hidden="true">↑</span>
          </button>
        </div>
      </footer>
    </main>
  );
}
