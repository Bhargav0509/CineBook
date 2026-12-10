import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import Show from "../models/Show.js";

export function releaseUnpaidBooking(bookingId) {
    return mongoose.connection.transaction(async session => {
        const booking = await Booking.findOneAndDelete(
            { _id: bookingId, isPaid: false },
            { session }
        );
        if (!booking) return;

        // Older reservations stored the user's ID as the seat owner.
        const owners = [booking.id, booking.user];
        for (const seat of booking.bookedSeats) {
            const path = `occupiedSeats.${seat}`;
            await Show.updateOne(
                { _id: booking.show, [path]: { $in: owners } },
                { $unset: { [path]: "" } },
                { session }
            );
        }
    });
}
