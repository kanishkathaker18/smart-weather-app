import React from 'react';

export function WeatherIcon({ icon = 'partly-cloudy', isDay = true, size = 48, className = '' }) {
  const s = size;

  const sun = (
    <g>
      <circle cx="32" cy="32" r="12" fill="url(#sunGrad)" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <line
          key={deg}
          x1="32"
          y1="12"
          x2="32"
          y2="7"
          stroke="#FCD34D"
          strokeWidth="3"
          strokeLinecap="round"
          transform={`rotate(${deg} 32 32)`}
        />
      ))}
    </g>
  );

  const moon = (
    <path
      d="M40.5 39.2A14.5 14.5 0 0 1 24.8 23.5a14.6 14.6 0 0 1 2.2-7.7A15 15 0 1 0 48.2 37a14.6 14.6 0 0 1-7.7 2.2Z"
      fill="url(#moonGrad)"
    />
  );

  const cloud = (cx = 0, cy = 0, scale = 1, dark = false) => (
    <path
      transform={`translate(${cx}, ${cy}) scale(${scale})`}
      d="M21 44h23a9 9 0 0 0 1.4-17.9A12.5 12.5 0 0 0 21.6 22a10 10 0 0 0-.6 22Z"
      fill={dark ? 'url(#cloudDarkGrad)' : 'url(#cloudGrad)'}
    />
  );

  let body;
  switch (icon) {
    case 'clear':
      body = isDay ? sun : moon;
      break;
    case 'mostly-clear':
      body = (
        <>
          <g transform="translate(-5, -5) scale(0.88)">{isDay ? sun : moon}</g>
          {cloud(5, 6, 0.8)}
        </>
      );
      break;
    case 'partly-cloudy':
      body = (
        <>
          <g transform="translate(-7, -7) scale(0.82)">{isDay ? sun : moon}</g>
          {cloud(2, 4, 0.92)}
        </>
      );
      break;
    case 'overcast':
      body = (
        <>
          {cloud(-4, -3, 0.85, true)}
          {cloud(4, 3, 0.92, false)}
        </>
      );
      break;
    case 'fog':
      body = (
        <>
          {cloud(0, -4, 0.9, true)}
          <line x1="14" y1="43" x2="50" y2="43" stroke="#CBD5E1" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="18" y1="50" x2="46" y2="50" stroke="#94A3B8" strokeWidth="3.2" strokeLinecap="round" />
        </>
      );
      break;
    case 'drizzle':
    case 'rain':
    case 'showers':
      body = (
        <>
          {cloud(0, -5, 0.95, true)}
          <line x1="23" y1="42" x2="20" y2="51" stroke="#60A5FA" strokeWidth="3" strokeLinecap="round" />
          <line x1="33" y1="42" x2="30" y2="53" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" />
          <line x1="43" y1="42" x2="40" y2="51" stroke="#60A5FA" strokeWidth="3" strokeLinecap="round" />
        </>
      );
      break;
    case 'heavy-rain':
      body = (
        <>
          {cloud(0, -6, 0.96, true)}
          <line x1="20" y1="41" x2="16" y2="54" stroke="#38BDF8" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="29" y1="41" x2="25" y2="56" stroke="#60A5FA" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="38" y1="41" x2="34" y2="54" stroke="#38BDF8" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="46" y1="41" x2="42" y2="53" stroke="#60A5FA" strokeWidth="3.2" strokeLinecap="round" />
        </>
      );
      break;
    case 'sleet':
    case 'snow':
    case 'heavy-snow':
      body = (
        <>
          {cloud(0, -6, 0.94, false)}
          <circle cx="22" cy="46" r="2.6" fill="#E0F2FE" />
          <circle cx="32" cy="51" r="2.8" fill="#BAE6FD" />
          <circle cx="42" cy="46" r="2.6" fill="#E0F2FE" />
          <circle cx="27" cy="55" r="2.2" fill="#E0F2FE" />
          <circle cx="38" cy="55" r="2.2" fill="#BAE6FD" />
        </>
      );
      break;
    case 'thunderstorm':
      body = (
        <>
          {cloud(0, -6, 0.96, true)}
          <polygon points="34,37 25,49 32,49 28,59 41,45 33,45" fill="#FACC15" />
          <line x1="20" y1="43" x2="18" y2="51" stroke="#60A5FA" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="45" y1="43" x2="43" y2="51" stroke="#60A5FA" strokeWidth="2.8" strokeLinecap="round" />
        </>
      );
      break;
    default:
      body = cloud(0, 0, 0.95);
  }

  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sunGrad" x1="20" y1="20" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id="moonGrad" x1="18" y1="16" x2="46" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
        <linearGradient id="cloudGrad" x1="16" y1="18" x2="46" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id="cloudDarkGrad" x1="16" y1="18" x2="46" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#64748B" />
        </linearGradient>
      </defs>
      {body}
    </svg>
  );
}
