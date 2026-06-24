import crypto from "crypto";
import Booking from "../models/Booking.js";
import { inngest } from "../inngest/index.js";
import Razorpay from "razorpay";

export const razorpayWebhooks = async (req, res) => {
  // Get the signature sent by Razorpay and your secret
  const sig = req.headers["x-razorpay-signature"];
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

  try {
    // Verify the signature manually using Node's native crypto
    const shasum = crypto.createHmac("sha256", secret);
    shasum.update(JSON.stringify(req.body));
    const digest = shasum.digest("hex");

    if (digest !== sig) {
      return res.status(400).send("Webhook Error: Invalid Signature");
    }

    const eventType = req.body.event;

    switch (eventType) {
      case "order.paid": {

        const bookingId = req.body.payload.order.entity.receipt;

        // Update the database
        const booking = await Booking.findByIdAndUpdate(bookingId, {
          isPaid: true 
        } , {new : true});

        // Send confimation email

        if (booking && !booking.emailSent){
          await inngest.send({
            name: "app/show.booked",
            data: { bookingId }
          });

          // Mark as sent in your database to ensure "one-go" consistency
          await Booking.findByIdAndUpdate(bookingId, { emailSent: true });
        }

        break;
      }

      default:
        console.log("Unhandled event type:", eventType);
    }

    res.json({ received: true });
  } catch (error) {
    console.error("Webhook processing error:", error);
    res.status(500).send("Internal Server Error");
  }
}

export const retryRazorpayOrder = async (req, res) => {
  try{
      const { amount, receipt } = req.body;
      const razorpayInstance = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET
      });

      // Generate a new Order ID but keep the same database booking ID (receipt)
      const order = await razorpayInstance.orders.create({
        amount: amount * 100, 
        currency: "INR",
        receipt: receipt
      });

      res.json({ success: true, order });
  }
  catch (error){
      console.error("Retry Order Error:", error.message);
      res.json({ success: false, message: "Failed to create retry order" });
  }
}