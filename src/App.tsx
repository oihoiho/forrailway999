import { useCallback, useEffect, useRef, useState } from 'react';
import { ParticleEngine } from './engine/ParticleEngine';
import { Soundtrack } from './audio/Soundtrack';
import { SCENES } from './engine/timeline';
import { filmTranscript, site } from './data/portfolio';
import FilmOverlay from './components/FilmOverlay';
import Portfolio from './components/Portfolio';

const JUMP_TARGETS = [0.0, 0.252, 0.454, 0.634, 0.771, 0.888, 1.0];

function getFilmRange(track: HTMLElement | null): number {
  if (!track) return 1;
  return Math.max(1, track.offsetHeight);
}

export default function App() {
  const initialReduced =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [reducedMotion, setReducedMotion] = useState(initialReduced);
  const [scene, setScene] = useState(0);
  const [soundOn, setSoundOn] = useState(false);
  const [filmFailed, setFilmFailed] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ParticleEngine | null>(null);
  const soundtrackRef = useRef<Soundtrack | null>(null);
  const userMutedRef = useRef(false);
  const sceneRef = useRef(0);
  const reducedRef = useRef(reducedMotion);
  const soundOnRef = useRef(soundOn);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  // Create the audio engine (silent until a user gesture).
  useEffect(() => {
    soundtrackRef.current = new Soundtrack();
    return () => {
      soundtrackRef.current?.disable();
      soundtrackRef.current = null;
    };
  }, []);

  // React to operating-system motion preferences.
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => {
      reducedRef.current = media.matches;
      setReducedMotion(media.matches);
      engineRef.current?.setReducedMotion(media.matches);
    };
    if (media.addEventListener) media.addEventListener('change', onChange);
    else media.addListener(onChange);
    return () => {
      if (media.removeEventListener) media.removeEventListener('change', onChange);
      else media.removeListener(onChange);
    };
  }, []);

  // Boot the WebGL particle film.
  useEffect(() => {
    const canvas = canvasRef.current;
    const track = trackRef.current;
    if (!canvas || !track) return;

    const root = document.documentElement;
    root.style.setProperty('--reveal', '0');
    root.style.setProperty('--ui-opacity', '0');
    root.style.setProperty('--cue-opacity', '0');

    const engine = new ParticleEngine({
      canvas,
      track,
      reducedMotion: reducedRef.current,
      callbacks: {
        onProgress: (p, velocity, dt) => {
          soundtrackRef.current?.update(p, velocity, dt);
        },
        onScene: (nextScene) => {
          sceneRef.current = nextScene;
          setScene(nextScene);
          if (nextScene >= 6) {
            const soundtrack = soundtrackRef.current;
            if (soundtrack?.isEnabled) {
              soundtrack.disable();
              setSoundOn(false);
            }
          }
        },
        onError: () => {
          setFilmFailed(true);
        },
      },
    });
    engineRef.current = engine;
    void engine.start();

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // If WebGL is unavailable, collapse the film and show the portfolio immediately.
  useEffect(() => {
    const root = document.documentElement;
    if (filmFailed) {
      root.dataset.filmFailed = 'true';
      root.style.setProperty('--reveal', '1');
      root.style.setProperty('--ui-opacity', '0');
      root.dataset.revealed = 'true';
    }
    return () => {
      if (filmFailed) delete root.dataset.filmFailed;
    };
  }, [filmFailed]);

  const toggleSound = useCallback(async () => {
    const soundtrack = soundtrackRef.current;
    if (!soundtrack) return;
    if (soundOnRef.current) {
      userMutedRef.current = true;
      soundtrack.disable();
      setSoundOn(false);
      return;
    }
    userMutedRef.current = false;
    const ok = await soundtrack.enable();
    setSoundOn(ok);
  }, []);

  // Audio may start only after a user gesture. Starting to scroll counts as a gesture,
  // and clicking the sound toggle gives an explicit way to start it on every browser.
  useEffect(() => {
    const tryStart = () => {
      if (userMutedRef.current) return;
      if (sceneRef.current >= 6) return;
      const soundtrack = soundtrackRef.current;
      if (!soundtrack || soundtrack.isEnabled) return;
      void soundtrack.enable().then((ok) => {
        if (ok) setSoundOn(true);
      });
    };

    const onWheel = () => {
      if (window.scrollY > 4) tryStart();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Spacebar'].includes(event.key)) tryStart();
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (target?.closest('button, a, input, textarea, select')) return;
      tryStart();
    };
    const onTouchStart = () => tryStart();

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('touchstart', onTouchStart);
    };
  }, []);

  const scrollToProgress = useCallback(
    (progress: number) => {
      const target = Math.round(getFilmRange(trackRef.current) * progress);
      window.scrollTo({
        top: target,
        behavior: reducedRef.current ? 'auto' : 'smooth',
      });
    },
    [],
  );

  const handleScrollCue = useCallback(() => {
    scrollToProgress(0.08);
  }, [scrollToProgress]);

  const handleJump = useCallback(
    (targetScene: number) => {
      const target = JUMP_TARGETS[Math.max(0, Math.min(JUMP_TARGETS.length - 1, targetScene))] ?? 0;
      if (target >= 1) {
        const track = trackRef.current;
        window.scrollTo({
          top: track ? track.offsetHeight : 0,
          behavior: reducedRef.current ? 'auto' : 'smooth',
        });
      } else {
        scrollToProgress(target);
      }
    },
    [scrollToProgress],
  );

  return (
    <div className={`site${filmFailed ? ' site--film-failed' : ''}`}>
      <a className="skip-link" href="#portfolio">
        Skip the film and go to the portfolio
      </a>

      <canvas ref={canvasRef} className="film-canvas" aria-hidden="true" />
      <div className="film-vignette" aria-hidden="true" />
      <div className="film-glow" aria-hidden="true" />
      <div className="film-flash" aria-hidden="true" />

      <FilmOverlay
        scene={scene}
        disabled={filmFailed}
        soundOn={soundOn}
        onToggleSound={() => {
          void toggleSound();
        }}
        onScrollCue={handleScrollCue}
        onJump={handleJump}
      />

      <header className="site-header">
        <a className="wordmark" href="#intro" aria-label={`${site.name} — back to introduction`}>
          <span className="wordmark-full">{site.name}</span>
          <span className="wordmark-short" aria-hidden="true">
            MB<span>.</span>
          </span>
        </a>
        <nav className="site-nav" aria-label="Portfolio">
          <a href="#work">Work</a>
          <a href="#capabilities" className="nav-capabilities">
            Capabilities
          </a>
          <a href="#contact">Contact</a>
        </nav>
      </header>

      <div ref={trackRef} className="film-track">
        <div className="sr-only">
          <h2>Film transcript</h2>
          <p>
            A scroll-driven film made from particles. Scroll to advance. The phrases that form in particles are:
          </p>
          <ol>
            {filmTranscript.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          <p>The film ends in silence and reveals the portfolio below.</p>
        </div>
      </div>

      <Portfolio reducedMotion={reducedMotion} />
    </div>
  );
}
