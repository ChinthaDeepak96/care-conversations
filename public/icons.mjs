const shapes = {
  book: 'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
  support:
    'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 5l4 4m6 6 4 4m0-14-4 4m-6 6-4 4',
  sun: 'M2 17h20M6 17a6 6 0 0 1 12 0M12 3v4M3 8l2 2M21 8l-2 2M6 21h12',
  end: 'M5 5h14v14H5z',
  target:
    'M21.5 10a10 10 0 1 1-7.5-7.5M17.8 11A6 6 0 1 1 13 6.2M12 12l6-6m0 0V3l3-2v3h3l-3 2z',
  chat: 'M20 15a4 4 0 0 1-4 4H9l-6 3V7a4 4 0 0 1 4-4h9a4 4 0 0 1 4 4zM7.5 9h8m-8 4h5',
  mic: 'M8 6a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3',
  send: 'M21 3 3 10l7 4 4 7 7-18ZM10 14 21 3',
  shield: 'M12 2 3 6v5c0 5 4 9 9 11 5-2 9-6 9-11V6zM8.5 12l2.5 2.5 5-5',
  x: 'M5 5l14 14M19 5 5 19',
  volume: 'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
  mute: 'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5',
}
export function icon(name) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="' +
    (name === 'end' ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    shapes[name] +
    '"/></svg>'
  )
}
