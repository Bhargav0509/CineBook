import crypto from "crypto";
import Booking from "../models/Booking.js";
import { inngest } from "../inngest/index.js";

export const razorpayWebhooks = async (request, response) => {
  // 1. Get the signature sent by Razorpay and your secret
  const sig = request.headers["x-razorpay-signature"];
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

  try {
    // 2. Verify the signature manually using Node's native crypto
    const shasum = crypto.createHmac("sha256", secret);
    shasum.update(JSON.stringify(request.body));
    const digest = shasum.digest("hex");

    if (digest !== sig) {
      return response.status(400).send("Webhook Error: Invalid Signature");
    }

    // 3. Process the event (Razorpay's equivalent to payment_intent.succeeded is order.paid)
    const eventType = request.body.event;

    switch (eventType) {
      case "order.paid": {
        // Stripe made GreatStack fetch the session to get the bookingId from metadata.
        // Razorpay is easier: it includes the 'receipt' right in the payload!
        const bookingId = request.body.payload.order.entity.receipt;

        // Update the database exactly as GreatStack did
        await Booking.findByIdAndUpdate(bookingId, {
          isPaid: true,
          paymentLink: "", 
        });

        // Send Confirmation Email via Inngest (100% identical to the tutorial!)
        await inngest.send({
          name: "app/show.booked",
          data: { bookingId },
        });

        break;
      }

      default:
        console.log("Unhandled event type:", eventType);
    }

    response.json({ received: true });
  } catch (error) {
    console.error("Webhook processing error:", error);
    response.status(500).send("Internal Server Error");
  }
};