// Compact inline illustrations for the two endings of the ramen invitation.
export function turnArt(friday) {
  const ink = '#073840', teal = '#0e756e', mint = '#ccece2';
  const coral = '#dc5037', yellow = '#ffe29a', paper = '#fffbef';
  const bowl = (x, y, angle) => `
    <g transform="translate(${x} ${y}) rotate(${angle})" stroke-width="1.45">
      <path d="M-6 13v2.4c.2 2.6 11.6 2.6 12 0V13" fill="${mint}"/>
      <path d="M-19 0C-17.4 7-11 14.2.5 14.4 11 14.5 17 7.4 19 0" fill="${teal}"/>
      <path d="M-14 6.3q3.3 3.6 9 4.9" stroke="${mint}" stroke-width="1.1"/>
      <ellipse rx="19" ry="6.2" fill="${paper}"/>
      <ellipse cy="1" rx="16.3" ry="4.05" fill="${yellow}" stroke="none"/>
      <path d="M-13 .7l-2.3-7.8 6.1-1.2 2.2 7.6z" fill="${ink}"/>
      <path d="M-1-.8c4-4 5.8 3.3 10.3-.8M-.3 2C4-2 6 5.7 11.8.3" stroke="${coral}" stroke-width="1.2"/>
      <ellipse cx="-6.4" cy=".3" rx="4.9" ry="3.6" fill="${paper}" stroke-width=".95" transform="rotate(-19 -6.4 .3)"/>
      <circle cx="-6" cy=".2" r="2.05" fill="${coral}" stroke="none"/>
    </g>`;
  const plan = `
    <g transform="rotate(-7 25 35)">
      <path d="M5 19l1 35q1 2 4 2l35 .4q2 0 2-2L46 19" fill="${mint}" stroke-width="1.4"/>
      <path d="M4.5 16q0-2.6 3.2-2.6L43 13q2.7.1 2.6 3L45 50q0 3-3 3L7.7 53q-3.6 0-3.6-3z" fill="${paper}"/>
      <path d="M4.5 22v-6q0-2.6 3.2-2.6L43 13q2.7.1 2.6 3l-.1 5.7z" fill="${coral}"/>
      <path d="M14 9.6v7.7M35.9 9l-.1 8" stroke="${paper}" stroke-width="5"/>
      <path d="M14 9.6v7.7M35.9 9l-.1 8" stroke-width="2.8"/>
      <path d="M13.5 42l23-1.2" stroke="${yellow}" stroke-width="4.8"/>
      <g stroke-width="2.2">
        <path d="M14.1 42l.4-11 6.4-.3M14.6 36l4.6-.3"/>
        <path d="M23.7 41.9l.2-11.3c8.1-1.8 8.9 5.5.5 5.7m2.1 0 4.4 5.4"/>
        <path d="M33.5 30.5l4.6-.3m-2.2.4-.3 10.8m-2.4.2 4.7-.3"/>
      </g>
      <path d="M35.5 26.7C22 22 7.9 30.3 7.8 38.9 7.6 49 24.2 51.6 35.7 44.7 48 37.4 41.4 25.2 28.9 25.8" stroke="${coral}" stroke-width="1.7"/>
    </g>
    <g stroke="${teal}" stroke-width="1.65">
      <path d="M63 17C56 11 68 9 63 3M71 18C66 14 75 11 72 7"/>
      <path d="M92 31C86 25 97 22 92 16M99 31C94 27 103 24 100 20"/>
    </g>
    ${bowl(69.5,29,2)}
    <path d="M101 41l13-25M104 41l14-21" stroke-width="2"/>
    ${bowl(95.5,44,-3)}`;
  const wave = `
    <g stroke="${coral}" stroke-width="2">
      <path d="M30.5 27.4Q31 15.9 41 9M23.7 22.6q.8-6.9 6.2-11"/>
      <path d="M82 52q9-5.8 11-18.2m-2.8 20.5q6.3-4.7 7.4-11"/>
    </g>
    <g transform="rotate(17 60 35)">
      <path d="M51 53c-.7-3.8-3.2-6.7-6.6-9.6l-8.1-7.2c-3.3-3-1.1-7.8 3.1-6.2l8.2 4.5-4.5-17.6c-1.2-4.7 4.2-6.2 5.7-2l5.1 13.5L52.3 8.7c-.3-4.7 5.6-5.6 6.2-.9l2.1 19.6 1.8-17.3c.5-4.6 6.2-4.2 6 .5L67 29.2l4.6-11.9c1.6-3.8 6.6-2.2 5.5 2l-3.4 13.2c-1 6.4-2.2 9.9-5.3 14.1-1.4 2-1.7 4.4-1.7 6.6z" fill="#fff2cd"/>
      <path d="M47.5 34.5q5.8.6 8.5 8M57 33q4.6-1.5 9.2.3" stroke="#b96242" stroke-width="1.45"/>
      <path d="M48 58l.5-7 20.4-.5-.2 8.1q-10 2.7-20.7-.6z" fill="${teal}"/>
      <path d="M52 53.7l-.1 2.5m4.1-2.4-.1 2.9m4.3-2.9v3m4-3 .1 2.8" stroke="${mint}" stroke-width="1.3"/>
    </g>`;
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="64" viewBox="0 0 120 64" fill="none" stroke="${ink}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${friday ? plan : wave}</svg>`;
  const template = document.createElement('template');
  template.innerHTML = markup;
  return template.content.firstElementChild;
}
