import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, IconButton, Snackbar } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import RefreshIcon from '@mui/icons-material/Refresh';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import withAuth from '../utils/withAuth'
import styles from "../styles/newMeeting.module.css";

const makeCode = () => {
    const letters = "abcdefghijklmnopqrstuvwxyz"
    const part = (n) => Array.from({ length: n }, () => letters[Math.floor(Math.random() * letters.length)]).join("")
    return `${part(3)}-${part(4)}-${part(3)}`
}

function NewMeeting() {

    const navigate = useNavigate();
    const [code, setCode] = useState(makeCode());
    const [toast, setToast] = useState("");

    const link = `${window.location.origin}/${code}`;
    const message = `Join my meeting.\nMeeting code: ${code}\nLink: ${link}`;

    const copy = async (text, doneText) => {
        try {
            await navigator.clipboard.writeText(text);
            setToast(doneText);
        } catch (e) {
            setToast("Could not copy, please copy it manually");
        }
    }

    return (
        <div className={styles.page}>

            <div className={styles.navBar}>
                <IconButton onClick={() => navigate("/home")}><ArrowBackIcon /></IconButton>
                Apna Video Call
            </div>

            <div className={styles.box}>
                <h1>Your meeting is ready</h1>
                <p className={styles.hint}>Send the code or link to the people you want to invite, then start the meeting.</p>

                <div className={styles.label}>Meeting code</div>
                <div className={styles.field}>
                    <span>{code}</span>
                    <IconButton size="small" title="New code" onClick={() => setCode(makeCode())}><RefreshIcon /></IconButton>
                    <IconButton size="small" title="Copy code" onClick={() => copy(code, "Meeting code copied")}><ContentCopyIcon /></IconButton>
                </div>

                <div className={styles.label}>Meeting link</div>
                <div className={styles.field}>
                    <span>{link}</span>
                    <IconButton size="small" title="Copy link" onClick={() => copy(link, "Meeting link copied")}><ContentCopyIcon /></IconButton>
                </div>

                <div className={styles.shareRow}>
                    <Button variant="outlined" onClick={() => copy(message, "Invite copied")}>Copy invite</Button>
                    <Button variant="outlined" component="a" target="_blank" rel="noreferrer"
                        href={`https://wa.me/?text=${encodeURIComponent(message)}`}>
                        WhatsApp
                    </Button>
                    <Button variant="outlined" component="a"
                        href={`mailto:?subject=${encodeURIComponent("Meeting invite")}&body=${encodeURIComponent(message)}`}>
                        Email
                    </Button>
                </div>

                <Button className={styles.start} fullWidth variant="contained" size="large" onClick={() => navigate(`/${code}`)}>
                    Start meeting
                </Button>
            </div>

            <Snackbar open={!!toast} autoHideDuration={2000} onClose={() => setToast("")} message={toast} />

        </div>
    )
}

export default withAuth(NewMeeting)