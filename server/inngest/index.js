import { Inngest, step } from "inngest"
import User from "../models/User.js"
import Booking from "../models/Booking.js";
import Show from "../models/Show.js";
import sendEmail from "../configs/nodemailer.js";
import Movie from "../models/Movie.js";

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
        const fiveMinusLater = new Date(Date.now() + 5*60*1000);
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

// Inngest function to send email when user books a show

const sendBookingConfirmationEmail = inngest.createFunction(
    {
        id : 'send-booking-confirmation-email',
        triggers : [{ event : 'app/show.booked' }]
    },
    async ({event , step}) =>{
        const {bookingId} = event.data

        const booking = await Booking.findById(bookingId).populate({
            path : 'show',
            populate : {path : 'movie' , model : 'Movie'}
        }).populate('user')

        if(!booking)    return;

        await sendEmail({
            to : booking.user.email,
            subject : `Payment Confirmation : ${booking.show.movie.title} booked`,
            body : `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
                <h2 style="color: #e11d48;">Booking Confirmed!</h2>
                <p>Hi ${booking.user.name || "there"},</p>
                <p>Your tickets for <strong>${booking.show.movie.title}</strong> have been successfully booked.</p>
                
                <div style="background-color: #f9f9f9; padding: 15px; border-radius: 8px;">
                <p style="margin: 5px 0;"><strong>Movie:</strong> ${booking.show.movie.title}</p>
                <p style="margin: 5px 0;"><strong>Date & Time:</strong> ${new Date(booking.show.showDateTime).toLocaleString()}</p>
                <p style="margin: 5px 0;"><strong>Seats:</strong> ${booking.bookedSeats.join(', ')}</p>
                <p style="margin: 5px 0;"><strong>Total Paid:</strong> ₹${booking.amount}</p>
                </div>
                
                <p>Please show this email at the theater entrance. Enjoy the movie!</p>
                <p>Best regards,<br>Team CineBook</p>
            </div>
            `
        })
    }
)

// Inngest functions to send notifications when new show is added

const sendNewMovieEmail = inngest.createFunction(
    { 
        id: 'send-new-movie-notification' ,
        triggers : [{event: 'app/show.added'}]
    },
    async ({ event }) => {
        const { movieId } = event.data;
        const users = await User.find({});
        const movie = await Movie.findById(movieId);

        if(!movie) return "No movie found";

        for (const user of users) {
            const userEmail = user.email;
            const userName = user.name;

            const subject = `🎬 New Show Added: ${movie.originalTitle}`;
            const body = `<div style="max-width: 600px; margin: auto; font-family: Arial, sans-serif; border: 1px solid #ddd; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
            <div style="background-color: #7b2cbf; color: white; padding: 20px; text-align: center;">
                <h1 style="margin: 0;">Hi ${userName},</h1>
            </div>

            <div style="padding: 24px; color: #333;">
                <h2 style="margin-top: 0;">"${movie.originalTitle}" is Now Available on QuickShow!</h2>
                <p><strong>Release Date:</strong> ${movie.releaseDate}</p>
                <p><strong>Genre:</strong> ${movie.genres.map((genre) => genre).join(', ')}</p>
                <p>${movie.description}</p>

                <img src="${movie.primaryImage}" alt="${movie.originalTitle} Poster" style="width: 100%; max-height: 350px; object-fit: cover; border-radius: 4px; margin-top: 16px;" />

                <div style="margin-top: 20px; text-align: center;">
                <a href="https://quickshow-ecru.vercel.app/movies/${movieId}" style="background-color: #7b2cbf; color: white; padding: 12px 20px; text-decoration: none; border-radius: 6px; font-weight: bold;">🎟️ Book Your Tickets</a>
                </div>
            </div>

            <div style="background-color: #f5f5f5; color: #777; padding: 16px; text-align: center; font-size: 14px;">
                <p style="margin: 0;">Thanks for staying with QuickShow!<br>We bring the cinema to your fingertips.</p>
                <p style="margin: 4px 0 0;">📍 Visit us: <a href="https://quickshow-ecru.vercel.app" style="color: #7b2cbf; text-decoration: none;">QuickShow</a></p>
            </div>
            </div>`

            await sendEmail({
                to : userEmail,
                subject,
                body,
            })
        }
        return {message : 'Notification sent'}
    }
)

export const functions = [
    syncUserCreation, 
    syncUserDeletion, 
    syncUserUpdation,
    releaseSeatsAndDeleteBookings,
    sendBookingConfirmationEmail,
    sendNewMovieEmail
];