import mongoose from "mongoose";
import { inngest } from "../inngest/index.js";
import Booking from "../models/Booking.js";
import Show from "../models/Show.js";
import Razorpay from "razorpay";
import { releaseUnpaidBooking } from "../services/releaseUnpaidBooking.js";

export const createBooking = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { showId, selectedSeats } = req.body;

        if (!mongoose.isObjectIdOrHexString(showId) ||
            !Array.isArray(selectedSeats) ||
            selectedSeats.length < 1 || selectedSeats.length > 5 ||
            new Set(selectedSeats).size !== selectedSeats.length ||
            selectedSeats.some(seat => typeof seat !== "string" || !/^[A-J][1-9]$/.test(seat))) {
            return res.status(400).json({ success: false, message: "Invalid show or seat selection" });
        }

        const bookingId = new mongoose.Types.ObjectId();
        const seatPaths = selectedSeats.map(seat => `occupiedSeats.${seat}`);
        const availableSeats = Object.fromEntries(seatPaths.map(path => [path, { $exists: false }]));
        const seatClaims = Object.fromEntries(seatPaths.map(path => [path, bookingId.toString()]));

        const booking = await mongoose.connection.transaction(async session => {
            const show = await Show.findOneAndUpdate(
                { _id: showId, ...availableSeats },
                { $set: seatClaims },
                { new: true, session }
            );
            if (!show) return null;

            return new Booking({
                _id: bookingId,
                user: userId,
                show: showId,
                amount: show.showPrice * selectedSeats.length,
                bookedSeats: selectedSeats
            }).save({ session });
        });

        if (!booking) {
            return res.status(409).json({ success: false, message: "Selected seats are unavailable for this show" });
        }

        let order;
        try {
            await inngest.send({
                name: "app/checkpayment",
                data: { bookingId: bookingId.toString() }
            });

            const razorpay = new Razorpay({
                key_id: process.env.RAZORPAY_KEY_ID,
                key_secret: process.env.RAZORPAY_KEY_SECRET
            });
            order = await razorpay.orders.create({
                amount: Math.floor(booking.amount) * 100,
                currency: "INR",
                receipt: bookingId.toString()
            });
        } catch (error) {
            await releaseUnpaidBooking(bookingId);
            throw error;
        }

        return res.json({ success: true, order });
    } catch (error) {
        console.error("Booking creation failed:", error);
        return res.status(500).json({ success: false, message: "Unable to create booking" });
    }
};

export const getOccupiedSeats = async (req, res) => {
    try {
        const showData = await Show.findById(req.params.showId);
        const occupiedSeats = Object.keys(showData.occupiedSeats);
        res.json({ success: true, occupiedSeats });
    } catch (error) {
        console.log(error.message);
        res.json({ success: false, message: error.message });
    }
};
