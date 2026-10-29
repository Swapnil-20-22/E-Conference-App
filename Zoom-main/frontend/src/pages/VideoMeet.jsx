import { jsPDF } from "jspdf";
import React, { useEffect, useRef, useState } from 'react'
import io from "socket.io-client";
import { Badge, Checkbox, IconButton, TextField, Snackbar } from '@mui/material';
import * as XLSX from "xlsx";
import { Button } from '@mui/material';
import VideocamIcon from '@mui/icons-material/Videocam';
import VideocamOffIcon from '@mui/icons-material/VideocamOff'
import styles from "../styles/videoComponent.module.css";
import CallEndIcon from '@mui/icons-material/CallEnd'
import MicIcon from '@mui/icons-material/Mic'
import MicOffIcon from '@mui/icons-material/MicOff'
import ScreenShareIcon from '@mui/icons-material/ScreenShare';
import StopScreenShareIcon from '@mui/icons-material/StopScreenShare'
import ChatIcon from '@mui/icons-material/Chat'
import PeopleIcon from '@mui/icons-material/People';
import HomeIcon from '@mui/icons-material/Home';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import server from '../environment';

const server_url = server;

const fmtTime = (d) => d ? new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : "-"
const fmtDate = (d) => d ? new Date(d).toLocaleDateString([], { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) : "-"
const fmtDuration = (from, to) => {
    const sec = Math.max(0, Math.round((new Date(to) - new Date(from)) / 1000))
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), r = sec % 60
    return [h ? `${h}h` : "", (h || m) ? `${m}m` : "", `${r}s`].filter(Boolean).join(" ")
}

var connections = {};

const peerConfigConnections = {
    "iceServers": [
        { "urls": "stun:stun.l.google.com:19302" }
    ]
}

export default function VideoMeetComponent() {

    var socketRef = useRef();
    let socketIdRef = useRef();

    let localVideoref = useRef();

    let [videoAvailable, setVideoAvailable] = useState(true);

    let [audioAvailable, setAudioAvailable] = useState(true);

    let [video, setVideo] = useState([]);

    let [audio, setAudio] = useState();

    let [screen, setScreen] = useState();

    let [showModal, setModal] = useState(true);

    let [screenAvailable, setScreenAvailable] = useState();

    let [messages, setMessages] = useState([])

    let [message, setMessage] = useState("");

    let [newMessages, setNewMessages] = useState(3);

    let [askForUsername, setAskForUsername] = useState(true);

    let [username, setUsername] = useState("");

    let [copied, setCopied] = useState(false);

    let [participants, setParticipants] = useState([]);

    let [showParticipants, setShowParticipants] = useState(false);

    let [attendance, setAttendance] = useState([]);

    const videoRef = useRef([])

    let [videos, setVideos] = useState([])

    // TODO
    // if(isChrome() === false) {


    // }

    useEffect(() => {
        getPermissions();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // leaving this page by any route (browser Back, Home button, etc.) must switch off the camera and leave the room
    useEffect(() => {
        return () => {
            try { window.localStream.getTracks().forEach(track => track.stop()) } catch (e) { }
            try { socketRef.current.disconnect() } catch (e) { }
            Object.values(connections).forEach((c) => { try { c.close() } catch (e) { } })
            connections = {}
        }
    }, [])

    let getDislayMedia = () => {
        if (screen) {
            if (navigator.mediaDevices.getDisplayMedia) {
                navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
                    .then(getDislayMediaSuccess)
                    .then((stream) => { })
                    .catch((e) => console.log(e))
            }
        }
    }

    const getPermissions = async () => {
        try {
            const videoPermission = await navigator.mediaDevices.getUserMedia({ video: true });
            if (videoPermission) {
                setVideoAvailable(true);
                console.log('Video permission granted');
            } else {
                setVideoAvailable(false);
                console.log('Video permission denied');
            }

            const audioPermission = await navigator.mediaDevices.getUserMedia({ audio: true });
            if (audioPermission) {
                setAudioAvailable(true);
                console.log('Audio permission granted');
            } else {
                setAudioAvailable(false);
                console.log('Audio permission denied');
            }

            if (navigator.mediaDevices.getDisplayMedia) {
                setScreenAvailable(true);
            } else {
                setScreenAvailable(false);
            }

            if (videoAvailable || audioAvailable) {
                const userMediaStream = await navigator.mediaDevices.getUserMedia({ video: videoAvailable, audio: audioAvailable });
                if (userMediaStream) {
                    window.localStream = userMediaStream;
                    if (localVideoref.current) {
                        localVideoref.current.srcObject = userMediaStream;
                    }
                }
            }
        } catch (error) {
            console.log(error);
        }
    };

    useEffect(() => {
        if (video !== undefined && audio !== undefined) {
            getUserMedia();
            console.log("SET STATE HAS ", video, audio);

        }


    }, [video, audio])
    let getMedia = () => {
        setVideo(videoAvailable);
        setAudio(audioAvailable);
        connectToSocketServer();

    }




    let getUserMediaSuccess = (stream) => {
        try {
            window.localStream.getTracks().forEach(track => track.stop())
        } catch (e) { console.log(e) }

        window.localStream = stream
        localVideoref.current.srcObject = stream

        for (let id in connections) {
            if (id === socketIdRef.current) continue

            connections[id].addStream(window.localStream)

            connections[id].createOffer().then((description) => {
                console.log(description)
                connections[id].setLocalDescription(description)
                    .then(() => {
                        socketRef.current.emit('signal', id, JSON.stringify({ 'sdp': connections[id].localDescription }))
                    })
                    .catch(e => console.log(e))
            })
        }

        stream.getTracks().forEach(track => track.onended = () => {
            setVideo(false);
            setAudio(false);

            try {
                let tracks = localVideoref.current.srcObject.getTracks()
                tracks.forEach(track => track.stop())
            } catch (e) { console.log(e) }

            let blackSilence = (...args) => new MediaStream([black(...args), silence()])
            window.localStream = blackSilence()
            localVideoref.current.srcObject = window.localStream

            for (let id in connections) {
                connections[id].addStream(window.localStream)

                connections[id].createOffer().then((description) => {
                    connections[id].setLocalDescription(description)
                        .then(() => {
                            socketRef.current.emit('signal', id, JSON.stringify({ 'sdp': connections[id].localDescription }))
                        })
                        .catch(e => console.log(e))
                })
            }
        })
    }

    let getUserMedia = () => {
        if ((video && videoAvailable) || (audio && audioAvailable)) {
            navigator.mediaDevices.getUserMedia({ video: video, audio: audio })
                .then(getUserMediaSuccess)
                .then((stream) => { })
                .catch((e) => console.log(e))
        } else {
            try {
                let tracks = localVideoref.current.srcObject.getTracks()
                tracks.forEach(track => track.stop())
            } catch (e) { }
        }
    }





    let getDislayMediaSuccess = (stream) => {
        console.log("HERE")
        try {
            window.localStream.getTracks().forEach(track => track.stop())
        } catch (e) { console.log(e) }

        window.localStream = stream
        localVideoref.current.srcObject = stream

        for (let id in connections) {
            if (id === socketIdRef.current) continue

            connections[id].addStream(window.localStream)

            connections[id].createOffer().then((description) => {
                connections[id].setLocalDescription(description)
                    .then(() => {
                        socketRef.current.emit('signal', id, JSON.stringify({ 'sdp': connections[id].localDescription }))
                    })
                    .catch(e => console.log(e))
            })
        }

        stream.getTracks().forEach(track => track.onended = () => {
            setScreen(false)

            try {
                let tracks = localVideoref.current.srcObject.getTracks()
                tracks.forEach(track => track.stop())
            } catch (e) { console.log(e) }

            let blackSilence = (...args) => new MediaStream([black(...args), silence()])
            window.localStream = blackSilence()
            localVideoref.current.srcObject = window.localStream

            getUserMedia()

        })
    }

    let gotMessageFromServer = (fromId, message) => {
        var signal = JSON.parse(message)

        if (fromId !== socketIdRef.current) {
            if (signal.sdp) {
                connections[fromId].setRemoteDescription(new RTCSessionDescription(signal.sdp)).then(() => {
                    if (signal.sdp.type === 'offer') {
                        connections[fromId].createAnswer().then((description) => {
                            connections[fromId].setLocalDescription(description).then(() => {
                                socketRef.current.emit('signal', fromId, JSON.stringify({ 'sdp': connections[fromId].localDescription }))
                            }).catch(e => console.log(e))
                        }).catch(e => console.log(e))
                    }
                }).catch(e => console.log(e))
            }

            if (signal.ice) {
                connections[fromId].addIceCandidate(new RTCIceCandidate(signal.ice)).catch(e => console.log(e))
            }
        }
    }




    let connectToSocketServer = () => {
        socketRef.current = io.connect(server_url, { secure: false })

        socketRef.current.on('signal', gotMessageFromServer)

        socketRef.current.on('connect', () => {
            socketRef.current.emit('join-call', window.location.pathname, username, sessionStorage.getItem("token"))
            socketIdRef.current = socketRef.current.id

            socketRef.current.on('chat-message', addMessage)

            socketRef.current.on('participants', (list) => setParticipants(list))

            socketRef.current.on('attendance', (rows) => setAttendance(rows))

            socketRef.current.on('meeting-ended', () => {
                alert("The host has ended this meeting.")
                handleEndCall()
            })

            socketRef.current.on('user-left', (id) => {
                try { connections[id].close() } catch (e) { }
                delete connections[id]
                setVideos((videos) => videos.filter((video) => video.socketId !== id))
            })

            socketRef.current.on('user-joined', (id, clients) => {
                clients.forEach((socketListId) => {

                    // never replace a connection that already exists (this was breaking calls with 3+ people),
                    // and never connect to yourself
                    if (connections[socketListId] || socketListId === socketIdRef.current) return

                    connections[socketListId] = new RTCPeerConnection(peerConfigConnections)
                    // Wait for their ice candidate       
                    connections[socketListId].onicecandidate = function (event) {
                        if (event.candidate != null) {
                            socketRef.current.emit('signal', socketListId, JSON.stringify({ 'ice': event.candidate }))
                        }
                    }

                    // Wait for their video stream
                    connections[socketListId].onaddstream = (event) => {
                        // One tile per person: if this person already has a tile, swap in the new stream
                        // instead of adding a second tile (their old stream is stopped when they change camera/mic).
                        setVideos((videos) => {
                            const exists = videos.some((v) => v.socketId === socketListId)
                            const updated = exists
                                ? videos.map((v) => v.socketId === socketListId ? { ...v, stream: event.stream } : v)
                                : [...videos, { socketId: socketListId, stream: event.stream, autoplay: true, playsinline: true }]
                            videoRef.current = updated
                            return updated
                        })
                    };


                    // Add the local video stream
                    if (window.localStream !== undefined && window.localStream !== null) {
                        connections[socketListId].addStream(window.localStream)
                    } else {
                        let blackSilence = (...args) => new MediaStream([black(...args), silence()])
                        window.localStream = blackSilence()
                        connections[socketListId].addStream(window.localStream)
                    }
                })

                if (id === socketIdRef.current) {
                    for (let id2 in connections) {
                        if (id2 === socketIdRef.current) continue

                        try {
                            connections[id2].addStream(window.localStream)
                        } catch (e) { }

                        connections[id2].createOffer().then((description) => {
                            connections[id2].setLocalDescription(description)
                                .then(() => {
                                    socketRef.current.emit('signal', id2, JSON.stringify({ 'sdp': connections[id2].localDescription }))
                                })
                                .catch(e => console.log(e))
                        })
                    }
                }
            })
        })
    }

    let silence = () => {
        let ctx = new AudioContext()
        let oscillator = ctx.createOscillator()
        let dst = oscillator.connect(ctx.createMediaStreamDestination())
        oscillator.start()
        ctx.resume()
        return Object.assign(dst.stream.getAudioTracks()[0], { enabled: false })
    }
    let black = ({ width = 640, height = 480 } = {}) => {
        let canvas = Object.assign(document.createElement("canvas"), { width, height })
        canvas.getContext('2d').fillRect(0, 0, width, height)
        let stream = canvas.captureStream()
        return Object.assign(stream.getVideoTracks()[0], { enabled: false })
    }

    let handleVideo = () => {
        setVideo(!video);
        // getUserMedia();
    }
    let handleAudio = () => {
        setAudio(!audio)
        // getUserMedia();
    }

    useEffect(() => {
        if (screen !== undefined) {
            getDislayMedia();
        }
    }, [screen])
    let handleScreen = () => {
        setScreen(!screen);
    }

    let handleEndCall = () => {
        try {
            let tracks = localVideoref.current.srcObject.getTracks()
            tracks.forEach(track => track.stop())
        } catch (e) { }
        // logged-in users go back to Home, guests go to the landing page
        window.location.replace(sessionStorage.getItem("token") ? "/home" : "/")
    }

    let isHost = participants.some((p) => p.id === socketIdRef.current && p.host)

    let markPresent = (id, present) => {
        socketRef.current.emit('mark-present', id, present)
    }

    // Excel sheet: name, present, date, joined, exited, time in meeting.
    // endedAt is used as the exit time for people still in the meeting when the host ends it.
    let downloadAttendance = (endedAt) => {
        if (attendance.length === 0) {
            alert("No attendance to download yet.");
            return;
        }
        const code = window.location.pathname.replace("/", "")
        const rows = attendance.map((r) => {
            const left = r.leftAt || endedAt || null
            return {
                "Meeting ID": code,
                "Name": r.name,
                "Attendance": r.present ? "Present" : "Absent",
                "Marked present at": r.present ? fmtTime(r.presentAt) : "-",
                "Date": fmtDate(r.joinedAt),
                "Joined": fmtTime(r.joinedAt),
                "Exited": left ? fmtTime(left) : "Still in meeting",
                "Time in meeting": fmtDuration(r.joinedAt, left || new Date())
            }
        })
        const sheet = XLSX.utils.json_to_sheet(rows)
        sheet["!cols"] = [{ wch: 16 }, { wch: 22 }, { wch: 12 }, { wch: 18 }, { wch: 18 }, { wch: 14 }, { wch: 18 }, { wch: 16 }]
        const book = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(book, sheet, "Attendance")
        XLSX.writeFile(book, `attendance-${code}.xlsx`)
    }

    let handleEndForAll = () => {
        if (!window.confirm("End this meeting for everyone?")) return
        // the room is deleted when the meeting ends, so save the attendance sheet first
        if (attendance.length > 0) downloadAttendance(new Date())
        socketRef.current.emit('end-meeting')
        handleEndCall()
    }

    let copyMeetingLink = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopied(true);
        } catch (e) { console.log(e) }
    }

    let openChat = () => {
        setModal(true);
        setNewMessages(0);
    }
    let closeChat = () => {
        setModal(false);
    }
    let handleMessage = (e) => {
        setMessage(e.target.value);
    }

    const addMessage = (data, sender, socketIdSender) => {
        setMessages((prevMessages) => [
            ...prevMessages,
            { sender: sender, data: data }
        ]);
        if (socketIdSender !== socketIdRef.current) {
            setNewMessages((prevNewMessages) => prevNewMessages + 1);
        }
    };



    let sendMessage = () => {
        console.log(socketRef.current);
        socketRef.current.emit('chat-message', message, username)
        setMessage("");

        // this.setState({ message: "", sender: username })
    }

    let downloadChatPdf = () => {
        if (messages.length === 0) {
            alert("No messages to download yet.");
            return;
        }

        const doc = new jsPDF();
        const pageHeight = doc.internal.pageSize.getHeight();
        const maxWidth = 180;
        let y = 20;

        doc.setFontSize(16);
        doc.text("Meeting Chat History", 15, y);
        y += 8;

        doc.setFontSize(10);
        doc.text(`Room: ${window.location.pathname.replace("/", "")}`, 15, y);
        y += 6;
        doc.text(`Downloaded: ${new Date().toLocaleString()}`, 15, y);
        y += 10;

        messages.forEach((m) => {
            const lines = doc.splitTextToSize(String(m.data), maxWidth);
            const blockHeight = 6 + lines.length * 5 + 4;

            if (y + blockHeight > pageHeight - 15) {
                doc.addPage();
                y = 20;
            }

            doc.setFont(undefined, "bold");
            doc.text(String(m.sender), 15, y);
            y += 6;

            doc.setFont(undefined, "normal");
            doc.text(lines, 15, y);
            y += lines.length * 5 + 4;
        });

        doc.save("chat-history.pdf");
    };

    
    let connect = () => {
        setAskForUsername(false);
        getMedia();
    }


    return (
        <div>

            {askForUsername === true ?

                <div>


                    <h2>Enter into Lobby </h2>
                    <TextField id="outlined-basic" label="Username" value={username} onChange={e => setUsername(e.target.value)} variant="outlined" />
                    <Button variant="contained" onClick={connect}>Connect</Button>


                    <div>
                        <video ref={localVideoref} autoPlay muted></video>
                    </div>

                </div> :


                <div className={styles.meetVideoContainer}>

                    <div className={styles.stage}>

                        <div className={styles.conferenceView}>

                            <div className={`${styles.tile} ${isHost ? styles.hostTile : ""}`}>
                                <video ref={localVideoref} autoPlay muted></video>
                                <span className={styles.nameTag}>{username || "You"} (You){isHost ? " · Host" : ""}</span>
                            </div>

                            {videos.map((video) => {
                                const person = participants.find((p) => p.id === video.socketId);
                                return (
                                    <div className={`${styles.tile} ${person && person.host ? styles.hostTile : ""}`} key={video.socketId}>
                                        <video
                                            data-socket={video.socketId}
                                            ref={ref => {
                                                // only set once per stream; resetting it on every render makes video freeze or flicker
                                                if (ref && video.stream && ref.srcObject !== video.stream) {
                                                    ref.srcObject = video.stream;
                                                }
                                            }}
                                            autoPlay
                                            playsInline
                                        >
                                        </video>
                                        <span className={styles.nameTag}>{person ? person.name : "Guest"}{person && person.host ? " · Host" : ""}</span>
                                    </div>
                                )
                            })}

                        </div>

                        {videos.length === 0 && (
                            <p className={styles.waitingText}>
                                Waiting for others to join... share this page's link with them.
                            </p>
                        )}

                        <div className={styles.buttonContainers}>
                            <IconButton onClick={handleVideo} style={{ color: "white" }}>
                                {(video === true) ? <VideocamIcon /> : <VideocamOffIcon />}
                            </IconButton>
                            <IconButton onClick={handleAudio} style={{ color: "white" }}>
                                {audio === true ? <MicIcon /> : <MicOffIcon />}
                            </IconButton>
                            {screenAvailable === true ?
                                <IconButton onClick={handleScreen} style={{ color: "white" }}>
                                    {screen === true ? <ScreenShareIcon /> : <StopScreenShareIcon />}
                                </IconButton> : <></>}
                            <IconButton onClick={copyMeetingLink} title="Copy meeting link" style={{ color: "white" }}>
                                <ContentCopyIcon />
                            </IconButton>
                            <Badge badgeContent={participants.length} max={999} color='primary'>
                                <IconButton
                                    onClick={() => { setShowParticipants(!showParticipants); setModal(false); }}
                                    title="Participants" style={{ color: "white" }}>
                                    <PeopleIcon />
                                </IconButton>
                            </Badge>
                            <Badge badgeContent={newMessages} max={999} color='primary'>
                                <IconButton
                                    onClick={() => { setModal(!showModal); setShowParticipants(false); setNewMessages(0); }}
                                    title="Chat" style={{ color: "white" }}>
                                    <ChatIcon />
                                </IconButton>
                            </Badge>
                            <IconButton onClick={handleEndCall} title="Leave meeting and go Home" style={{ color: "white" }}>
                                <HomeIcon />
                            </IconButton>
                            <IconButton onClick={isHost ? handleEndForAll : handleEndCall} title={isHost ? "End meeting for everyone" : "Leave call"} style={{ color: "red" }}>
                                <CallEndIcon />
                            </IconButton>
                        </div>

                    </div>

                    {showModal && (
                        <div className={styles.sidePanel}>
                            <h2>Chat</h2>
                            <Button variant="outlined" onClick={downloadChatPdf}>Download PDF</Button>

                            <div className={styles.chattingDisplay}>
                                {messages.length !== 0 ? messages.map((item, index) => (
                                    <div style={{ marginBottom: "16px" }} key={index}>
                                        <p style={{ fontWeight: "bold", margin: 0 }}>{item.sender}</p>
                                        <p style={{ margin: 0 }}>{item.data}</p>
                                    </div>
                                )) : <p>No Messages Yet</p>}
                            </div>

                            <div className={styles.chattingArea}>
                                <TextField fullWidth size="small" value={message} onChange={(e) => setMessage(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter' && message.trim()) sendMessage() }}
                                    label="Enter Your chat" variant="outlined" />
                                <Button variant='contained' onClick={sendMessage}>Send</Button>
                            </div>
                        </div>
                    )}

                    {showParticipants && (
                        <div className={styles.sidePanel}>
                            <h2>Participants ({participants.length})</h2>

                            {isHost ? (
                                <>
                                    <p style={{ margin: "0 0 8px", color: "#5f6368", fontSize: "0.85rem" }}>
                                        Click a name to mark the person present.
                                    </p>
                                    <div className={styles.chattingDisplay}>
                                        {attendance.map((r) => (
                                            <div
                                                key={r.id}
                                                className={styles.participantRow}
                                                style={{ cursor: "pointer", opacity: r.leftAt ? 0.55 : 1 }}
                                                onClick={() => markPresent(r.id, !r.present)}
                                            >
                                                <div style={{ display: "flex", alignItems: "center" }}>
                                                    <Checkbox size="small" checked={r.present} onChange={() => markPresent(r.id, !r.present)}
                                                        onClick={(e) => e.stopPropagation()} />
                                                    <b>{r.name}</b>
                                                </div>
                                                <div style={{ marginLeft: 38, fontSize: "0.8rem", color: "#5f6368" }}>
                                                    Joined {fmtTime(r.joinedAt)} · {r.leftAt ? `Left ${fmtTime(r.leftAt)}` : "In meeting"}
                                                </div>
                                                {r.present && (
                                                    <div style={{ marginLeft: 38, fontSize: "0.8rem", color: "#188038" }}>
                                                        Marked present at {fmtTime(r.presentAt)}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                    <Button variant="outlined" onClick={() => downloadAttendance()}>Download attendance (Excel)</Button>
                                </>
                            ) : (
                                <div className={styles.chattingDisplay}>
                                    {participants.map((p) => (
                                        <div key={p.id} className={styles.participantRow}>
                                            {p.name}{p.id === socketIdRef.current ? " (You)" : ""}{p.host ? " · Host" : ""}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                </div>

            }

            <Snackbar
                open={copied}
                autoHideDuration={2000}
                onClose={() => setCopied(false)}
                message="Meeting link copied"
            />

        </div>
    )
}