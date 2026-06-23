import Booking from "../models/Booking.js";
import Show from "../models/Show.js"
//import stripe from 'stripe'
import Razorpay from 'razorpay'


const checkSeatsAvailablity = async (showId , selectedSeats) =>{
    try{
        const showData = await Show.findById(showId)
        if(!showData)   return false;
        
        const occupiedSeats = showData.occupiedSeats;

        const isAnySeatTaken = selectedSeats.some(seat => occupiedSeats[seat]);

        return !isAnySeatTaken
    }
    catch(err){
        console.log(err.message)
        return false;
    }
}

export const createBooking = async (req , res) =>{
    try{
        const {userId} = req.auth()
        const {showId , selectedSeats} = req.body 
        const {origin} = req.headers;

        const isAvailable = await checkSeatsAvailablity(showId , selectedSeats)

        if(!isAvailable)
            return res.json({success : false , message : "Selected Seats are not available"})

        //Get the show details
        const showData = await Show.findById(showId).populate('movie')

        //Create a new Booking

        const booking = await Booking.create({
            user : userId,
            show : showId,
            amount : showData.showPrice * selectedSeats.length,
            bookedSeats : selectedSeats
        })

        selectedSeats.map((seat)=>{
            showData.occupiedSeats[seat] = userId;
        })

        showData.markModified('occupiedSeats');

        await showData.save();

        //Payment gateway

        // const stripeInstance = new stripe(process.env.STRIPE_SECRET_KEY)

        // //Creating line items for Stripe

        // const line_items = [{
        //     price_data : {
        //         currency : 'aud',
        //         product_data:{
        //             name : showData.movie.title
        //         },
        //         unit_amount : Math.floor(booking.amount)*100
        //     },
        //     quantity : 1
        // }]

        // const session = await stripeInstance.checkout.sessions.create({
        //     success_url : `${origin}/loading/my-bookings` ,
        //     cancel_url : `${origin}/my-bookings` ,
        //     line_items : line_items,
        //     mode : 'payment',
        //     metadata : {
        //         bookingId : booking._id.toString()
        //     },
        //     expires_at : Math.floor(Date.now() / 1000) + 30 * 60
        // })

        // booking.paymentLink = session.url
        // await booking.save()

        // res.json({success : true , url : session.url})


        //Razorpay

        const razorpayInstance = new Razorpay({
                key_id: process.env.RAZORPAY_KEY_ID,
                key_secret: process.env.RAZORPAY_KEY_SECRET
        })

        const options = {
        amount: Math.floor(booking.amount)*100, // Amount in paise
        currency: "INR", 
        receipt: booking._id.toString(), // Link to your DB
        }

        const order = await razorpayInstance.orders.create(options);
        res.json({success: true, order: order})

    }
    catch(err){
        console.log(err.message);
        res.json({success : false , message : err.message});
    }
}

//Occupied seats data

export const getOccupiedSeats = async (req , res) => {
    try{
        const {showId} = req.params;
        const showData = await Show.findById(showId);

        const occupiedSeats = Object.keys(showData.occupiedSeats)

        res.json({success : true , occupiedSeats})
    }
    catch(err){
        console.log(err.message);
        res.json({success : false , message : err.message})
    }
}