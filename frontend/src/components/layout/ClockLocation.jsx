import { useEffect, useState } from 'react';

// Top bar greeting, date and time, in two rounded pills inside a soft frame:
//   [ (sun) Good Morning, Admin ]  [ 11:53:12 (4 Dec) ]
// The greeting follows the hour of this computer's clock; the time and date use its language and time zone.
// A small place pill (the city of the time zone) comes first on wide screens; clicking it asks the browser for the exact
// position (the browser shows its own permission question) and then shows the coordinates.
const greetingFor = (hour) => {
    if (hour < 5) return { text: 'Good Night', icon: '\u{1F319}' };        // moon
    if (hour < 12) return { text: 'Good Morning', icon: '\u{1F324}\uFE0F' };   // sun behind small cloud
    if (hour < 17) return { text: 'Good Afternoon', icon: '\u2600\uFE0F' };    // sun
    if (hour < 21) return { text: 'Good Evening', icon: '\u{1F306}' };       // city at dusk
    return { text: 'Good Night', icon: '\u{1F319}' };
};

const zoneCity = () => {
    try {
        return (Intl.DateTimeFormat().resolvedOptions().timeZone || '').split('/').pop().replace(/_/g, ' ');
    } catch {
        return '';
    }
};

const PIN = (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z" />
        <circle cx="12" cy="10" r="3" />
    </svg>
);

const FRAME = 'flex items-center gap-1.5 p-1 rounded-[18px] bg-[color:var(--c-tint)] border border-[color:var(--c-border)] [font-variant-numeric:tabular-nums] whitespace-nowrap';
const PILL = 'inline-flex items-center gap-2 py-1.5 px-3.5 rounded-[14px] bg-[color:var(--c-surface)] text-[14px]';

export default function ClockLocation({ compact = false, name = '' }) {
    const [now, setNow] = useState(() => new Date());
    const [coords, setCoords] = useState(null);     // { lat, lng } after the person allowed it
    const [geo, setGeo] = useState('idle');         // idle | asking | denied | unavailable

    useEffect(() => {
        const t = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(t);
    }, []);

    const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const date = now.toLocaleDateString([], { day: 'numeric', month: 'short' });
    const hello = greetingFor(now.getHours());
    const city = zoneCity();

    const timePill = (
        <span className={`${PILL} max-[480px]:py-1 max-[480px]:px-2.5 max-[480px]:text-[13px]`} title={Intl.DateTimeFormat().resolvedOptions().timeZone}>
            <strong className="text-[color:var(--c-accent)]">{time}</strong>
            <span className="text-[13px] text-[color:var(--c-muted)] max-[480px]:hidden">({date})</span>
        </span>
    );
    if (compact) return <div className={FRAME}>{timePill}</div>;   // phones: the time only

    const locate = () => {
        if (!navigator.geolocation) { setGeo('unavailable'); return; }
        setGeo('asking');
        navigator.geolocation.getCurrentPosition(
            (pos) => { setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setGeo('idle'); },
            () => setGeo('denied'),
            { timeout: 10000, maximumAge: 300000 },
        );
    };
    const place = coords ? `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`
        : geo === 'asking' ? 'Locating...'
            : geo === 'denied' ? `${city || 'Location'} (not allowed)`
                : city || 'Location';
    const hint = coords ? 'Your position from the browser' : 'Click to show your exact coordinates';

    return (
        <div className={FRAME}>
            <button
                type="button"
                onClick={locate}
                title={hint}
                aria-label={`Location: ${place}. ${hint}`}
                className={`${PILL} max-[1280px]:hidden border-none font-[inherit] cursor-pointer text-[color:var(--c-text-2)] hover:text-[color:var(--c-text)]`}
            >
                {PIN}{place}
            </button>
            <span className={`${PILL} max-[900px]:hidden`}>
                <span aria-hidden="true">{hello.icon}</span>
                <span className="text-[color:var(--c-text-2)] font-medium">{hello.text}{name ? ',' : ''}{name ? <strong className="ml-1 text-[color:var(--c-text)] font-bold capitalize">{name}</strong> : null}</span>
            </span>
            {timePill}
        </div>
    );
}
