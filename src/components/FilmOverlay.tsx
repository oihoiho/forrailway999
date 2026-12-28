import { SCENES } from '../engine/timeline';
import { site } from '../data/portfolio';

interface FilmOverlayProps {
  scene: number;
  disabled: boolean;
  soundOn: boolean;
  onToggleSound: () => void;
  onScrollCue: () => void;
  onJump: (scene: number) => void;
  atStart: boolean;
  onEnter: () => void;
}

export default function FilmOverlay({
  scene,
  disabled,
  soundOn,
  onToggleSound,
  onScrollCue,
  onJump,
  atStart,
  onEnter,
}: FilmOverlayProps) {
  const isHidden = disabled || scene >= 6;
  const tabIndex = isHidden ? -1 : 0;

  return (
    <div className={`film-ui${isHidden ? ' is-hidden' : ''}`} aria-hidden={isHidden}>
      <div className={`welcome${atStart ? '' : ' is-gone'}`}>
        <p className="welcome-name">{site.name}</p>
        <p className="welcome-role">Web designer &amp; developer</p>
        <div className="welcome-actions">
          <button type="button" className="btn btn-solid" onClick={onEnter} tabIndex={tabIndex}>
            Enter with sound
          </button>
          <button type="button" className="btn btn-line" onClick={() => onJump(SCENES.length - 1)} tabIndex={tabIndex}>
            Skip to portfolio
          </button>
        </div>
        <p className="welcome-hint">or scroll to begin</p>
      </div>

      <button
        type="button"
        className={`sound-toggle${soundOn ? ' is-on' : ''}`}
        onClick={onToggleSound}
        aria-label={soundOn ? 'Mute soundtrack' : 'Play soundtrack'}
        aria-pressed={soundOn}
        title={soundOn ? 'Sound on — mute soundtrack' : 'Sound off — play soundtrack'}
        tabIndex={tabIndex}
      >
        <span className="sound-pulse" aria-hidden="true" />
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 9.5V14.5H7.4L12.2 18.4V5.6L7.4 9.5H4Z"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {soundOn ? (
            <>
              <path d="M15.4 9.2C16.6 10.2 17.3 11.5 17.3 13C17.3 14.4 16.6 15.8 15.4 16.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              <path d="M18.2 6.6C20 8.1 21 10.4 21 13C21 15.5 20 17.8 18.2 19.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </>
          ) : (
            <path d="M15.5 8.2L20.5 16.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          )}
        </svg>
      </button>

      <nav className="film-rail" aria-label="Film scenes">
        <span className="rail-line" aria-hidden="true">
          <span className="rail-fill" />
        </span>
        <div className="rail-dots">
          {SCENES.map((item, index) => (
            <button
              key={item.label}
              type="button"
              className={`rail-dot${index === scene ? ' is-active' : ''}`}
              onClick={() => onJump(index)}
              aria-label={`Go to ${item.label}`}
              aria-current={index === scene ? 'step' : undefined}
              tabIndex={tabIndex}
            >
              <span aria-hidden="true" />
            </button>
          ))}
        </div>
      </nav>

      <button
        type="button"
        className="scroll-cue"
        onClick={onScrollCue}
        aria-label="Advance the film"
        title="Scroll to begin"
        tabIndex={tabIndex}
      >
        <span className="cue-track" aria-hidden="true">
          <span className="cue-dot" />
        </span>
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M3.5 6L8 10.5L12.5 6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
