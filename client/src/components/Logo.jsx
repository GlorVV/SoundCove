export default function Logo({ size = 96 }) {
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Sound Cove">
  <defs><clipPath id="cove-arch"><path d="M6 62V28C6 14 17 4 32 4s26 10 26 24v34z"/></clipPath></defs>
  <path d="M6 62V28C6 14 17 4 32 4s26 10 26 24v34z" fill="#f6dfae"/>
  <g clipPath="url(#cove-arch)">
    <circle cx="32" cy="24" r="7" fill="#d6a02e"/>
    <rect x="0" y="31" width="64" height="33" fill="#1e4d8f"/>
    <path d="M13 38c3-2 5-2 8 0M40 36c3-2 5-2 8 0M24 44c3-2 5-2 8 0" fill="none" stroke="#f6efe0" strokeWidth="1.6" strokeLinecap="round" opacity=".85"/>
    <path d="M0 64V37C12 37 17 53 32 53S52 37 64 37V64z" fill="#b4532a"/>
    <path d="M0 37C12 37 17 53 32 53S52 37 64 37" fill="none" stroke="#e8cf9f" strokeWidth="3"/>
  </g>
  <path d="M6 62V28C6 14 17 4 32 4s26 10 26 24v34z" fill="none" stroke="#2a2522" strokeWidth="3" strokeLinejoin="round"/>
    </svg>
  );
}
