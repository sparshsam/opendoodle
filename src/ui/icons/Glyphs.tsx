import type { CSSProperties, ReactNode } from 'react';

export type GlyphName =
  | 'graphite'
  | 'mechanical'
  | 'colored-pencil'
  | 'charcoal'
  | 'pastel'
  | 'crayon'
  | 'chalk'
  | 'ballpoint'
  | 'gel'
  | 'fountain'
  | 'fineliner'
  | 'brushpen'
  | 'sketchpen'
  | 'marker'
  | 'highlighter'
  | 'watercolor'
  | 'acrylic'
  | 'oil'
  | 'airbrush'
  | 'hard-eraser'
  | 'soft-eraser'
  | 'kneaded-eraser'
  | 'hand'
  | 'select'
  | 'lasso'
  | 'bucket'
  | 'shape'
  | 'smudge'
  | 'ruler'
  | 'stencil'
  | 'symmetry'
  | 'eyedropper'
  | 'undo'
  | 'redo'
  | 'layers'
  | 'more'
  | 'close'
  | 'plus'
  | 'minus'
  | 'trash'
  | 'eye'
  | 'eye-off'
  | 'lock'
  | 'unlock'
  | 'copy'
  | 'flip-h'
  | 'flip-v'
  | 'download'
  | 'upload'
  | 'help'
  | 'install'
  | 'back'
  | 'chevron-down'
  | 'chevron-right'
  | 'sliders'
  | 'palette'
  | 'sun'
  | 'moon'
  | 'check'
  | 'zoom-in'
  | 'zoom-out'
  | 'fit'
  | 'grid'
  | 'arrow-up'
  | 'arrow-down'
  | 'merge'
  | 'duplicate'
  | 'file'
  | 'book'
  | 'sparkle'
  | 'cut'
  | 'trash-selection'
  | 'place'
  | 'edit'
  | 'menu';

const P: Record<GlyphName, ReactNode> = {
  graphite: (
    <>
      <path d="M4 20l1.2-4.2L16.6 4.4a1.8 1.8 0 0 1 2.6 0l.4.4a1.8 1.8 0 0 1 0 2.6L8.2 18.8 4 20z" />
      <path d="M14.2 6.8l3 3" />
      <path d="M5.2 15.8l3 3" />
    </>
  ),
  mechanical: (
    <>
      <path d="M5 19l2.2-2.2 9.6-9.6a1.6 1.6 0 0 1 2.2 0l.3.3a1.6 1.6 0 0 1 0 2.2l-9.6 9.6L5 19z" />
      <path d="M3.5 20.5l1.5-1.5" />
      <path d="M16.2 5.6V3.8M18 3.8v1.4" />
      <path d="M8 16l2.2 2.2" />
    </>
  ),
  'colored-pencil': (
    <>
      <path d="M4 20l1.2-4.2L16.6 4.4a1.8 1.8 0 0 1 2.6 0l.4.4a1.8 1.8 0 0 1 0 2.6L8.2 18.8 4 20z" />
      <path d="M13 8l3 3M10.5 10.5l3 3" />
    </>
  ),
  charcoal: (
    <>
      <path d="M6.5 15.5l8-8a2 2 0 0 1 2.8 2.8l-8 8a2 2 0 0 1-2.8-2.8z" />
      <path d="M4.5 19.5l1.4-1.4M8.5 21l1-1M3 16.5l1-1" />
    </>
  ),
  pastel: (
    <>
      <path d="M7 16.5L15 6.5a2.4 2.4 0 0 1 3.4 3.4L8.5 17.5a2.4 2.4 0 0 1-3.4-3.4" />
      <path d="M17.5 14.5c2 1.2 2.6 3 1.4 4.4" strokeDasharray="0.1 3" />
    </>
  ),
  crayon: (
    <>
      <path d="M9.5 20.5L6 15.2V8.6l6-5.6 6 5.6v6.6l-3.5 5.3a2.5 2.5 0 0 1-5 0z" />
      <path d="M6.2 11h11.6M8.5 15h7" />
    </>
  ),
  chalk: (
    <>
      <path d="M7 15.5l8.5-6a2 2 0 0 1 2.6 2.8l-8.5 6A2 2 0 0 1 7 15.5z" />
      <circle cx="4.6" cy="20" r="0.6" fill="currentColor" />
      <circle cx="7.5" cy="21" r="0.5" fill="currentColor" />
      <circle cx="4" cy="17" r="0.5" fill="currentColor" />
    </>
  ),
  ballpoint: (
    <>
      <path d="M19.5 4.5l-2.4-.8-10.4 11 1 3.4 3.4 1 11-10.4-.8-2.4-1.8-1.8z" />
      <path d="M5.2 19.8l-1.4 1.4M4.4 17l2.6 2.6" />
    </>
  ),
  gel: (
    <>
      <rect x="8.2" y="2.8" width="7.6" height="17.4" rx="2.2" transform="rotate(35 12 12)" />
      <path d="M8.5 15.5l2.6 2.6M15 6.5l2.2 2.2" />
    </>
  ),
  fountain: (
    <>
      <path d="M19 5l-4.8 8.2-2.4.6-1-2.4L19 5z" />
      <path d="M12.2 11.6L4 20l1.4-8.4 3.6-2 3.2 2z" />
      <path d="M9 13.8l2.8 2.8" />
    </>
  ),
  fineliner: (
    <>
      <path d="M17.5 3.5l3 3-11 11-4 1 1-4 11-11z" />
      <path d="M5.5 14.5L3 21l6.5-2.5" />
      <path d="M14.5 6.5l3 3" />
    </>
  ),
  brushpen: (
    <>
      <path d="M19 4.5c1.4 1.4 1.2 3.6-.2 5.4l-5.2 6.4-3.8-3.8L16.2 4.7c.8-.8 2-.9 2.8-.2z" />
      <path d="M9.8 12.5L5 20l7.5-4.8" />
    </>
  ),
  sketchpen: (
    <>
      <path d="M18 4l2 2-9.6 12.6L6 16l12-12z" />
      <path d="M6 16l-2.2 4.8L9 19l-1-2.2z" />
      <path d="M15 7l2 2" />
    </>
  ),
  marker: (
    <>
      <path d="M15.5 3.5l5 5-10.8 10.8-5-5L15.5 3.5z" />
      <path d="M9.7 14.3l-4.2 4.2-1.2 2.8 2.8-1.2 4.2-4.2" />
      <path d="M3.5 14.5L9 9" />
    </>
  ),
  highlighter: (
    <>
      <path d="M9 14.5L16.5 4l4 3-7 11-4.5-3.5z" />
      <path d="M9 14.5l-3.8 3 1.2 2.5 3-1.8" />
      <path d="M3 20.5h8" />
    </>
  ),
  watercolor: (
    <>
      <path d="M18.8 4.2c1.2 1.2 1 3.2-.2 4.6L9.8 19l-3.6-3.6L16 5.2c.8-.8 2-.9 2.8-1z" />
      <path d="M6.2 15.4l-1 3.2 3.2-1" />
      <path d="M4 11.5c1.2-1.4 2.4-1.4 3.6 0s2.4 1.4 3.6 0" strokeDasharray="2 2" />
    </>
  ),
  acrylic: (
    <>
      <path d="M10 3.5h4v6l2.5 3.2V20a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7.3L10 9.5v-6z" />
      <path d="M7.5 15h9" />
    </>
  ),
  oil: (
    <>
      <path d="M17 5.5l2.5 2.5-9.2 9.2-2.5-2.5L17 5.5z" />
      <path d="M6.8 14.7l-3 4.5a1.6 1.6 0 0 0 1.9 2.4l4.6-1.9" />
      <path d="M12 11l2.5 2.5" />
    </>
  ),
  airbrush: (
    <>
      <rect x="7" y="8" width="7" height="13" rx="2" />
      <path d="M9.5 8V5.5a1.5 1.5 0 0 1 3 0V8" />
      <path d="M17.5 4.5l.01.01M20 7.5l.01.01M17.5 10.5l.01.01M20.5 4l.01.01M21 11l.01.01" strokeWidth="2.4" />
    </>
  ),
  'hard-eraser': (
    <>
      <path d="M8 19.5h11a1.5 1.5 0 0 0 0-3H8" />
      <path d="M4.5 14.3l7.4-7.4a1.8 1.8 0 0 1 2.6 0l3 3a1.8 1.8 0 0 1 0 2.6l-5.7 5.7H7.5l-3-1.5a1.7 1.7 0 0 1 0-2.4z" />
      <path d="M9.5 10l4.5 4.5" />
    </>
  ),
  'soft-eraser': (
    <>
      <path d="M6 14.5c2.5-4 5.5-6 8.6-6 3 0 5 2 4.6 4.4-.4 2.6-3.5 4.6-7.2 4.6-2.6 0-4.8-1-6-3z" />
      <path d="M5 19.5c2-1 4-1 6 0s4 1 6 0" strokeDasharray="2 2" />
    </>
  ),
  'kneaded-eraser': (
    <>
      <path d="M5 15c-1-2.5.6-5.6 3.6-6.4 2-.5 3 .6 4.6.2 1.8-.5 3.4-.4 4.6.8 1.6 1.6 1.4 4.2-.2 5.8-1.4 1.4-3.4 1-5.2 1.8-2.4 1-4.4 1.6-5.8.4C5.7 16.8 5.3 16 5 15z" />
      <path d="M9 12.5c1-.8 2-.8 3 0" />
    </>
  ),
  hand: (
    <>
      <path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M11 10.5V4.5a1.5 1.5 0 0 1 3 0v6" />
      <path d="M14 10.5V6a1.5 1.5 0 0 1 3 0v7.5" />
      <path d="M17 10.5V8a1.5 1.5 0 0 1 3 0v6.5c0 4-2.6 6.5-6.5 6.5H12c-2.6 0-4-1.2-5.2-3.5L4.6 13a1.6 1.6 0 0 1 2.7-1.7L8 12" />
    </>
  ),
  select: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="1.5" strokeDasharray="3 2.6" />
    </>
  ),
  lasso: (
    <>
      <path d="M12 4c4.4 0 8 2.4 8 5.4 0 3-3.6 5.4-8 5.4-2 0-3.9-.5-5.4-1.4-1.6.9-2.2 2.2-1.6 3.6.5 1.2 1.8 1.6 3 1" strokeDasharray="0" />
      <path d="M10 14.8c-2 .9-3 2.4-2.3 4 .5 1.2 2 1.5 3.3.8" />
    </>
  ),
  bucket: (
    <>
      <path d="M10 4.5l8.6 8.6a1.4 1.4 0 0 1 0 2L12 21.7a1.4 1.4 0 0 1-2 0L4 15.6a1.4 1.4 0 0 1 0-2l6-6" />
      <path d="M4.5 14h13" />
      <path d="M19.5 16.5c.9 1.2 1.3 2 1.3 2.6a1.4 1.4 0 0 1-2.8 0c0-.6.5-1.4 1.5-2.6z" />
    </>
  ),
  shape: (
    <>
      <rect x="3.5" y="3.5" width="9" height="9" rx="1" />
      <circle cx="15.5" cy="15.5" r="5" />
    </>
  ),
  smudge: (
    <>
      <path d="M5 19.5c2.5-1.5 3-4.5 5.2-5.8 1.3-.8 3-.4 3.6.8.7 1.3-.2 2.8-1.6 3.4 2.4-.5 4.4-2.3 4.8-4.8.5-3-1.2-6.1-4.4-8.1" />
      <path d="M9 8.5C7.4 7.4 6.4 5.9 6 4.2" strokeDasharray="1.5 2" />
    </>
  ),
  ruler: (
    <>
      <path d="M3.5 16.5L16.5 3.5l4 4-13 13-4-4z" />
      <path d="M7 13l2 2M10 10l2 2M13 7l2 2" />
    </>
  ),
  stencil: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="2" />
    </>
  ),
  symmetry: (
    <>
      <path d="M12 3v18" strokeDasharray="2 2.5" />
      <path d="M9 6.5C6 7.5 4 9.6 4 12s2 4.5 5 5.5V6.5z" />
      <path d="M15 6.5c3 1 5 3.1 5 5.5s-2 4.5-5 5.5V6.5z" />
    </>
  ),
  eyedropper: (
    <>
      <path d="M15.5 4.5l4 4" />
      <path d="M17.5 2.5a2 2 0 0 1 4 4l-2.5 2.5-4-4 2.5-2.5z" />
      <path d="M14.5 8.5l-9 9-.8 3.8 3.8-.8 9-9" />
    </>
  ),
  undo: (
    <>
      <path d="M9 7L4 12l5 5" />
      <path d="M4 12h10a5 5 0 0 1 0 10h-3" />
    </>
  ),
  redo: (
    <>
      <path d="M15 7l5 5-5 5" />
      <path d="M20 12H10a5 5 0 0 0 0 10h3" />
    </>
  ),
  layers: (
    <>
      <path d="M12 3.5l8.5 4.5-8.5 4.5L3.5 8 12 3.5z" />
      <path d="M4.5 12.5L12 16.5l7.5-4" />
      <path d="M4.5 16.5L12 20.5l7.5-4" />
    </>
  ),
  more: (
    <>
      <circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  close: <path d="M5.5 5.5l13 13M18.5 5.5l-13 13" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  trash: (
    <>
      <path d="M4.5 6.5h15M9 6.5V4.5h6v2M6.5 6.5l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12" />
      <path d="M10 10.5v5.5M14 10.5v5.5" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  'eye-off': (
    <>
      <path d="M4 4l16 16" />
      <path d="M9.5 5.9A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.7 3.5M6.3 7.6A16.4 16.4 0 0 0 2.5 12S6 18.5 12 18.5c1.4 0 2.7-.3 3.8-.8" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </>
  ),
  unlock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 7.4-2" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
      <path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" />
    </>
  ),
  'flip-h': (
    <>
      <path d="M12 3.5v17" strokeDasharray="2 2.5" />
      <path d="M9 7L4 12l5 5V7zM15 7l5 5-5 5V7z" />
    </>
  ),
  'flip-v': (
    <>
      <path d="M3.5 12h17" strokeDasharray="2 2.5" />
      <path d="M7 9L12 4l5 5H7zM7 15l5 5 5-5H7z" />
    </>
  ),
  download: (
    <>
      <path d="M12 3.5v11M7.5 10.5L12 15l4.5-4.5" />
      <path d="M4 17.5v1.5a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-1.5" />
    </>
  ),
  upload: (
    <>
      <path d="M12 15V4M7.5 8.5L12 4l4.5 4.5" />
      <path d="M4 17.5v1.5a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-1.5" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.3 9.3a2.8 2.8 0 0 1 5.4 1c0 1.8-2.7 2.2-2.7 3.9" />
      <circle cx="12" cy="17.3" r="0.6" fill="currentColor" stroke="none" />
    </>
  ),
  install: (
    <>
      <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
      <path d="M12 7v6M9.5 10.5L12 13l2.5-2.5" />
      <path d="M10.5 18h3" />
    </>
  ),
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  'chevron-down': <path d="M6 9.5l6 6 6-6" />,
  'chevron-right': <path d="M9.5 6l6 6-6 6" />,
  sliders: (
    <>
      <path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="17" r="2" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3.5c-4.7 0-8.5 3.8-8.5 8.5s3.8 8.5 8.5 8.5c1.2 0 2-.8 2-1.8 0-.8-.4-1.3-.4-2 0-1 .9-1.7 2-1.7h1.7c1.7 0 3.2-1.2 3.2-3.4 0-4.6-3.8-8.1-8.5-8.1z" />
      <circle cx="8" cy="11" r="1" fill="currentColor" stroke="none" />
      <circle cx="11" cy="7.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.3" cy="8.2" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" />,
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  'zoom-in': (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5L20.5 20.5M8 10.5h5M10.5 8v5" />
    </>
  ),
  'zoom-out': (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5L20.5 20.5M8 10.5h5" />
    </>
  ),
  fit: (
    <>
      <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" />
      <rect x="8.5" y="8.5" width="7" height="7" rx="1" />
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1" />
      <rect x="13" y="4" width="7" height="7" rx="1" />
      <rect x="4" y="13" width="7" height="7" rx="1" />
      <rect x="13" y="13" width="7" height="7" rx="1" />
    </>
  ),
  'arrow-up': <path d="M12 19V5M6.5 10.5L12 5l5.5 5.5" />,
  'arrow-down': <path d="M12 5v14M6.5 13.5L12 19l5.5-5.5" />,
  merge: (
    <>
      <path d="M6 4v5c0 2 1.5 3.5 3.5 3.5H18M14 8.5l4 4-4 4" />
      <path d="M6 20v-3" />
    </>
  ),
  duplicate: (
    <>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
      <path d="M14 11v6M11 14h6" />
    </>
  ),
  file: (
    <>
      <path d="M6.5 3.5h7l4.5 4.5v11a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1.5-1.5z" />
      <path d="M13.5 3.5V8H18" />
    </>
  ),
  book: (
    <>
      <path d="M4.5 5.5A2 2 0 0 1 6.5 3.5H19v15H6.5a2 2 0 0 0-2 2v-15z" />
      <path d="M4.5 18.5a2 2 0 0 1 2-2H19" />
      <path d="M9 8h6" />
    </>
  ),
  sparkle: (
    <path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8L12 3.5zM18.5 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2z" />
  ),
  cut: (
    <>
      <circle cx="6.5" cy="7" r="2.5" />
      <circle cx="6.5" cy="17" r="2.5" />
      <path d="M8.7 8.2L20 17M8.7 15.8L20 7" />
    </>
  ),
  'trash-selection': (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="2" strokeDasharray="3 2.5" />
      <path d="M8 12h8" />
    </>
  ),
  place: (
    <>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
      <rect x="3.5" y="3.5" width="17" height="17" rx="2" strokeDasharray="3 2.5" />
    </>
  ),
  edit: (
    <>
      <path d="M4 20h4l10.5-10.5a1.8 1.8 0 0 0 0-2.6l-1.4-1.4a1.8 1.8 0 0 0-2.6 0L4 16v4z" />
      <path d="M13 7l4 4" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
};

export interface GlyphProps {
  name: GlyphName;
  size?: number;
  strokeWidth?: number;
  className?: string;
  style?: CSSProperties;
  title?: string;
}

export function Glyph({ name, size = 20, strokeWidth = 1.6, className, style, title }: GlyphProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      className={className}
      style={style}
    >
      {title ? <title>{title}</title> : null}
      {P[name] ?? P.sparkle}
    </svg>
  );
}
