import { useState, useEffect, useRef } from 'react';
import Sidebar from './components/layout/Sidebar';
import Navbar from './components/layout/Navbar';
import { applyPayloadEntry, packetTypeOf } from './utils/payload';
import DashboardPage from './pages/DashboardPage';
import GatewayPage from './pages/GatewayPage';
import LocationPage from './pages/LocationPage';
import SettingsPage from './pages/SettingsPage';
import DownlinkPage from './pages/DownlinkPage';
import TaskPage from './pages/TaskPage';
import AnalysisPage from './pages/AnalysisPage';
import NodeCreationPage from './pages/NodeCreationPage';
import DeviceProfilePage from './pages/DeviceProfilePage';
import ApplicationPage from './pages/ApplicationPage';
import TabularViewPage from './pages/TabularViewPage';
import PayloadViewPage from './pages/PayloadViewPage';
import GraphViewPage from './pages/GraphViewPage';
import ToastContainer from './components/common/ToastContainer';
import ConfirmDialogHost from './components/common/ConfirmDialogHost';
import { toast } from './utils/toast';
import useBreakpoint from './hooks/useBreakpoint';
import useRoute, { navigate } from './hooks/useRoute';
import { PAGE_TITLES, APP_TITLE, pathFor, payloadPath, breadcrumbsFor } from './utils/routes';
import { asList } from './utils/ids';
import { pageClass } from './utils/layout';
import { PROFILE_EVENT, fetchProfile } from './utils/profile';
import { LOGIN_SUBMIT_BASE } from './components/auth/authClasses';

// What every page gets from <main> (the page's own spacing is in utils/layout.js, pageClass):
//  - on very wide screens (1920 px and up) the page stops at 1800 px and sits in the middle of the free area
//  - on phones (narrower than 768 px) fields never overflow their box and are 16px, because iPhones zoom into smaller
//    ones; check boxes, radio buttons and file pickers keep their own size
//  - on small phones (480 px and narrower) the headings get a size that fits one line more often
// Wide tables are not touched here: each one sits in a TABLE_SCROLL box (scrolls sideways) with its own min-width.
const PAGE_AREA = "block min-w-0 min-[1920px]:flex min-[1920px]:justify-center max-[768px]:[&_:is(input,select,textarea)]:max-w-full max-[768px]:[&_:is(input:not([type=checkbox],[type=radio],[type=file],[type=range]),select,textarea)]:text-[16px]! max-[480px]:[&_h2]:text-[20px] max-[480px]:[&_h3]:text-[16px] max-[768px]:[&_pre]:max-w-full";

export default function App({ user = null, onLogout }) {
    const [isConnected, setIsConnected] = useState(false);
    const [sensorData, setSensorData] = useState(null);
    const [rssiHistory, setRssiHistory] = useState([]);
    const [snrHistory, setSnrHistory] = useState([]);
    const [payloadHistory, setPayloadHistory] = useState([]);
    const [error, setError] = useState(null);
    const [messageCount, setMessageCount] = useState(0);
    const [logs, setLogs] = useState([]);
    // The page comes from the address bar (utils/routes.js): /admin/dashboard, /admin/task, ... "/" opens the dashboard.
    // Pages: 'dashboard', 'graph', 'tabular', 'node-creation', 'device-profile', 'application', 'gateway', 'location', 'downlink', 'task', 'analysis', 'settings', 'payload-view'
    const route = useRoute();
    const currentPage = route.page || 'dashboard';
    const setCurrentPage = (page) => navigate(pathFor(page));
    const [isCollapsed, setIsCollapsed] = useState(false);
    // set by the Application List ("+" or a device) to open Device Creation with an application chosen: { applicationId } or { device }
    const [deviceCreationPreset, setDeviceCreationPreset] = useState(null);
    // phone (< 768 px): the sidebar is a slide-in menu. tablet (< 1024 px): the sidebar is an icon rail; opening it
    // lays it over the page. desktop: the sidebar is full width, the round button collapses it to the rail.
    const breakpoint = useBreakpoint();
    const isMobile = breakpoint === 'phone';
    const isTablet = breakpoint === 'tablet';
    // the Admin Profile (Settings > Admin Profile): its name and photo are shown in the sidebar and the top bar
    const [profile, setProfile] = useState(null);
    useEffect(() => {
        let alive = true;
        fetchProfile().then((p) => { if (alive) setProfile(p); });
        const onSaved = (e) => setProfile(e.detail);
        window.addEventListener(PROFILE_EVENT, onSaved);
        return () => { alive = false; window.removeEventListener(PROFILE_EVENT, onSaved); };
    }, []);
    const displayName = (profile && profile.fullName) || user?.username || '';
    const [menuOpen, setMenuOpen] = useState(false);        // phone: the slide-in menu
    const [railOpen, setRailOpen] = useState(false);        // tablet: the rail laid open over the page
    // the page is moved aside for the rail on tablets, whatever the person did with the desktop button
    const contentCollapsed = isTablet || isCollapsed;
    const closeMenus = () => { setMenuOpen(false); setRailOpen(false); };

    // rotating / resizing into another layout closes whatever was open
    useEffect(() => { closeMenus(); }, [breakpoint]);
    // Esc closes the open menu; while it is open the page behind it does not scroll
    const overlayOpen = (isMobile && menuOpen) || (isTablet && railOpen);
    useEffect(() => {
        if (!overlayOpen) return undefined;
        const onKey = (e) => { if (e.key === 'Escape') closeMenus(); };
        window.addEventListener('keydown', onKey);
        document.documentElement.style.overflow = 'hidden';
        return () => {
            window.removeEventListener('keydown', onKey);
            document.documentElement.style.overflow = '';
        };
    }, [overlayOpen]);
    const [topics, setTopics] = useState([]);              // saved device topics for the dropdown
    const [selectedTopic, setSelectedTopic] = useState('all');
    const selectedTopicRef = useRef('all');
    // One row per device for the tabular view - values are overwritten, never appended
    const [deviceRows, setDeviceRows] = useState({});
    // Payload history kept separately for every device (used by the Tabular View icons)
    const [payloadByDevice, setPayloadByDevice] = useState({});
    const [topicsLoaded, setTopicsLoaded] = useState(false);

    // Seed the table with the last saved values so it isn't empty after a refresh
    useEffect(() => {
        fetch('/api/latest')
            .then(r => (r.ok ? r.json() : []))
            .then(asList)
            .then(list => {
                const seeded = {};
                list.forEach(d => {
                    const key = (d.devEui || '').toLowerCase();
                    seeded[key] = {
                        type: packetTypeOf(d.decodedPayload),
                        snr: d.snr,
                        rssi: d.rssi,
                        spreadingFactor: d.spreadingFactor,
                        realtime: d.decodedPayload?.avg ?? null,
                        lastUpdate: Date.parse(d.timestamp),   // ms, for the relative time
                        lastTs: Date.parse(d.timestamp),
                        interval: null
                    };
                });
                setDeviceRows(prev => ({ ...seeded, ...prev }));
            })
            .catch(err => console.error('Error loading latest values:', err));
    }, []);

    // Load saved devices (and their auto-generated MQTT topics) for the dropdown
    const loadTopics = async () => {
        try {
            const res = await fetch('/api/nodes');
            const nodes = res.ok ? asList(await res.json()) : [];
            setTopics(nodes.map(n => ({ id: n._id, topic: n.mqttTopic, deviceName: n.deviceName, devEui: n.devEui })));
        } catch (err) {
            console.error('Error loading topics:', err);
        } finally {
            setTopicsLoaded(true);
        }
    };
    useEffect(() => { loadTopics(); }, [currentPage]);

    // browser tab title follows the page
    useEffect(() => {
        document.title = `${PAGE_TITLES[currentPage] || 'Page'} - ${APP_TITLE}`;
    }, [currentPage]);

    // Payload History / Latest is opened by the DevEUI in the address (/admin/tabular-view/<devEui>/<history|latest>)
    const payloadDevice = route.kind === 'payload'
        ? topics.find(t => String(t.devEui || '').toLowerCase() === route.devEui) || null
        : null;

    // Selecting a device (by its DevEUI) shows only that device's data; start with fresh charts
    const handleSelectTopic = (devEui) => {
        if (devEui === selectedTopicRef.current) return;   // already showing this device
        selectedTopicRef.current = devEui;
        setSelectedTopic(devEui);
        setSensorData(null);
        setRssiHistory([]);
        setSnrHistory([]);
        setPayloadHistory([]);
        setMessageCount(0);
    };

    // Export payload history to CSV (Excel-compatible)
    const exportToExcel = () => {
        if (!payloadHistory || payloadHistory.length === 0) {
            toast.warning('No payload data to export');
            return;
        }

        let csvContent = 'Timestamp,Entry Type,Average,Min,Max,Battery,Sample Index,Sample Value\n';

        payloadHistory.forEach((payload, payloadIndex) => {
            const entryType = payload.isChunk ? 'Chunk' : 'Complete';
            const samples = payload.samples || [];
            
            samples.forEach((sample, sampleIndex) => {
                csvContent += `${payload.time},${entryType},${payload.avg || ''},${payload.min},${payload.max},${payload.battery || ''},${sampleIndex},${sample}\n`;
            });
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        
        link.setAttribute('href', url);
        link.setAttribute('download', `payload_history_${new Date().toISOString().replace(/[:.]/g, '-')}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    useEffect(() => {
        let ws = null;
        let stopped = false;
        let retryTimer = null;
        let retryDelay = 2000;   // grows to 15 s while the server is down or refuses the connection, back to 2 s once connected

        const connect = () => {
        const wsBase = (typeof __WS_BASE__ === 'string' && __WS_BASE__)
            || `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}`;
        ws = new WebSocket(`${wsBase}/socket`);

        ws.onopen = () => {
            console.log('WebSocket connected');
            retryDelay = 2000;
            setIsConnected(true);
            setError(null);
            // after a (re)connect, open pages reload once so nothing missed while offline is lost
            window.dispatchEvent(new CustomEvent('downlink-update', { detail: { type: 'downlink', event: 'resync' } }));
        };

        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                
                // Handle log messages
                if (data.type === 'log') {
                    setLogs(prev => {
                        const newLogs = [...prev, { message: data.message, timestamp: new Date().toLocaleTimeString() }];
                        return newLogs.slice(-200); // Keep last 200 logs
                    });
                    return;
                }
                
                // Downlink status changed (queued / transmitted / acknowledged): tell the Task and Dashboard pages
                if (data.type === 'downlink') {
                    window.dispatchEvent(new CustomEvent('downlink-update', { detail: data }));
                    return;
                }

                // Update that device's single table row in place (all devices, regardless of dropdown)
                const rowKey = (data.devEui || '').toLowerCase();
                setDeviceRows(prev => {
                    const old = prev[rowKey] || {};
                    // seconds between this uplink and the previous one from the same device
                    const ts = Date.parse(data.timestamp) || Date.now();
                    const gap = old.lastTs ? (ts - old.lastTs) / 1000 : null;

                    // Chunked dataset timing: how long it takes to receive all chunks (1 .. total)
                    const dp = data.decodedPayload;
                    let chunkInfo = old.chunkInfo;
                    if (dp && (dp.kind === 'chunk' || dp.kind === 'dataset') && dp.totalChunks) {
                        const oldInfo = old.chunkInfo;
                        // a new dataset starts after a finished one, or when the previous one was cut short
                        const startTs = (!oldInfo || oldInfo.done || dp.previousIncomplete) ? ts : oldInfo.startTs;
                        const elapsed = Math.max(0, (ts - startTs) / 1000);
                        const received = dp.receivedChunks;
                        const avg = received > 1 ? elapsed / (received - 1) : null;   // seconds between chunks
                        chunkInfo = {
                            startTs,
                            received,
                            total: dp.totalChunks,
                            elapsed,
                            avg,
                            remaining: dp.kind === 'dataset' ? 0 : (avg !== null ? avg * (dp.totalChunks - received) : null),
                            done: dp.kind === 'dataset'
                        };
                    }
                    return {
                        ...prev,
                        [rowKey]: {
                            // packet type: chunk devices send it in the header, others in decodedPayload.type
                            type: packetTypeOf(data.decodedPayload) ?? old.type,
                            snr: data.snr ?? old.snr,
                            rssi: data.rssi ?? old.rssi,
                            spreadingFactor: data.spreadingFactor ?? old.spreadingFactor,
                            // chunks carry no average - keep the last complete value until a new one arrives
                            realtime: data.decodedPayload?.avg ?? old.realtime ?? null,
                            lastUpdate: Date.now(),
                            lastTs: ts,
                            chunkInfo,
                            interval: gap !== null && gap >= 0 ? Math.round(gap * 10) / 10 : (old.interval ?? null)
                        }
                    };
                });

                // Keep this device's own payload history (independent of the dropdown)
                if (data.decodedPayload) {
                    const payloadTime = new Date(data.timestamp).toLocaleTimeString();
                    setPayloadByDevice(prev => ({
                        ...prev,
                        [rowKey]: applyPayloadEntry(prev[rowKey] || [], data.decodedPayload, payloadTime, data.timestamp)
                    }));
                }

                // Only use data from the selected device ('all' = every saved device)
                if (selectedTopicRef.current !== 'all' && String(data.devEui || '').toLowerCase() !== selectedTopicRef.current) return;
                setSensorData(data);
                setMessageCount(prev => prev + 1);

                // Update history for charts (keep last 50 points)
                const timestamp = new Date(data.timestamp).toLocaleTimeString();
                
                setRssiHistory(prev => {
                    const newHistory = [...prev, { time: timestamp, rssi: data.rssi }];
                    return newHistory.slice(-100);
                });

                setSnrHistory(prev => {
                    const newHistory = [...prev, { time: timestamp, snr: data.snr }];
                    return newHistory.slice(-100);
                });

                // Update payload history if decoded payload exists
                if (data.decodedPayload) {
                    // Handle chunked-dataset format - add chunks as they arrive
                    if (data.decodedPayload.kind === 'chunk' && data.decodedPayload.chunkSamples) {
                        setPayloadHistory(prev => {
                            const newHistory = [...prev, {
                                time: timestamp,
                                samples: data.decodedPayload.chunkSamples,
                                avg: null, // No avg for partial chunk
                                min: Math.min(...data.decodedPayload.chunkSamples),
                                max: Math.max(...data.decodedPayload.chunkSamples),
                                battery: data.decodedPayload.battery || 'N/A',
                                isChunk: true,
                                progress: `${data.decodedPayload.receivedChunks}/${data.decodedPayload.totalChunks} chunks`
                            }];
                            return newHistory.slice(-100);
                        });
                    }
                    // Handle complete dataset (replace last chunk or add as new)
                    else if (data.decodedPayload.kind === 'dataset' && data.decodedPayload.samples) {
                        setPayloadHistory(prev => {
                            // Remove the chunks that belong to this dataset and add the complete one
                            const newHistory = [...prev];
                            // Keep only non-chunk entries or chunks from other datasets
                            const filtered = newHistory.filter(p => !p.isChunk);
                            const completeEntry = {
                                time: timestamp,
                                samples: data.decodedPayload.samples,
                                avg: data.decodedPayload.avg,
                                min: data.decodedPayload.min,
                                max: data.decodedPayload.max,
                                battery: data.decodedPayload.battery || 'N/A',
                                isChunk: false
                            };
                            filtered.push(completeEntry);
                            return filtered.slice(-100);
                        });
                    }
                    // Handle RAK5146 format
                    else if (data.decodedPayload.samples) {
                        setPayloadHistory(prev => {
                            const newHistory = [...prev, {
                                time: timestamp,
                                samples: data.decodedPayload.samples,
                                avg: data.decodedPayload.avg,
                                min: data.decodedPayload.min,
                                max: data.decodedPayload.max,
                                battery: data.decodedPayload.batteryV,
                                isChunk: false
                            }];
                            return newHistory.slice(-100);
                        });
                    }
                }
            } catch (err) {
                console.error('Error parsing message:', err);
                setError('Failed to parse data');
            }
        };

        ws.onclose = () => {
            console.log('WebSocket disconnected');
            setIsConnected(false);
            // reconnect automatically so live updates keep working
            if (!stopped) {
                retryTimer = setTimeout(connect, retryDelay);
                retryDelay = Math.min(retryDelay * 2, 15000);
            }
        };

        ws.onerror = (error) => {
            console.error('WebSocket error:', error);
            setError('WebSocket connection error');
            setIsConnected(false);
        };

        };   // end of connect()

        connect();

        return () => {
            stopped = true;
            clearTimeout(retryTimer);
            if (ws) ws.close();
        };
    }, []);

    return (
        <>
            <ToastContainer />
            <ConfirmDialogHost />
            <Sidebar
                currentPage={currentPage === 'payload-view' ? 'tabular' : currentPage}
                setCurrentPage={(page) => { setCurrentPage(page); closeMenus(); }}
                isCollapsed={isTablet ? !railOpen : isCollapsed}
                setIsCollapsed={(collapse) => (isTablet ? setRailOpen(!collapse) : setIsCollapsed(collapse))}
                isMobile={isMobile}
                isTablet={isTablet}
                menuOpen={menuOpen}
                onClose={closeMenus}
                user={user}
                displayName={displayName}
                photo={profile?.photo || ''}
                onLogout={onLogout}
            />
            <Navbar crumbs={breadcrumbsFor(route)} user={user} displayName={displayName} isConnected={isConnected} isCollapsed={contentCollapsed} isMobile={isMobile} onMenuClick={() => setMenuOpen(true)} />
            <main className={PAGE_AREA}>
            {currentPage === 'dashboard' && <DashboardPage isCollapsed={contentCollapsed} />}
            {currentPage === 'gateway' && <GatewayPage isCollapsed={contentCollapsed} />}
            {currentPage === 'location' && <LocationPage isCollapsed={contentCollapsed} />}
            {currentPage === 'downlink' && <DownlinkPage devices={topics} isCollapsed={contentCollapsed} onOpenTask={() => setCurrentPage('task')} />}
            {currentPage === 'task' && <TaskPage devices={topics} isCollapsed={contentCollapsed} />}
            {currentPage === 'analysis' && <AnalysisPage isCollapsed={contentCollapsed} />}
            {currentPage === 'settings' && <SettingsPage isCollapsed={contentCollapsed} user={user} />}
            {currentPage === 'node-creation' && <NodeCreationPage isCollapsed={contentCollapsed} preset={deviceCreationPreset} onPresetUsed={() => setDeviceCreationPreset(null)} />}
            {currentPage === 'device-profile' && <DeviceProfilePage isCollapsed={contentCollapsed} />}
            {currentPage === 'application' && <ApplicationPage isCollapsed={contentCollapsed} onOpenDeviceCreation={(preset) => { setDeviceCreationPreset(preset); setCurrentPage('node-creation'); }} />}
            {currentPage === 'tabular' && <TabularViewPage devices={topics} deviceRows={deviceRows} isCollapsed={contentCollapsed} onOpenPayload={(device, mode) => navigate(payloadPath(device.devEui, mode))} />}
            {currentPage === 'payload-view' && payloadDevice && (
                <PayloadViewPage
                    device={payloadDevice}
                    mode={route.mode}
                    history={payloadByDevice[String(payloadDevice.devEui || '').toLowerCase()] || []}
                    onExit={() => setCurrentPage('tabular')}
                    isCollapsed={contentCollapsed}
                />
            )}
            {currentPage === 'payload-view' && !payloadDevice && (
                <div className={pageClass(contentCollapsed)}>
                    {topicsLoaded ? (
                        <>
                            <h2 className="mb-3">Device not found</h2>
                            <p className="text-[color:var(--c-muted)]">No device with DevEUI {route.devEui} exists. It may have been deleted.</p>
                            <button type="button" className={`${LOGIN_SUBMIT_BASE} w-auto py-2.5 px-7`} onClick={() => setCurrentPage('tabular')}>Back to Tabular View</button>
                        </>
                    ) : <p>Loading...</p>}
                </div>
            )}
            {currentPage === 'graph' && <GraphViewPage isConnected={isConnected} sensorData={sensorData} rssiHistory={rssiHistory} snrHistory={snrHistory} payloadHistory={payloadHistory} error={error} messageCount={messageCount} logs={logs} exportToExcel={exportToExcel} isCollapsed={contentCollapsed} topics={topics} selectedTopic={selectedTopic} onSelectTopic={handleSelectTopic} />}
            </main>
        </>
    );
}
