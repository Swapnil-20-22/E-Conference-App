import React, { useContext, useEffect, useState } from 'react'
import { AuthContext } from '../contexts/AuthContext';
import withAuth from '../utils/withAuth'
import { useNavigate } from 'react-router-dom'
import { Button, IconButton, TextField } from '@mui/material';
import RestoreIcon from '@mui/icons-material/Restore';
import VideoCallIcon from '@mui/icons-material/VideoCall';
import styles from "../styles/home.module.css";

const formatMinutes = (totalSeconds) => {
    const h = Math.floor(totalSeconds / 3600)
    const m = Math.round((totalSeconds % 3600) / 60)
    return h ? `${h}h ${m}m` : `${m}m`
}

const dayKey = (d) => {
    const x = new Date(d)
    return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`
}

function BarChart({ title, data, unit }) {
    const max = Math.max(...data.map((d) => d.value), 1)
    return (
        <div className={styles.chartCard}>
            <h3 className={styles.chartTitle}>{title}</h3>
            <div className={styles.bars}>
                {data.map((d, i) => (
                    <div className={styles.barCol} key={i} title={`${d.label}: ${d.value} ${unit}`}>
                        <span className={styles.barValue}>{d.value || ""}</span>
                        <div className={styles.barTrack}>
                            <div className={styles.bar} style={{ height: `${(d.value / max) * 100}%` }} />
                        </div>
                        <span className={styles.barLabel}>{d.label}</span>
                    </div>
                ))}
            </div>
        </div>
    )
}

function StatsSection() {
    const { getHistoryOfUser } = useContext(AuthContext)
    const [meetings, setMeetings] = useState(null)

    useEffect(() => {
        getHistoryOfUser()
            .then((h) => setMeetings(Array.isArray(h) ? h.filter((m) => m.joinedAt) : []))
            .catch(() => setMeetings([]))
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    if (meetings === null) return null

    if (meetings.length === 0) {
        return (
            <div className={styles.stats}>
                <p className={styles.emptyStats}>Nothing here yet. Your numbers will show up after your first meeting.</p>
            </div>
        )
    }

    const totalSeconds = meetings.reduce((sum, m) => sum + (m.durationSeconds || 0), 0)
    // people interacted with = everyone else who was in the room (count minus yourself)
    const interacted = meetings.reduce((sum, m) => sum + Math.max((m.participantCount || 1) - 1, 0), 0)

    // last 7 days: minutes spent per day
    const days = []
    for (let i = 6; i >= 0; i--) {
        const d = new Date()
        d.setDate(d.getDate() - i)
        days.push(d)
    }
    const timePerDay = days.map((d) => {
        const secs = meetings
            .filter((m) => dayKey(m.joinedAt) === dayKey(d))
            .reduce((sum, m) => sum + (m.durationSeconds || 0), 0)
        return { label: d.toLocaleDateString(undefined, { weekday: 'short' }), value: Math.round(secs / 60) }
    })

    // last 8 meetings: participants in each (oldest to newest)
    const recent = [...meetings]
        .sort((a, b) => new Date(a.joinedAt) - new Date(b.joinedAt))
        .slice(-8)
        .map((m) => ({ label: m.meetingCode.slice(0, 6), value: m.participantCount || 1 }))

    return (
        <div className={styles.stats}>
            <h2 className={styles.statsHeading}>Your meetings so far</h2>

            <div className={styles.tiles}>
                <div className={styles.tile}><span>{meetings.length}</span>Meetings done</div>
                <div className={styles.tile}><span>{formatMinutes(totalSeconds)}</span>Total time spent</div>
                <div className={styles.tile}><span>{interacted}</span>Participants interacted</div>
            </div>

            <div className={styles.charts}>
                <BarChart title="Time spent per day, last 7 days (minutes)" data={timePerDay} unit="min" />
                <BarChart title="Participants in your last meetings" data={recent} unit="participants" />
            </div>
        </div>
    )
}

function HomeComponent() {

    let navigate = useNavigate();
    const [meetingCode, setMeetingCode] = useState("");
    const userName = sessionStorage.getItem("name");

    // Joining only navigates; the meeting is saved to history by the server when the user leaves.
    let handleJoinVideoCall = () => {
        const code = meetingCode.trim();
        if (code) navigate(`/${code}`)
    }

    // New meeting opens a page that creates a code the host can send to others
    let handleNewMeeting = () => {
        navigate("/new")
    }

    return (
        <div className={styles.page}>

            <header className={styles.navBar}>
                <div className={styles.brand}>Apna Video Call</div>

                <div className={styles.navRight}>
                    {userName && <span className={styles.hello}>Hello, {userName}</span>}
                    <Button startIcon={<RestoreIcon />} onClick={() => navigate("/history")}>
                        History
                    </Button>
                    <Button variant="outlined" onClick={() => {
                        sessionStorage.removeItem("token")
                        sessionStorage.removeItem("name")
                        navigate("/auth", { replace: true })
                    }}>
                        Logout
                    </Button>
                </div>
            </header>

            <main className={styles.content}>
                <div className={styles.left}>
                    <h1 className={styles.title}>Start or join a meeting</h1>
                    <p className={styles.subtitle}>
                        Create a new meeting, or type the code your host shared with you.
                    </p>

                    <Button
                        variant="contained"
                        size="large"
                        startIcon={<VideoCallIcon />}
                        onClick={handleNewMeeting}
                    >
                        New meeting
                    </Button>

                    <div className={styles.row}>
                        <TextField
                            size="small"
                            label="Enter meeting code"
                            value={meetingCode}
                            onChange={e => setMeetingCode(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') handleJoinVideoCall() }}
                        />
                        <Button disabled={!meetingCode.trim()} onClick={handleJoinVideoCall}>
                            Join
                        </Button>
                    </div>
                </div>

                <div className={styles.right}>
                    <img src="/logo3.png" alt="" />
                </div>
            </main>

            <StatsSection />

        </div>
    )
}

export default withAuth(HomeComponent)