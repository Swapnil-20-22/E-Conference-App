import mongoose, { Schema } from "mongoose";


const meetingSchema = new Schema(
    {
        user_id: { type: String },
        meetingCode: { type: String, required: true },
        date: { type: Date, default: Date.now, required: true },
        joinedAt: { type: Date },
        leftAt: { type: Date },
        durationSeconds: { type: Number },
        participantCount: { type: Number },
        role: { type: String, enum: ["host", "participant"], default: "participant" }
    }
)

const Meeting = mongoose.model("Meeting", meetingSchema);

export { Meeting };