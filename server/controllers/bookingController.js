import { inngest } from "../inngest/index.js";
import Booking from "../models/Booking.js";
import Show from "../models/Show.js"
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

        
        //Razorpay

        const razorpayInstance = new Razorpay({
            key_id: process.env.RAZORPAY_KEY_ID,
            key_secret: process.env.RAZORPAY_KEY_SECRET
        })

        const options = {
            amount: Math.floor(booking.amount)*100,
            currency: "INR", 
            receipt: booking._id.toString()
        }

        const order = await razorpayInstance.orders.create(options);
        await inngest.send({
            name : 'app/checkpayment',
            data : {
                bookingId : booking._id.toString()
            }
        })
        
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