
import React, { useEffect, useMemo, useRef, useCallback, useState } from 'react';
import { useGesture } from '@use-gesture/react';
import './DomeGallery.css';

const DEFAULT_IMAGES = [
  {
    src: 'https://images.unsplash.com/photo-1755331039789-7e5680e26e8f?q=80&w=774&auto=format&fit=crop',
    alt: 'Abstract art'
  },
  {
    src: 'https://images.unsplash.com/photo-1755569309049-98410b94f66d?q=80&w=772&auto=format&fit=crop',
    alt: 'Modern sculpture'
  },
  {
    src: 'https://images.unsplash.com/photo-1755497595318-7e5e3523854f?q=80&w=774&auto=format&fit=crop',
    alt: 'Digital artwork'
  },
  {
    src: 'https://images.unsplash.com/photo-1755353985163-c2a0fe5ac3d8?q=80&w=774&auto=format&fit=crop',
    alt: 'Contemporary art'
  },
  {
    src: 'https://images.unsplash.com/photo-1745965976680-d00be7dc0377?q=80&w=774&auto=format&fit=crop',
    alt: 'Geometric pattern'
  },
  {
    src: 'https://images.unsplash.com/photo-1752588975228-21f44630bb3c?q=80&w=774&auto=format&fit=crop',
    alt: 'Textured surface'
  },
  {
    src: 'https://pbs.twimg.com/media/Gyla7NnXMAAXSo_?format=jpg&name=large',
    alt: 'Social media image'
  }
];

const DEFAULTS = {
  maxVerticalRotationDeg: 5,
  dragSensitivity: 20,
  enlargeTransitionMs: 300,
  segments: 35
};

const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

const normalizeAngle = d => ((d % 360) + 360) % 360;

const wrapAngleSigned = deg => {
  const a = (((deg + 180) % 360) + 360) % 360;
  return a - 180;
};

const getDataNumber = (el, name, fallback) => {
  const attr = el.dataset[name] ?? el.getAttribute(`data-${name}`);
  const n = attr == null ? NaN : parseFloat(attr);
  return Number.isFinite(n) ? n : fallback;
};

function buildItems(pool, seg) {
  const xCols = Array.from({ length: seg }, (_, i) => -37 + i * 2);
  const evenYs = [-4, -2, 0, 2, 4];
  const oddYs = [-3, -1, 1, 3, 5];

  const coords = xCols.flatMap((x, c) => {
    const ys = c % 2 === 0 ? evenYs : oddYs;
    return ys.map(y => ({ x, y, sizeX: 2, sizeY: 2 }));
  });

  const totalSlots = coords.length;

  if (pool.length === 0) {
    return coords.map(c => ({ ...c, src: '', alt: '' }));
  }

  const normalizedImages = pool.map(image => {
    if (typeof image === 'string') {
      return { src: image, alt: '' };
    }

    return { src: image.src || '', alt: image.alt || '' };
  });

  const usedImages = Array.from(
    { length: totalSlots },
    (_, i) => normalizedImages[i % normalizedImages.length]
  );

  for (let i = 1; i < usedImages.length; i++) {
    if (usedImages[i].src === usedImages[i - 1].src) {
      for (let j = i + 1; j < usedImages.length; j++) {
        if (usedImages[j].src !== usedImages[i].src) {
          const tmp = usedImages[i];
          usedImages[i] = usedImages[j];
          usedImages[j] = tmp;
          break;
        }
      }
    }
  }

  return coords.map((c, i) => ({
    ...c,
    src: usedImages[i].src,
    alt: usedImages[i].alt
  }));
}

function computeItemBaseRotation(offsetX, offsetY, sizeX, sizeY, segments) {
  const unit = 360 / segments / 2;
  const rotateY = unit * (offsetX + (sizeX - 1) / 2);
  const rotateX = unit * (offsetY - (sizeY - 1) / 2);

  return { rotateX, rotateY };
}

export default function DomeGallery({
  images = DEFAULT_IMAGES,
  fit = 0.5,
  fitBasis = 'auto',
  minRadius = 600,
  maxRadius = 900,
  padFactor = 0.25,
  overlayBlurColor = '#120f17',
  maxVerticalRotationDeg = DEFAULTS.maxVerticalRotationDeg,
  dragSensitivity = DEFAULTS.dragSensitivity,
  enlargeTransitionMs = DEFAULTS.enlargeTransitionMs,
  segments = DEFAULTS.segments,
  dragDampening = 2,
  openedImageWidth = '400px',
  openedImageHeight = '400px',
  imageBorderRadius = '12px',
  openedImageBorderRadius = '24px',
  grayscale = false
}) {
  const rootRef = useRef(null);
  const mainRef = useRef(null);
  const sphereRef = useRef(null);

  const rotationRef = useRef({ x: 0, y: 0 });
  const startRotationRef = useRef({ x: 0, y: 0 });
  const draggingRef = useRef(false);

  const [openedImage, setOpenedImage] = useState(null);

  const items = useMemo(
    () => buildItems(images, segments),
    [images, segments]
  );

  const applyTransform = useCallback(() => {
    if (!sphereRef.current) return;

    const { x, y } = rotationRef.current;

    sphereRef.current.style.transform =
      `translateZ(calc(var(--radius) * -1)) rotateX(${x}deg) rotateY(${y}deg)`;
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const updateSize = () => {
      const width = root.clientWidth;
      const height = root.clientHeight;

      const basis = Math.min(width, height);
      const radius = clamp(
        basis * (fit || 0.5),
        minRadius,
        maxRadius
      );

      root.style.setProperty('--radius', `${radius}px`);
      root.style.setProperty('--segments-x', segments);
      root.style.setProperty('--segments-y', 5);
      root.style.setProperty('--viewer-pad', `${Math.max(24, basis * padFactor)}px`);
      root.style.setProperty('--overlay-blur-color', overlayBlurColor);
      root.style.setProperty('--tile-radius', imageBorderRadius);
      root.style.setProperty('--enlarge-radius', openedImageBorderRadius);
      root.style.setProperty(
        '--image-filter',
        grayscale ? 'grayscale(1)' : 'none'
      );

      applyTransform();
    };

    updateSize();

    const observer = new ResizeObserver(updateSize);
    observer.observe(root);

    return () => observer.disconnect();
  }, [
    fit,
    fitBasis,
    minRadius,
    maxRadius,
    padFactor,
    overlayBlurColor,
    segments,
    imageBorderRadius,
    openedImageBorderRadius,
    grayscale,
    applyTransform
  ]);

  useEffect(() => {
    applyTransform();
  }, [applyTransform]);

  useGesture(
    {
      onDragStart: () => {
        draggingRef.current = true;
        startRotationRef.current = { ...rotationRef.current };
      },

      onDrag: ({ movement: [mx, my], first }) => {
        if (first) {
          startRotationRef.current = { ...rotationRef.current };
        }

        const sensitivity = dragSensitivity / 100;

        const nextY =
          startRotationRef.current.y + mx * sensitivity;

        const nextX = clamp(
          startRotationRef.current.x - my * sensitivity,
          -maxVerticalRotationDeg,
          maxVerticalRotationDeg
        );

        rotationRef.current = {
          x: nextX,
          y: nextY
        };

        applyTransform();
      },

      onDragEnd: () => {
        draggingRef.current = false;
      }
    },
    {
      target: mainRef,
      eventOptions: { passive: false },
      drag: {
        filterTaps: true,
        threshold: 4
      }
    }
  );

  const openImage = image => {
    if (draggingRef.current) return;
    setOpenedImage(image);
  };

  const closeImage = useCallback(() => {
    setOpenedImage(null);
  }, []);

  useEffect(() => {
    if (!openedImage) return;

    const handleKeyDown = event => {
      if (event.key === 'Escape') {
        closeImage();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [openedImage, closeImage]);

  return (
    <div
      className="sphere-root"
      ref={rootRef}
      data-enlarging={openedImage ? 'true' : 'false'}
    >
      <main className="sphere-main" ref={mainRef}>
        <div className="stage">
          <div className="sphere" ref={sphereRef}>
            {items.map((item, index) => {
              const baseRotation = computeItemBaseRotation(
                item.x,
                item.y,
                item.sizeX,
                item.sizeY,
                segments
              );

              return (
                <div
                  className="item"
                  key={`${item.src}-${index}`}
                  style={{
                    '--offset-x': item.x,
                    '--offset-y': item.y,
                    '--item-size-x': item.sizeX,
                    '--item-size-y': item.sizeY,
                    '--rot-y': `${360 / segments / 2}deg`,
                    '--rot-x': `${360 / segments / 2}deg`,
                    '--base-rotate-x': `${baseRotation.rotateX}deg`,
                    '--base-rotate-y': `${baseRotation.rotateY}deg`
                  }}
                >
                  <div
                    className="item__image"
                    role="button"
                    tabIndex={0}
                    onClick={() => openImage(item)}
                    onKeyDown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openImage(item);
                      }
                    }}
                  >
                    <img
                      src={item.src}
                      alt={item.alt || `Gallery image ${index + 1}`}
                      draggable="false"
                      loading="lazy"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="overlay" />
        <div className="overlay--blur" />
      </main>

      {openedImage && (
        <div className="viewer">
          <div
            className="scrim"
            onClick={closeImage}
          />

          <div
            className="frame"
            style={{
              width: openedImageWidth,
              height: openedImageHeight,
              maxWidth: '90vw',
              maxHeight: '85vh',
              pointerEvents: 'auto',
              position: 'relative',
              zIndex: 30
            }}
          >
            <div
              className="enlarge"
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                borderRadius: openedImageBorderRadius,
                overflow: 'hidden',
                opacity: 1,
                transform: 'none'
              }}
            >
              <img
                src={openedImage.src}
                alt={openedImage.alt || 'Enlarged gallery image'}
              />
            </div>
          </div>
        </div>
      )}

      <div className="edge-fade edge-fade--top" />
      <div className="edge-fade edge-fade--bottom" />
    </div>
  );
}
