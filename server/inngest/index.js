import { Inngest } from "inngest"
import User from "../models/User.js"
import Booking from "../models/Booking.js";
import Show from "../models/Show.js";

// Create a client to send and receive events
export const inngest = new Inngest({ id: "movie-ticket-booking" });

// Inngest function to save user data to db
const syncUserCreation = inngest.createFunction(
    {
        id: "sync-user-from-clerk",
        triggers: [{ event: "clerk/user.created" }],
    },
    async ({ event }) => {
        const { id, first_name, last_name, email_addresses, image_url } = event.data
        const userData = {
            _id: id,
            email: email_addresses[0].email_address,
            name: first_name + ' ' + last_name,
            image: image_url
        }
        await User.create(userData)
    }
)

// Inngest function to delete user data from db
const syncUserDeletion = inngest.createFunction(
    { 
        id: 'delete-user-from-clerk',
        triggers: [{ event: 'clerk/user.deleted' }] 
    },
    async ({ event }) => {
        const { id } = event.data
        await User.findByIdAndDelete(id)
    }
)

// Inngest function to update user data in db
const syncUserUpdation = inngest.createFunction(
    { 
        id: 'update-user-from-clerk',
        triggers: [{ event: 'clerk/user.updated' }] 
    },
    async ({ event }) => {
        const { id, first_name, last_name, email_addresses, image_url } = event.data
        const userData = {
            _id: id,
            email: email_addresses[0].email_address,
            name: first_name + ' ' + last_name,
            image: image_url
        }
        await User.findByIdAndUpdate(id, userData)
    }
)

// Inngest function to cancel booking and release the reserved seats

const releaseSeatsAndDeleteBookings = inngest.createFunction(
    {
        id : 'release-seats-delete-bookings',
        triggers : [{ event : 'app/checkpayment' }]
    },
    async ({event , step}) =>{
        const fiveMinusLater = new Date(Date.now() + 1*60*1000);
        await step.sleepUntil('wait-for-5-minutes' , fiveMinusLater)

        await step.run('check-payment-status' , async () =>{
            const bookingId = event.data.bookingId;
            const booking = await Booking.findById(bookingId)

            if(!booking.isPaid){
                const show = await Show.findById(booking.show)
                booking.bookedSeats.forEach((seat)=>{
                    delete show.occupiedSeats[seat]
                })
                show.markModified('occupiedSeats')
                await show.save()
                await Booking.findByIdAndDelete(booking._id)
            }
        })
    }
)

export const functions = [
    syncUserCreation, 
    syncUserDeletion, 
    syncUserUpdation,
    releaseSeatsAndDeleteBookings
];