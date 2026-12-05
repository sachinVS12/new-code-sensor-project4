import { useEffect, useState } from 'react';
import { pageClass } from '../utils/layout';

// small clickable icon (children are the SVG shapes)
const IconButton = ({ title, onClick, children }) => (
    <button
        onClick={onClick}
        title={title}
        aria-label={title}
        className="bg-transparent hover:bg-[color:var(--c-tint)] border-none cursor-pointer p-1 my-0 mx-0.5 rounded-[4px] leading-[0]"
    >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1a73e8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {children}
        </svg>
    </button>
);

// Tabular View Page Component
export default function TabularViewPage({ devices = [], deviceRows = {}, isCollapsed, onOpenPayload }) {
    // tick every second so the relative time keeps counting up
    const [now, setNow] = useState(Date.now());
    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(t);
    }, []);

    const relativeTime = (ms) => {
        if (!ms) return 'Waiting...';
        const sec = Math.max(0, Math.floor((now - ms) / 1000));
        if (sec < 60) return `${sec} sec ago`;
        const min = Math.floor(sec / 60);
        if (min < 60) return `${min} min ${sec % 60} sec ago`;
        const hr = Math.floor(min / 60);
        return `${hr} hr ${min % 60} min ago`;
    };

    const thClass = 'bg-[color:var(--c-header)] text-[color:var(--c-on-header)] p-3 text-left font-bold border-b-2 border-b-[color:var(--c-header-line)]';

    const tdClass = 'p-3 border-b border-b-[color:var(--c-border)] text-[color:var(--c-text)]';

    // SF7 -> DR5, SF8 -> DR4, SF9 -> DR3, SF10 -> DR2, SF11 -> DR1, SF12 -> DR0
    const SF_TO_DR = { 7: 5, 8: 4, 9: 3, 10: 2, 11: 1, 12: 0 };
    const dataRateOf = (sf) => (SF_TO_DR[Number(sf)] !== undefined ? `DR${SF_TO_DR[Number(sf)]}` : 'N/A');

    // Chunked dataset: "12/38 chunks, 23.5 sec so far, about 51 sec left"  /  "38/38 chunks in 74.6 sec"
    const datasetTime = (c) => {
        if (!c) return 'N/A';
        if (c.done) {
            return (
                <span>
                    <span className="text-[color:var(--c-success)] font-bold">{c.received}/{c.total} chunks</span>
                    {' '}in <b>{c.elapsed.toFixed(1)} sec</b>
                    {c.avg !== null && <span className="text-[color:var(--c-text-2)]"> (about {c.avg.toFixed(1)} sec per chunk)</span>}
                </span>
            );
        }
        return (
            <span>
                <b>{c.received}/{c.total} chunks</b>, {c.elapsed.toFixed(1)} sec so far
                {c.remaining !== null && <span className="text-[color:var(--c-text-2)]">, about {Math.round(c.remaining)} sec left</span>}
            </span>
        );
    };

    const fmt = (v, unit) => (v === undefined || v === null || v === '' ? 'N/A' : `${v}${unit ? ' ' + unit : ''}`);

    return (
        <div className={pageClass(isCollapsed)}>
            <h2 className="mb-7.5 max-[768px]:mb-4">Tabular View</h2>
            <div className="bg-[color:var(--c-surface)] rounded-[8px] [box-shadow:0_0_0_1px_var(--c-border),_0_2px_10px_rgba(0,0,0,0.1)] overflow-x-auto [-webkit-overflow-scrolling:touch]">
                <table className="w-full min-w-[1000px] border-collapse">
                    <thead>
                        <tr>
                            <th className={thClass}>Node Name</th>
                            <th className={thClass}>Type</th>
                            <th className={thClass}>SNR</th>
                            <th className={thClass}>RSSI</th>
                            <th className={thClass}>Spreading Factor</th>
                            <th className={thClass}>Data Rate</th>
                            <th className={thClass}>Realtime Data</th>
                            <th className={thClass}>Receive Interval</th>
                            <th className={thClass}>Dataset Receive Time</th>
                            <th className="bg-[color:var(--c-header)] text-[color:var(--c-on-header)] p-3 font-bold border-b-2 border-b-[color:var(--c-header-line)] text-center">Graphs</th>
                        </tr>
                    </thead>
                    <tbody>
                        {devices.length === 0 ? (
                            <tr>
                                <td colSpan="10" className="p-3 border-b border-b-[color:var(--c-border)] text-center text-[color:var(--c-muted)]">
                                    No devices created yet
                                </td>
                            </tr>
                        ) : (
                            devices.map((device, index) => {
                                // one fixed row per device - only its values change
                                const row = deviceRows[(device.devEui || '').toLowerCase()] || {};
                                return (
                                    <tr key={device.devEui} className={`${index % 2 === 0 ? 'bg-[color:var(--c-surface)]' : 'bg-[color:var(--c-surface-2)]'}`}>
                                        <td className={tdClass}>{device.deviceName}</td>
                                        <td className={tdClass}>
                                            {typeof row.type === 'string' ? <span className={`${row.type === 'Single' ? 'py-1.5 px-3 rounded-[4px] bg-[#4caf50] text-white text-[12px] font-bold inline-block' : 'py-1.5 px-3 rounded-[4px] bg-[#ff9800] text-white text-[12px] font-bold inline-block'}`}>{row.type}</span>
                                                : row.type === 1 ? <span className="py-1.5 px-3 rounded-[4px] bg-[#ff9800] text-white text-[12px] font-bold inline-block">Chunk</span>
                                                : row.type === 0 ? <span className="py-1.5 px-3 rounded-[4px] bg-[#4caf50] text-white text-[12px] font-bold inline-block">Single</span>
                                                : row.type != null ? `Type ${row.type}` : 'N/A'}
                                        </td>
                                        <td className={tdClass}>{fmt(row.snr, 'dB')}</td>
                                        <td className={tdClass}>{fmt(row.rssi, 'dBm')}</td>
                                        <td className={tdClass}>{row.spreadingFactor != null ? `SF${row.spreadingFactor}` : 'N/A'}</td>
                                        <td className={tdClass}>{dataRateOf(row.spreadingFactor)}</td>
                                        <td className={tdClass} title={row.lastUpdate ? new Date(row.lastUpdate).toLocaleString() : ''}>{relativeTime(row.lastUpdate)}</td>
                                        <td className={tdClass}>{row.interval != null ? `${row.interval} sec` : 'N/A'}</td>
                                        <td className={tdClass}>{datasetTime(row.chunkInfo)}</td>
                                        <td className={`${tdClass} text-center whitespace-nowrap`}>
                                            <IconButton title={`Payload history - ${device.deviceName}`} onClick={() => onOpenPayload && onOpenPayload(device, 'history')}>
                                                <circle cx="12" cy="12" r="9" />
                                                <polyline points="12 7 12 12 15.5 14" />
                                            </IconButton>
                                            <IconButton title={`Payload latest - ${device.deviceName}`} onClick={() => onOpenPayload && onOpenPayload(device, 'latest')}>
                                                <polyline points="3 12 7 12 10 4 14 20 17 12 21 12" />
                                            </IconButton>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
