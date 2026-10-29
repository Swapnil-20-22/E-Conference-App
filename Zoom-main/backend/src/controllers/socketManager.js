import { Server } from "socket.io"
import { User } from "../models/user.model.js"
import { Meeting } from "../models/meeting.model.js"


let connections = {}
let messages = {}
let timeOnline = {}
let names = {}
let hosts = {}
let sessions = {}   // socket.id -> { username, room, joinedAt, peak }
let attendance = {} // room -> [{ id, name, joinedAt, leftAt, present }]  (only the host receives it)

const sendAttendance = (io, path) => {
    // the host is not listed on their own attendance sheet
    if (hosts[path] && attendance[path]) io.to(hosts[path]).emit("attendance", attendance[path].filter((r) => r.id !== hosts[path]))
}

const broadcastParticipants = (io, path) => {
    if (!connections[path]) return
    const list = connections[path].map((id) => ({ id, name: names[id] || "Guest", host: hosts[path] === id }))
    connections[path].forEach((id) => io.to(id).emit("participants", list))
}

export const connectToSocket = (server) => {
    const io = new Server(server, {
        cors: {
            origin: "*",
            methods: ["GET", "POST"],
            allowedHeaders: ["*"],
            credentials: true
        }
    });


    io.on("connection", (socket) => {

        console.log("SOMETHING CONNECTED")

        socket.on("join-call", (path, username, token) => {

            names[socket.id] = (username && String(username).trim()) || "Guest"

            if (connections[path] === undefined) {
                connections[path] = []
            }
            connections[path].push(socket.id)

            timeOnline[socket.id] = new Date();

            // track this person's session so it can be saved to their history when they leave
            sessions[socket.id] = { username: null, room: path, joinedAt: new Date(), peak: 0 }
            if (token) {
                User.findOne({ token: token }).then((u) => {
                    if (u && sessions[socket.id]) sessions[socket.id].username = u.username
                }).catch((e) => console.log(e))
            }
            connections[path].forEach((id) => {
                if (sessions[id]) sessions[id].peak = Math.max(sessions[id].peak, connections[path].length)
            })

            // connections[path].forEach(elem => {
            //     io.to(elem)
            // })

            for (let a = 0; a < connections[path].length; a++) {
                io.to(connections[path][a]).emit("user-joined", socket.id, connections[path])
            }

            if (!hosts[path]) hosts[path] = socket.id   // first person in the room is the host
            sessions[socket.id].isHost = hosts[path] === socket.id

            // attendance sheet row for this person
            if (!attendance[path]) attendance[path] = []
            attendance[path].push({ id: socket.id, name: names[socket.id], joinedAt: new Date(), leftAt: null, present: false, presentAt: null })
            sendAttendance(io, path)

            broadcastParticipants(io, path)

            if (messages[path] !== undefined) {
                for (let a = 0; a < messages[path].length; ++a) {
                    io.to(socket.id).emit("chat-message", messages[path][a]['data'],
                        messages[path][a]['sender'], messages[path][a]['socket-id-sender'])
                }
            }

        })

        // Host marks someone present / absent
        socket.on("mark-present", (id, present) => {
            const room = Object.keys(hosts).find((r) => hosts[r] === socket.id)
            if (!room || !attendance[room]) return
            const row = attendance[room].find((r) => r.id === id)
            if (row) {
                row.present = !!present
                row.presentAt = present ? new Date() : null   // time the host ticked the name
            }
            sendAttendance(io, room)
        })

        // Host ends the meeting for everyone
        socket.on("end-meeting", () => {
            const room = Object.keys(hosts).find((r) => hosts[r] === socket.id)
            if (!room || !connections[room]) return

            connections[room].forEach((id) => {
                if (id !== socket.id) io.to(id).emit("meeting-ended")
            })

            delete connections[room]
            delete hosts[room]
            delete messages[room]
            delete attendance[room]
        })

        socket.on("signal", (toId, message) => {
            io.to(toId).emit("signal", socket.id, message);
        })

        socket.on("chat-message", (data, sender) => {

            const [matchingRoom, found] = Object.entries(connections)
                .reduce(([room, isFound], [roomKey, roomValue]) => {


                    if (!isFound && roomValue.includes(socket.id)) {
                        return [roomKey, true];
                    }

                    return [room, isFound];

                }, ['', false]);

            if (found === true) {
                if (messages[matchingRoom] === undefined) {
                    messages[matchingRoom] = []
                }

                messages[matchingRoom].push({ 'sender': sender, "data": data, "socket-id-sender": socket.id })
                console.log("message", matchingRoom, ":", sender, data)

                connections[matchingRoom].forEach((elem) => {
                    io.to(elem).emit("chat-message", data, sender, socket.id)
                })
            }

        })

        socket.on("disconnect", () => {

            // save this meeting to the user's history (logged-in users only)
            const sess = sessions[socket.id]
            delete sessions[socket.id]
            if (sess && sess.username) {
                const leftAt = new Date()
                Meeting.create({
                    user_id: sess.username,
                    meetingCode: String(sess.room).replace(/^\//, ""),
                    date: sess.joinedAt,
                    joinedAt: sess.joinedAt,
                    leftAt: leftAt,
                    durationSeconds: Math.round((leftAt - sess.joinedAt) / 1000),
                    participantCount: Math.max(sess.peak, 1),
                    role: sess.isHost ? "host" : "participant"
                }).catch((e) => console.log(e))
            }

            delete names[socket.id]

            var diffTime = Math.abs(timeOnline[socket.id] - new Date())

            var key

            for (const [k, v] of JSON.parse(JSON.stringify(Object.entries(connections)))) {

                for (let a = 0; a < v.length; ++a) {
                    if (v[a] === socket.id) {
                        key = k

                        // exit time for the attendance sheet
                        const row = (attendance[key] || []).find((r) => r.id === socket.id)
                        if (row) row.leftAt = new Date()

                        for (let a = 0; a < connections[key].length; ++a) {
                            io.to(connections[key][a]).emit('user-left', socket.id)
                        }

                        var index = connections[key].indexOf(socket.id)

                        connections[key].splice(index, 1)


                        if (connections[key].length === 0) {
                            delete connections[key]
                            delete hosts[key]
                            delete messages[key]
                            delete attendance[key]
                        } else {
                            // host dropped without ending the meeting: pass host to the next person
                            if (hosts[key] === socket.id) hosts[key] = connections[key][0]
                            broadcastParticipants(io, key)
                            sendAttendance(io, key)
                        }
                    }
                }

            }


        })


    })


    return io;
}