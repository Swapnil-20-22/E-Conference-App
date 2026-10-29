import { jsPDF } from "jspdf";
import React, { useContext, useEffect, useState } from 'react'
import { AuthContext } from '../contexts/AuthContext'
import { useNavigate } from 'react-router-dom';
import HomeIcon from '@mui/icons-material/Home';
import { Button, Card, CardContent, IconButton, Tab, Tabs, Typography } from '@mui/material';

export default function History() {

    const { getHistoryOfUser } = useContext(AuthContext);

    const [meetings, setMeetings] = useState([])

    const [tab, setTab] = useState("hosted")

    const routeTo = useNavigate();

    useEffect(() => {
        const fetchHistory = async () => {
            try {
                const history = await getHistoryOfUser();
                if (Array.isArray(history)) setMeetings(history);
            } catch {
                // IMPLEMENT SNACKBAR
            }
        }

        fetchHistory();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const formatDay = (d) => d ? new Date(d).toLocaleDateString(undefined, {
        weekday: 'long', day: '2-digit', month: 'short', year: 'numeric'
    }) : "-"

    const formatTime = (d) => d ? new Date(d).toLocaleTimeString(undefined, {
        hour: '2-digit', minute: '2-digit'
    }) : "-"

    const hosted = meetings.filter((m) => m.role === "host")
    const joined = meetings.filter((m) => m.role !== "host")

    const downloadHistoryPdf = () => {
        if (meetings.length === 0) {
            alert("No meeting history to download yet.");
            return;
        }

        const doc = new jsPDF();
        const pageHeight = doc.internal.pageSize.getHeight();
        let y = 20;

        const ensureSpace = (needed) => {
            if (y + needed > pageHeight - 15) {
                doc.addPage();
                y = 20;
            }
        }

        doc.setFontSize(16);
        doc.setFont(undefined, "bold");
        doc.text("Meeting History", 15, y);
        y += 8;
        doc.setFontSize(10);
        doc.setFont(undefined, "normal");
        doc.text(`Downloaded: ${new Date().toLocaleString()}`, 15, y);
        y += 10;

        const writeSection = (title, items) => {
            ensureSpace(20);
            doc.setFontSize(13);
            doc.setFont(undefined, "bold");
            doc.text(`${title} (${items.length})`, 15, y);
            y += 8;

            doc.setFontSize(10);
            if (items.length === 0) {
                doc.setFont(undefined, "normal");
                doc.text("None", 15, y);
                y += 10;
                return;
            }

            items.forEach((m) => {
                ensureSpace(32);
                doc.setFont(undefined, "bold");
                doc.text(`Meeting ID: ${m.meetingCode}`, 15, y);
                y += 6;
                doc.setFont(undefined, "normal");
                doc.text(`Date: ${formatDay(m.joinedAt || m.date)}`, 20, y);
                y += 5;
                doc.text(`Joined: ${formatTime(m.joinedAt)}    Left: ${formatTime(m.leftAt)}`, 20, y);
                y += 5;
                doc.text(`Participants: ${m.participantCount ?? "-"}`, 20, y);
                y += 9;
            });
            y += 4;
        }

        writeSection("Hosted by me", hosted);
        writeSection("Joined as participant", joined);

        doc.save("meeting-history.pdf");
    };

    const MeetingCard = ({ m }) => (
        <Card variant="outlined" sx={{ width: 280 }}>
            <CardContent>
                <Typography variant="h6" gutterBottom>Meeting ID: {m.meetingCode}</Typography>
                <Typography color="text.secondary">Date: {formatDay(m.joinedAt || m.date)}</Typography>
                <Typography color="text.secondary">Joined: {formatTime(m.joinedAt)}</Typography>
                <Typography color="text.secondary">Left: {formatTime(m.leftAt)}</Typography>
                <Typography color="text.secondary">Participants: {m.participantCount ?? "-"}</Typography>
            </CardContent>
        </Card>
    )

    return (
        <div style={{ padding: "10px 20px" }}>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <IconButton onClick={() => routeTo("/home")}>
                    <HomeIcon />
                </IconButton>
                <Typography variant="h5">Meeting History</Typography>
                <Button variant="outlined" onClick={downloadHistoryPdf} sx={{ ml: "auto" }}>Download PDF</Button>
            </div>

            <Tabs value={tab} onChange={(e, v) => setTab(v)} sx={{ mt: 2 }}>
                <Tab value="hosted" label={`Hosted (${hosted.length})`} />
                <Tab value="joined" label={`Joined as participant (${joined.length})`} />
            </Tabs>

            {(() => {
                const items = tab === "hosted" ? hosted : joined
                if (items.length === 0) {
                    return (
                        <Typography color="text.secondary" sx={{ mt: 3 }}>
                            {tab === "hosted" ? "You haven't hosted any meetings yet." : "You haven't joined any meetings yet."}
                        </Typography>
                    )
                }
                return (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 16, marginTop: 20 }}>
                        {items.map((m) => <MeetingCard key={m._id} m={m} />)}
                    </div>
                )
            })()}

        </div>
    )
}